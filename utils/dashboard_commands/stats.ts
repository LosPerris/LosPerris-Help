import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const statsCommand: DashboardCommand = {
    name: 'stats',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'log', message: `Servers: ${server.client.guilds.cache.size} | Users: ${server.client.users.cache.size} | Uptime: ${Math.floor((server.client.uptime || 0) / 60000)}m` });
    }
};
