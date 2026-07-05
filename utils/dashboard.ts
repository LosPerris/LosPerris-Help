/// <reference types="blessed" />
declare module 'blessed-contrib';

import * as blessed from 'blessed';
import { Widgets } from 'blessed';
import contrib from 'blessed-contrib';
import { Client, TextChannel } from 'discord.js';
import * as util from 'util';

export class Dashboard {
    private screen!: Widgets.Screen;
    private grid!: any;
    private logBox!: any;
    private serverTable!: any;
    private statsDonut!: any;
    private pingSparkline!: any;
    private pingHistory: number[] = [];
    private commandBox!: Widgets.TextboxElement;
    private client: Client;
    
    // Store original console methods just in case
    private originalConsoleLog = console.log;
    private originalConsoleError = console.error;
    private originalConsoleWarn = console.warn;
    private originalConsoleInfo = console.info;

    constructor(client: Client) {
        this.client = client;
        
        // Initialize blessed screen
        this.screen = blessed.screen({
            smartCSR: true,
            title: 'LosPerris - Command Hub'
        });

        // Initialize grid (12 rows, 12 columns)
        this.grid = new contrib.grid({ rows: 12, cols: 12, screen: this.screen });

        // Create widgets
        this.createWidgets();
        
        // Intercept console
        this.interceptConsole();
        
        // Setup events
        this.setupEvents();
        
        // Render loop
        this.screen.render();
        
        setInterval(() => {
            this.updateStats();
        }, 1000);
    }

    private createWidgets() {
        // Log box (Bottom left - spans 8 rows, 8 cols)
        this.logBox = this.grid.set(4, 0, 8, 8, contrib.log, {
            fg: 'green',
            selectedFg: 'green',
            label: ' 📜 System Logs ',
            scrollable: true,
            mouse: true,
            keys: true,
            bufferLength: 200,
            border: { type: 'line', fg: 'cyan' }
        });

        // Server table (Top left - spans 4 rows, 8 cols)
        this.serverTable = this.grid.set(0, 0, 4, 8, contrib.table, {
            keys: true,
            fg: 'white',
            selectedFg: 'white',
            selectedBg: 'blue',
            interactive: true,
            label: ' 🌐 Top Servers (Live) ',
            border: { type: 'line', fg: 'cyan' },
            columnSpacing: 3,
            columnWidth: [22, 10, 20]
        });

        // Stats donut (Top right - spans 4 rows, 4 cols)
        this.statsDonut = this.grid.set(0, 8, 4, 4, contrib.donut, {
            label: ' 📊 Live Stats ',
            radius: 6,
            arcWidth: 2,
            spacing: 2,
            yPadding: 2,
            data: [{percent: 0, label: 'RAM', color: 'red'}]
        });

        // Ping Sparkline (Middle right - spans 4 rows, 4 cols)
        this.pingSparkline = this.grid.set(4, 8, 4, 4, contrib.sparkline, {
            label: ' ⚡ Ping History (ms) ',
            tags: true,
            style: { fg: 'green' }
        });

        // Command box (Bottom right - spans 4 rows, 4 cols)
        this.commandBox = this.grid.set(8, 8, 4, 4, blessed.textbox, {
            label: ' ⌨️ Command Input (Press Enter) ',
            inputOnFocus: true,
            border: { type: 'line', fg: 'yellow' },
            style: {
                fg: 'white',
                focus: { border: { fg: 'red' } }
            }
        });
        
        this.screen.append(this.commandBox);
        
        // Instructions log inside the logBox on startup
        this.logBox.log('==================================================');
        this.logBox.log('🚀 LOS PERRIS - DASHBOARD INITIALIZED');
        this.logBox.log('==================================================');
        this.logBox.log('Press ENTER or click the Command Input box to type.');
        this.logBox.log('Press ESC or CTRL+C twice to exit.');
    }

    private interceptConsole() {
        const logToBox = (...args: any[]) => {
            const str = util.format(...args);
            this.logBox.log(str);
            this.screen.render();
        };

        console.log = logToBox;
        console.error = (...args) => logToBox('\x1b[31m[ERROR]\x1b[0m', ...args);
        console.warn = (...args) => logToBox('\x1b[33m[WARN]\x1b[0m', ...args);
        console.info = (...args) => logToBox('\x1b[34m[INFO]\x1b[0m', ...args);
    }

