import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const dmCommand: DashboardCommand = {
    name: 'dm',
    execute(server, args, socket) {
        const userId = args.shift();
        const dmMsg = args.join(' ');
        if (!userId || !dmMsg) return server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: dm <user_id> <message>\x1b[0m' });
        server.client.users.fetch(userId).then(user => {
            user.send(dmMsg)
                .then(() => console.log(`\x1b[32m DM sent to ${user.tag}\x1b[0m`))
                .catch((err: any) => server.sendToSocket(socket, { type: 'log', message: `\x1b[31m Could not DM user:\x1b[0m ${err.message}` }));
        }).catch(() => server.sendToSocket(socket, { type: 'log', message: `\x1b[31m User not found\x1b[0m` }));
    }
};
