/// <reference types="blessed" />
declare module 'blessed-contrib';

import * as blessed from 'blessed';
import { Widgets } from 'blessed';
import contrib from 'blessed-contrib';
import { Client, TextChannel, EmbedBuilder } from 'discord.js';
import * as util from 'util';
import * as os from 'os';
import { allCommands, DashboardCommand } from './dashboard_commands';

export class Dashboard {
    public static instance: Dashboard | null = null;
    public isMaintenance: boolean = false;
    public commands: Map<string, DashboardCommand> = new Map();

    private screen!: Widgets.Screen;
    private grid!: any;
    
    // Widgets
    private serverTable!: any;
    private cpuRamLine!: any;
    private statsDonut!: any;
    private systemLogs!: any;
    private commandLogs!: any;
    private commandBox!: Widgets.TextboxElement;
    
    // Internal data
    public client: Client;
    private cpuHistory: number[] = [];
    private ramHistory: number[] = [];
    
    // Store original console methods
    private originalConsoleLog = console.log;
    private originalConsoleError = console.error;
    private originalConsoleWarn = console.warn;
    private originalConsoleInfo = console.info;

    // To calculate CPU usage
    private lastCpuCpus: os.CpuInfo[] = os.cpus();

    constructor(client: Client) {
        this.client = client;
        Dashboard.instance = this;
        
        // Initialize blessed screen
        this.screen = blessed.screen({
            smartCSR: true,
            title: 'Command Hub - Advanced'
        });

        // Load Commands
        for (const cmd of allCommands) {
            this.commands.set(cmd.name, cmd);
        }

        // Initialize grid (12 rows, 12 columns)
        this.grid = new contrib.grid({ rows: 12, cols: 12, screen: this.screen });

        this.createWidgets();
        this.interceptConsole();
        this.setupEvents();
        this.screen.render();
        
        setInterval(() => this.updateStats(), 1000);
    }

    private createWidgets() {
        // [Top Left] Server table (spans 4 rows, 4 cols)
        this.serverTable = this.grid.set(0, 0, 4, 4, contrib.table, {
            keys: true,
            fg: 'white',
            selectedFg: 'white',
            selectedBg: 'blue',
            interactive: true,
            label: ' Top Servers (Live) ',
            border: { type: 'line', fg: 'cyan' },
            columnSpacing: 1,
            columnWidth: [15, 6, 18]
        });

        // [Top Middle] CPU & RAM Line Chart (spans 4 rows, 4 cols)
        this.cpuRamLine = this.grid.set(0, 4, 4, 4, contrib.line, {
            style: { line: "yellow", text: "green", baseline: "black" },
            xLabelPadding: 3,
            xPadding: 5,
            showLegend: true,
            wholeNumbersOnly: false,
            label: ' Resource Usage (%) '
        });

        // [Top Right] Stats donut (spans 4 rows, 4 cols)
        this.statsDonut = this.grid.set(0, 8, 4, 4, contrib.donut, {
            label: ' Live Stats ',
            radius: 8,
            arcWidth: 2,
            spacing: 1,
            yPadding: 1,
            data: [{percent: 0, label: 'MEM', color: 'cyan'}]
        });

        // [Middle Left] System Logs (spans 5 rows, 6 cols)
        this.systemLogs = this.grid.set(4, 0, 5, 6, contrib.log, {
            fg: 'green',
            selectedFg: 'green',
            label: ' System Logs ',
            scrollable: true,
            keys: true,
            bufferLength: 200,
            border: { type: 'line', fg: 'cyan' }
        });

        // [Middle Right] Command Activity Logs (spans 5 rows, 6 cols)
        this.commandLogs = this.grid.set(4, 6, 5, 6, contrib.log, {
            fg: 'yellow',
            selectedFg: 'yellow',
            label: ' Discord Command Activity ',
            scrollable: true,
            keys: true,
            bufferLength: 100,
            border: { type: 'line', fg: 'magenta' }
        });

        // [Bottom Right] Command box (spans 3 rows, 12 cols)
        this.commandBox = this.grid.set(9, 0, 3, 12, blessed.textbox, {
            label: ' Command Input (Press Enter) ',
            inputOnFocus: true,
            border: { type: 'line', fg: 'yellow' },
            style: {
                fg: 'white',
                focus: { border: { fg: 'red' } }
            }
        });
        
        this.screen.append(this.commandBox);
        
        this.systemLogs.log('========================================');
        this.systemLogs.log(' LOS PERRIS DASHBOARD V2 INITIALIZED');
        this.systemLogs.log('========================================');
        this.commandLogs.log('Waiting for users to execute commands...');
    }

