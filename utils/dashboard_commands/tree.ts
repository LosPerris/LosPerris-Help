import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const treeCommand: DashboardCommand = {
    name: 'tree',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'log', message: `\x1b[36m--- Server Tree ---\x1b[0m` });
        server.client.guilds.cache.first(5).forEach(g => {
            server.sendToSocket(socket, { type: 'log', message: `\x1b[1m${g.name}\x1b[0m (${g.id})` });
            g.channels.cache.filter(c => c.isTextBased()).first(3).forEach(c => {
                server.sendToSocket(socket, { type: 'log', message: `  \u2514\u2500 #${c.name}` });
            });
            if (g.channels.cache.size > 3) server.sendToSocket(socket, { type: 'log', message: `  \u2514\u2500 ... y ${g.channels.cache.size - 3} mas` });
        });
    }
};
