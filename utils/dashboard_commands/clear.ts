import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const clearCommand: DashboardCommand = {
    name: 'clear',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'clear' });
    }
};