    private interceptConsole() {
        const logToBox = (...args: any[]) => {
            const str = util.format(...args);
            this.systemLogs.log(str);
            this.screen.render();
        };

        console.log = logToBox;
        console.error = (...args) => logToBox('\x1b[31m[ERROR]\x1b[0m', ...args);
        console.warn = (...args) => logToBox('\x1b[33m[WARN]\x1b[0m', ...args);
        console.info = (...args) => logToBox('\x1b[34m[INFO]\x1b[0m', ...args);
    }

    public logDiscordCommand(user: string, commandName: string, guildName: string = 'DM') {
        const time = new Date().toLocaleTimeString();
        this.commandLogs.log(`[${time}] \x1b[36m@${user}\x1b[0m used \x1b[32m/${commandName}\x1b[0m in \x1b[33m${guildName}\x1b[0m`);
        this.screen.render();
    }

    private setupEvents() {
        // C-c para cerrar el bot por completo
        this.screen.key(['C-c'], () => process.exit(0));

        // Escape quita el enfoque de la caja de texto para poder navegar
        this.commandBox.key(['escape'], () => {
            this.commandBox.cancel();
            this.screen.focusNext();
        });

        // Tabulador para cambiar de panel (para poder usar las flechas)
        this.screen.key(['tab'], () => {
            this.screen.focusNext();
        });

        this.screen.key(['S-tab'], () => {
            this.screen.focusPrevious();
        });

        // Enter para escribir comandos
        this.screen.key(['enter'], () => {
            this.commandBox.focus();
        });

        this.commandBox.on('submit', (val: string) => {
            this.handleCommand(val);
            this.commandBox.clearValue();
            this.commandBox.focus();
            this.screen.render();
        });
    }

    private getCpuUsage(): number {
        const currentCpus = os.cpus();
        let totalIdle = 0, totalTick = 0;
        let lastIdle = 0, lastTick = 0;

        for (let i = 0; i < currentCpus.length; i++) {
            const cpu = currentCpus[i];
            const lastCpu = this.lastCpuCpus[i];
            for (const type in cpu.times) {
                totalTick += (cpu.times as any)[type];
                lastTick += (lastCpu.times as any)[type];
            }
            totalIdle += cpu.times.idle;
            lastIdle += lastCpu.times.idle;
        }

        const idle = totalIdle - lastIdle;
        const total = totalTick - lastTick;
        const percentage = total === 0 ? 0 : 100 - ~~(100 * idle / total);
        
        this.lastCpuCpus = currentCpus;
        return percentage;
    }

    private updateStats() {
        if (!this.client.isReady()) return;

        // 1. Update servers table
        const guilds = this.client.guilds.cache
            .sort((a, b) => b.memberCount - a.memberCount)
            .first(20)
            .map(g => {
                // Strip emojis and non-ASCII chars for SSH compatibility
                let cleanName = g.name.replace(/[^\x00-\x7F]/g, '').trim() || 'Servidor Sin Nombre';
                return [
                    cleanName.length > 15 ? cleanName.substring(0, 12) + '...' : cleanName,
                    g.memberCount.toString(),
                    g.id
                ];
            });
            
        this.serverTable.setData({ headers: ['Name', 'Members', 'ID'], data: guilds });

        // 2. Update resource line chart (CPU & RAM)
        const cpuPercent = this.getCpuUsage();
        const mem = process.memoryUsage();
        const ramPercent = Math.round((mem.rss / os.totalmem()) * 100);
        
        this.cpuHistory.push(cpuPercent);
        this.ramHistory.push(ramPercent);
        if (this.cpuHistory.length > 20) this.cpuHistory.shift();
        if (this.ramHistory.length > 20) this.ramHistory.shift();

        const xLabels = this.cpuHistory.map((_, i) => i.toString());

        this.cpuRamLine.setData([
            { title: 'CPU', x: xLabels, y: this.cpuHistory, style: { line: 'red' } },
            { title: 'RAM', x: xLabels, y: this.ramHistory, style: { line: 'cyan' } }
        ]);

        // 3. Update donut chart (Ping)
        const currentPing = Math.max(0, this.client.ws.ping);
        const pingPercent = Math.min(100, Math.round(currentPing / 5)); // 500ms = 100%
        
        this.statsDonut.setData([
            { percent: pingPercent, label: 'Ping', color: 'green' }
        ]);

        this.screen.render();
    }

    private handleCommand(cmd: string) {
        if (!cmd.trim()) return;
        console.log(`\x1b[36mHub > ${cmd}\x1b[0m`);
        
        const args = cmd.split(' ');
        const commandName = args.shift()?.toLowerCase();
        if (!commandName) return;

        try {
            const command = this.commands.get(commandName);
            if (command) {
                command.execute(this, args);
            } else {
                console.log('\x1b[31mUnknown command.\x1b[0m Available: ' + Array.from(this.commands.keys()).join(', '));
            }
        } catch (error) {
            console.error(error);
        }
    }

    public clearLogs() {
        this.systemLogs.setContent('');
        this.screen.render();
    }
}
