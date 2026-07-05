import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const banCommand: DashboardCommand = {
    name: 'ban',
    execute(server, args, socket) {
        const gId = args.shift();
        const uId = args.shift();
        const reason = args.join(' ') || 'Baneado desde el Panel de Control';
        if (!gId || !uId) return server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: ban <guild_id> <user_id> [reason]\x1b[0m' });
        const guild = server.client.guilds.cache.get(gId);
        if (!guild) return server.sendToSocket(socket, { type: 'log', message: `\x1b[31m Guild not found\x1b[0m` });
        guild.members.ban(uId, { reason })
            .then(() => console.log(`\x1b[32m User ${uId} banned from ${guild.name}\x1b[0m`))
            .catch((err: any) => server.sendToSocket(socket, { type: 'log', message: `\x1b[31m Error banning user:\x1b[0m ${err.message}` }));
    }
};
