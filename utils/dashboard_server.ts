import net from 'net';
import { Client } from 'discord.js';
import * as os from 'os';
import { allCommands } from './dashboard_commands';
import { convertEmojisToText } from './voice/emojiToText';

export class DashboardServer {
    public static instance: DashboardServer | null = null;
    public client: Client;
    public isMaintenance: boolean = false;
    
    private server: net.Server;
    private clients: Set<net.Socket> = new Set();
    private cpuHistory: number[] = [];
    private ramHistory: number[] = [];
    private broadcastInterval: NodeJS.Timeout | null = null;

    constructor(client: Client) {
        this.client = client;
        DashboardServer.instance = this;
        
        this.server = net.createServer((socket) => {
            this.clients.add(socket);
            
            // Send initial state
            this.sendToSocket(socket, { type: 'log', message: '\x1b[32m[SERVER] Connected to Bot Daemon via TCP\x1b[0m' });

            let buffer = '';
            socket.on('data', (data) => {
                buffer += data.toString();
                let boundary = buffer.indexOf('\n');
                while (boundary !== -1) {
                    const str = buffer.substring(0, boundary).trim();
                    buffer = buffer.substring(boundary + 1);
                    boundary = buffer.indexOf('\n');
                    
                    if (!str) continue;
                    
                    try {
                        const parsed = JSON.parse(str);
                        if (parsed.type === 'command') {
                            this.handleCommand(parsed.command, parsed.args, socket);
                        }
                    } catch (e) {
                        this.sendToSocket(socket, { type: 'log', message: `\x1b[31m[SERVER ERROR] Invalid JSON\x1b[0m` });
                    }
                }
            });

            socket.on('close', () => {
                this.clients.delete(socket);
            });
            
            socket.on('error', () => {
                this.clients.delete(socket);
            });
        });

        this.server.listen(4000, '127.0.0.1', () => {
            console.log('[DashboardServer] Listening on 127.0.0.1:4000 for IPC connections');
        });

        this.startBroadcast();
    }

    private handleCommand(cmdName: string, args: string[], socket: net.Socket) {
        const command = allCommands.find(c => c.name === cmdName);
        if (command) {
            try {
                // We pass `this` so commands can access client and isMaintenance
                // We pass `socket` so commands can send back responses
                command.execute(this, args, socket);
            } catch (err: any) {
                this.sendToSocket(socket, { type: 'log', message: `\x1b[31mError executing ${cmdName}:\x1b[0m ${err.message}` });
            }
        } else {
            this.sendToSocket(socket, { type: 'log', message: `\x1b[31mUnknown command: ${cmdName}\x1b[0m` });
        }
    }

    public sendToSocket(socket: net.Socket, data: any) {
        if (!socket.destroyed) {
            socket.write(JSON.stringify(data) + '\n');
        }
    }

    public broadcast(data: any) {
        const payload = JSON.stringify(data) + '\n';
        for (const socket of this.clients) {
            if (!socket.destroyed) {
                socket.write(payload);
            }
        }
    }

    public logDiscordCommand(user: string, command: string, location: string) {
        this.broadcast({
            type: 'discord_command',
            user,
            command,
            location
        });
    }

    private startBroadcast() {
        if (this.broadcastInterval) clearInterval(this.broadcastInterval);
        
        this.broadcastInterval = setInterval(() => {
            if (this.clients.size === 0) return; // Don't compute if no one is watching

            // OS Stats
            const cpus = os.cpus();
            let totalIdle = 0, totalTick = 0;
            cpus.forEach(cpu => {
                for (const type in cpu.times) totalTick += (cpu.times as any)[type];
                totalIdle += cpu.times.idle;
            });
            
            const cpuUsage = 100 - ~~(100 * totalIdle / totalTick);
            const totalMem = os.totalmem();
            const freeMem = os.freemem();
            const usedMem = totalMem - freeMem;
            const ramUsage = ~~((usedMem / totalMem) * 100);

            this.cpuHistory.push(cpuUsage);
            this.ramHistory.push(ramUsage);
            
            if (this.cpuHistory.length > 30) this.cpuHistory.shift();
            if (this.ramHistory.length > 30) this.ramHistory.shift();

            // Servers
            const guilds = this.client.guilds.cache
                .sort((a, b) => b.memberCount - a.memberCount)
                .first(20)
                .map(g => {
                    let cleanName = g.name.replace(/[^\x20-\x7E]/g, '').trim();
                    if (!cleanName) {
                        cleanName = convertEmojisToText(g.name).replace(/[^\x20-\x7E]/g, '').trim();
                        if (!cleanName) cleanName = '[Servidor No-ASCII]';
                    }
                    return [
                        cleanName.length > 15 ? cleanName.substring(0, 12) + '...' : cleanName,
                        g.memberCount.toString(),
                        g.id
                    ];
                });

            this.broadcast({
                type: 'stats',
                cpuUsage,
                ramUsage,
                cpuHistory: this.cpuHistory,
                ramHistory: this.ramHistory,
                ping: this.client.ws.ping,
                guilds
            });
            
        }, 2000);
    }
}
