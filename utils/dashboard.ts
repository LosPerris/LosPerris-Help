import blessed, { Widgets } from 'blessed';
import contrib from 'blessed-contrib';
import net from 'net';

export class Dashboard {
    private screen!: Widgets.Screen;
    private grid!: any;

    private serverTable!: any;
    private systemLogs!: any;
    private commandLogs!: any;
    private resourceGraph!: any;
    private statsDonut!: any;
    private commandBox!: Widgets.TextboxElement;
    
    private socket!: net.Socket;

    constructor() {
        this.initUI();
        this.connectToServer();
    }

    private initUI() {
        this.screen = blessed.screen({
            smartCSR: true,
            title: 'LosPerris Command Hub'
        });

        // Initialize grid (12 rows, 12 columns)
        this.grid = new contrib.grid({ rows: 12, cols: 12, screen: this.screen });

        // SUNSET COLORS: red, yellow, magenta, white

        this.serverTable = this.grid.set(0, 0, 4, 4, contrib.table, {
            keys: true,
            fg: 'white',
            selectedFg: 'white',
            selectedBg: 'red',
            interactive: true,
            label: ' Top Servers (Live) ',
            width: '30%',
            height: '30%',
            border: { type: 'line', fg: 'red' },
            columnSpacing: 2,
            columnWidth: [15, 8, 19]
        });

        this.resourceGraph = this.grid.set(0, 4, 4, 4, contrib.line, {
            style: {
                line: 'yellow',
                text: 'white',
                baseline: 'red'
            },
            xLabelPadding: 3,
            xPadding: 5,
            showLegend: true,
            wholeNumbersOnly: false,
            label: ' Resource Usage (%) ',
            border: { type: 'line', fg: 'yellow' }
        });

        this.statsDonut = this.grid.set(0, 8, 4, 4, contrib.donut, {
            label: ' Live Stats ',
            radius: 8,
            arcWidth: 3,
            remainColor: 'black',
            yPadding: 2,
            border: { type: 'line', fg: 'red' }
        });

        this.systemLogs = this.grid.set(4, 0, 6, 6, contrib.log, {
            label: ' System Logs ',
            fg: 'white',
            selectedFg: 'white',
            border: { type: 'line', fg: 'yellow' },
            keys: true,
            mouse: true,
            scrollable: true,
            scrollbar: { bg: 'red' }
        });

        this.commandLogs = this.grid.set(4, 6, 6, 6, contrib.log, {
            label: ' Discord Command Activity ',
            fg: 'yellow',
            selectedFg: 'yellow',
            border: { type: 'line', fg: 'red' },
            keys: true,
            mouse: true,
            scrollable: true
        });

        this.commandBox = this.grid.set(10, 0, 2, 12, blessed.textbox, {
            label: ' Command Input (Press Enter) ',
            inputOnFocus: true,
            keys: true,
            mouse: true,
            style: {
                fg: 'white',
                focus: { border: { fg: 'red' } },
                border: { fg: 'yellow' }
            }
        });

        this.systemLogs.log('\x1b[33mConectando al Bot Daemon (Puerto 4000)...\x1b[0m');
        this.commandLogs.log('\x1b[33mEsperando actividad en Discord...\x1b[0m');

        this.setupEvents();
        this.screen.render();
    }

    private connectToServer() {
        this.socket = net.createConnection({ port: 4000, host: '127.0.0.1' }, () => {
            this.systemLogs.log('\x1b[32m[OK] Conectado al Bot Exitosamente.\x1b[0m');
            this.screen.render();
        });

        let buffer = '';
        this.socket.on('data', (data) => {
            buffer += data.toString();
            let boundary = buffer.indexOf('\n');
            while (boundary !== -1) {
                const str = buffer.substring(0, boundary).trim();
                buffer = buffer.substring(boundary + 1);
                boundary = buffer.indexOf('\n');
                
                if (!str) continue;
                try {
                    const parsed = JSON.parse(str);
                    this.handleServerMessage(parsed);
                } catch (e) {
                    this.systemLogs.log('\x1b[31m[ERROR] Data parse fail\x1b[0m');
                }
            }
        });

        this.socket.on('error', (err) => {
            this.systemLogs.log(`\x1b[31m[ERROR TCP]\x1b[0m No se pudo conectar al bot. ¿Está el bot corriendo en segundo plano?`);
            this.screen.render();
        });

        this.socket.on('close', () => {
            this.systemLogs.log(`\x1b[31m[DESCONECTADO] El bot se ha apagado o reiniciado.\x1b[0m`);
            this.screen.render();
            // Intento de reconexión
            setTimeout(() => this.connectToServer(), 5000);
        });
    }

    private handleServerMessage(data: any) {
        if (data.type === 'log') {
            this.systemLogs.log(data.message);
        } else if (data.type === 'clear') {
            this.systemLogs.setContent('');
        } else if (data.type === 'discord_command') {
            const time = new Date().toLocaleTimeString();
            this.commandLogs.log(`[\x1b[36m${time}\x1b[0m] \x1b[33m@${data.user}\x1b[0m usó \x1b[32m/${data.command}\x1b[0m en \x1b[35m${data.location}\x1b[0m`);
        } else if (data.type === 'stats') {
            // Update Table
            this.serverTable.setData({ headers: ['Name', 'Members', 'ID'], data: data.guilds });
            
            // Update Line Chart
            const cpuData = {
                title: 'CPU',
                x: Array.from({length: data.cpuHistory.length}, (_, i) => i.toString()),
                y: data.cpuHistory,
                style: { line: 'red' }
            };
            const ramData = {
                title: 'RAM',
                x: Array.from({length: data.ramHistory.length}, (_, i) => i.toString()),
                y: data.ramHistory,
                style: { line: 'yellow' }
            };
            this.resourceGraph.setData([cpuData, ramData]);
            
            // Update Donut
            this.statsDonut.setData([
                { percent: data.cpuHistory[data.cpuHistory.length - 1] || 0, label: 'CPU', color: 'red' },
                { percent: data.ramHistory[data.ramHistory.length - 1] || 0, label: 'RAM', color: 'yellow' }
            ]);
            
            // Ping label
            this.statsDonut.setLabel(` Ping: ${data.ping}ms `);
        }
        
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
            this.sendCommand(val);
            this.commandBox.clearValue();
            this.commandBox.focus();
            this.screen.render();
        });
    }

    private sendCommand(cmd: string) {
        if (!cmd.trim()) return;
        this.systemLogs.log(`\x1b[36m> ${cmd}\x1b[0m`);
        
        const args = cmd.split(' ');
        const commandName = args.shift()?.toLowerCase();
        if (!commandName) return;

        if (this.socket && !this.socket.destroyed) {
            this.socket.write(JSON.stringify({
                type: 'command',
                command: commandName,
                args: args
            }) + '\n');
        } else {
            this.systemLogs.log('\x1b[31mError: No hay conexión con el bot.\x1b[0m');
        }
    }
}
