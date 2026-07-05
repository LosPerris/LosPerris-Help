import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const restartCommand: DashboardCommand = {
    name: 'restart',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'log', message: '\x1b[31mRestarting process...\x1b[0m' });
        server.client.destroy();
        process.exit(1);
    }
};
