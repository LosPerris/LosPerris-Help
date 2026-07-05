import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const evalCommand: DashboardCommand = {
    name: 'eval',
    execute(server, args, socket) {
        const code = args.join(' ');
        if (!code) return server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: eval <code>\x1b[0m' });
        try {
            const client = server.client; 
            const result = eval(code);
            const util = require('util');
            server.sendToSocket(socket, { type: 'log', message: `\x1b[32mEval Result:\x1b[0m ` + util.inspect(result, { depth: 0 }) });
        } catch (err) {
            server.sendToSocket(socket, { type: 'log', message: `\x1b[31mEval Error:\x1b[0m ` + err });
        }
    }
};
