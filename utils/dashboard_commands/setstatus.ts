import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const setstatusCommand: DashboardCommand = {
    name: 'setstatus',
    execute(server, args, socket) {
        const typeStr = args.shift()?.toLowerCase();
        const statusMsg = args.join(' ');
        const types: any = { playing: 0, watching: 3, listening: 2, competing: 5 };
        if (!typeStr || !statusMsg || !(typeStr in types)) return server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: setstatus <playing|watching|listening|competing> <message>\x1b[0m' });
        server.client.user?.setActivity(statusMsg, { type: types[typeStr] });
        server.sendToSocket(socket, { type: 'log', message: `\x1b[32mStatus changed\x1b[0m` });
    }
};
