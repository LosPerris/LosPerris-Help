import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const sendCommand: DashboardCommand = {
    name: 'send',
    execute(server, args, socket) {
        const channelId = args.shift();
        const message = args.join(' ');
        if (!channelId || !message) return server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: send <channel_id> <message>\x1b[0m' });
        const channel = server.client.channels.cache.get(channelId);
        if (channel && channel.isTextBased()) {
            (channel as any).send(message).then(() => server.sendToSocket(socket, { type: 'log', message: `Message sent to ${channelId}` })).catch((err: any) => server.sendToSocket(socket, { type: 'log', message: String(err) }));
        } else {
            server.sendToSocket(socket, { type: 'log', message: `Text channel not found: ${channelId}` });
        }
    }
};
