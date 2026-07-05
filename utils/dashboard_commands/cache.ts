import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const cacheCommand: DashboardCommand = {
    name: 'cache',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'log', message: `Cache: ${server.client.users.cache.size} Users | ${server.client.guilds.cache.size} Guilds | ${server.client.channels.cache.size} Channels` });
    }
};
