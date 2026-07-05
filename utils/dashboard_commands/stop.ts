import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const stopCommand: DashboardCommand = {
    name: 'stop',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'log', message: '\x1b[31mShutting down...\x1b[0m' });
        server.client.destroy();
        process.exit(0);
    }
};
