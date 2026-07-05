import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const broadcastCommand: DashboardCommand = {
    name: 'broadcast',
    execute(server, args, socket) {
        const bMsg = args.join(' ');
        if (!bMsg) return server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: broadcast <message>\x1b[0m' });
        let sent = 0;
        server.sendToSocket(socket, { type: 'log', message: `\x1b[33mBroadcasting message to all guilds...\x1b[0m` });
        server.client.guilds.cache.forEach(g => {
            const channel = g.channels.cache.find(c => c.isTextBased() && c.permissionsFor(g.members.me!)?.has('SendMessages'));
            if (channel) {
                (channel as any).send(`\x1b[1m[BROADCAST ADMIN]\x1b[0m\n${bMsg}`).catch(() => {});
                sent++;
            }
        });
        server.sendToSocket(socket, { type: 'log', message: `\x1b[32m Broadcast sent to ${sent} servers.\x1b[0m` });
    }
};