    private setupEvents() {
        // Quit on Escape or Control-C.
        this.screen.key(['escape', 'C-c'], (ch: string, key: Widgets.Events.IKeyEventArg) => {
            return process.exit(0);
        });

        // Focus command box on Enter
        this.screen.key(['enter'], () => {
            this.commandBox.focus();
        });

        // Handle command submission
        this.commandBox.on('submit', (val: string) => {
            this.handleCommand(val);
            this.commandBox.clearValue();
            this.commandBox.focus();
            this.screen.render();
        });
    }

    private updateStats() {
        if (!this.client.isReady()) return;

        // Update servers table
        const guilds = this.client.guilds.cache
            .sort((a, b) => b.memberCount - a.memberCount)
            .first(20)
            .map(g => [
                g.name.length > 20 ? g.name.substring(0, 17) + '...' : g.name,
                g.memberCount.toString(),
                g.id
            ]);
            
        this.serverTable.setData({
            headers: ['Name', 'Members', 'ID'],
            data: guilds
        });

        // Update donut charts
        const mem = process.memoryUsage();
        const ramPercent = Math.round((mem.heapUsed / mem.heapTotal) * 100);
        const currentPing = Math.max(0, this.client.ws.ping);
        const pingPercent = Math.min(100, Math.round(currentPing / 5)); // 500ms = 100%
        
        this.statsDonut.setData([
            { percent: ramPercent, label: 'RAM', color: 'cyan' },
            { percent: pingPercent, label: 'Ping', color: 'green' }
        ]);

        // Update sparkline
        this.pingHistory.push(currentPing);
        if (this.pingHistory.length > 20) this.pingHistory.shift();
        
        this.pingSparkline.setData(
            ['Ping'], 
            [this.pingHistory]
        );

        this.screen.render();
    }

