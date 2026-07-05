import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const maintenanceCommand: DashboardCommand = {
    name: 'maintenance',
    execute(server, args, socket) {
        const mode = args[0];
        if (mode === 'on') {
            server.isMaintenance = true;
            server.sendToSocket(socket, { type: 'log', message: '\x1b[31m[MAINTENANCE MODE ACTIVATED] Bot will ignore users.\x1b[0m' });
            server.client.user?.setStatus('dnd');
            server.client.user?.setActivity('MAINTENANCE', { type: 3 });
        } else if (mode === 'off') {
            server.isMaintenance = false;
            server.sendToSocket(socket, { type: 'log', message: '\x1b[32m[MAINTENANCE MODE DEACTIVATED] Bot is back online.\x1b[0m' });
            server.client.user?.setStatus('online');
            server.client.user?.setActivity('ayudar a Ponsscito', { type: 0 });
        } else {
            server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: maintenance <on|off>\x1b[0m' });
        }
    }
};
