import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const guildsCommand: DashboardCommand = {
    name: 'guilds',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'log', message: `\x1b[36m--- Lista Completa de Servidores (${server.client.guilds.cache.size}) ---\x1b[0m` });
        server.client.guilds.cache.forEach(g => {
            server.sendToSocket(socket, { type: 'log', message: `> ${g.name} | ID: ${g.id} | Users: ${g.memberCount}` });
        });
        server.sendToSocket(socket, { type: 'log', message: '\x1b[36m----------------------------------------\x1b[0m' });
    }
};