    private handleCommand(cmd: string) {
        if (!cmd.trim()) return;
        
        console.log(`\x1b[36mHub > ${cmd}\x1b[0m`);
        
        const args = cmd.split(' ');
        const command = args.shift()?.toLowerCase();

        try {
            switch (command) {
                case 'ping':
                    console.log(`Pong! WebSocket Ping: ${this.client.ws.ping}ms`);
                    break;
                case 'leave':
                    {
                        const guildId = args[0];
                        if (!guildId) {
                            console.log('\x1b[31mUsage: leave <guild_id>\x1b[0m');
                            return;
                        }
                        const guild = this.client.guilds.cache.get(guildId);
                        if (guild) {
                            guild.leave()
                                .then(g => console.log(`✅ Left guild: ${g.name}`))
                                .catch(err => console.error(err));
                        } else {
                            console.log(`❌ Guild not found: ${guildId}`);
                        }
                    }
                    break;
                case 'send':
                    {
                        const channelId = args.shift();
                        const message = args.join(' ');
                        if (!channelId || !message) {
                            console.log('\x1b[31mUsage: send <channel_id> <message>\x1b[0m');
                            return;
                        }
                        const channel = this.client.channels.cache.get(channelId);
                        if (channel && channel.isTextBased()) {
                            (channel as TextChannel).send(message)
                                .then(() => console.log(`✅ Message sent to ${channelId}`))
                                .catch(err => console.error(err));
                        } else {
                            console.log(`❌ Text channel not found: ${channelId}`);
                        }
                    }
                    break;
                case 'stats':
                    console.log(`📊 Servers: ${this.client.guilds.cache.size} | Users: ${this.client.users.cache.size} | Uptime: ${Math.floor((this.client.uptime || 0) / 60000)}m`);
                    break;
                case 'eval':
                    {
                        const code = args.join(' ');
                        if (!code) {
                            console.log('\x1b[31mUsage: eval <code>\x1b[0m');
                            return;
                        }
                        try {
                            const client = this.client; // Used for context in eval
                            const result = eval(code);
                            console.log(`\x1b[32mEval Result:\x1b[0m`, util.inspect(result, { depth: 0 }));
                        } catch (err) {
                            console.error(`\x1b[31mEval Error:\x1b[0m`, err);
                        }
                    }
                    break;
                case 'clear':
                    this.logBox.setContent('');
                    this.screen.render();
                    break;
                case 'invite':
                    console.log(`\x1b[36m🔗 Enlace de Invitación:\x1b[0m https://discord.com/api/oauth2/authorize?client_id=${this.client.user?.id}&permissions=8&scope=bot%20applications.commands`);
                    break;
                case 'setstatus':
                    {
                        const typeStr = args.shift()?.toLowerCase();
                        const statusMsg = args.join(' ');
                        if (!typeStr || !statusMsg) {
                            console.log('\x1b[31mUsage: setstatus <playing|watching|listening|competing> <message>\x1b[0m');
                            return;
                        }
                        const types: any = { playing: 0, watching: 3, listening: 2, competing: 5 };
                        if (!(typeStr in types)) {
                            console.log('\x1b[31mInvalid type. Use: playing, watching, listening, competing\x1b[0m');
                            return;
                        }
                        this.client.user?.setActivity(statusMsg, { type: types[typeStr] });
                        console.log(`\x1b[32m✅ Status changed to:\x1b[0m ${typeStr} ${statusMsg}`);
                    }
                    break;
                case 'dm':
                    {
                        const userId = args.shift();
                        const dmMsg = args.join(' ');
                        if (!userId || !dmMsg) {
                            console.log('\x1b[31mUsage: dm <user_id> <message>\x1b[0m');
                            return;
                        }
                        this.client.users.fetch(userId).then(user => {
                            user.send(dmMsg)
                                .then(() => console.log(`\x1b[32m✅ DM sent to ${user.tag}\x1b[0m`))
                                .catch(err => console.error(`\x1b[31m❌ Could not DM user:\x1b[0m`, err.message));
                        }).catch(() => console.log(`\x1b[31m❌ User not found\x1b[0m`));
                    }
                    break;
                case 'guilds':
                    {
                        console.log(`\x1b[36m--- Lista Completa de Servidores (${this.client.guilds.cache.size}) ---\x1b[0m`);
                        this.client.guilds.cache.forEach(g => {
                            console.log(`> ${g.name} | ID: ${g.id} | Users: ${g.memberCount}`);
                        });
                        console.log('\x1b[36m----------------------------------------\x1b[0m');
                    }
                    break;
                case 'ban':
                    {
                        const gId = args.shift();
                        const uId = args.shift();
                        const reason = args.join(' ') || 'Baneado desde el Panel de Control';
                        if (!gId || !uId) {
                            console.log('\x1b[31mUsage: ban <guild_id> <user_id> [reason]\x1b[0m');
                            return;
                        }
                        const guild = this.client.guilds.cache.get(gId);
                        if (!guild) {
                            console.log(`\x1b[31m❌ Guild not found\x1b[0m`);
                            return;
                        }
                        guild.members.ban(uId, { reason })
                            .then(() => console.log(`\x1b[32m✅ User ${uId} banned from ${guild.name}\x1b[0m`))
                            .catch(err => console.error(`\x1b[31m❌ Error banning user:\x1b[0m`, err.message));
                    }
                    break;
                case 'broadcast':
                    {
                        const bMsg = args.join(' ');
                        if (!bMsg) {
                            console.log('\x1b[31mUsage: broadcast <message>\x1b[0m');
                            return;
                        }
                        let sent = 0;
                        console.log(`\x1b[33mBroadcasting message to all guilds...\x1b[0m`);
                        this.client.guilds.cache.forEach(g => {
                            const channel = g.channels.cache.find(c => c.isTextBased() && c.permissionsFor(g.members.me!)?.has('SendMessages')) as TextChannel;
                            if (channel) {
                                channel.send(`\x1b[1m[BROADCAST ADMIN]\x1b[0m\n${bMsg}`).catch(() => {});
                                sent++;
                            }
                        });
                        console.log(`\x1b[32m✅ Broadcast sent to ${sent} servers.\x1b[0m`);
                    }
                    break;
                case 'stop':
                case 'exit':
                    console.log('\x1b[31mShutting down bot...\x1b[0m');
                    this.client.destroy();
                    process.exit(0);
                    break;
                default:
                    console.log(`\x1b[31mUnknown command: ${command}\x1b[0m`);
                    console.log('Available commands: \x1b[32mping, stats, leave, send, eval, clear, invite, setstatus, dm, guilds, ban, broadcast, stop\x1b[0m');
            }
        } catch (error) {
            console.error(error);
        }
    }
}
