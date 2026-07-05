import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const leaveCommand: DashboardCommand = {
    name: 'leave',
    execute(server, args, socket) {
        const guildId = args.shift();
        if (!guildId) return server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: leave <guild_id>\x1b[0m' });
        const guild = server.client.guilds.cache.get(guildId);
        if (guild) {
            guild.leave().then(g => server.sendToSocket(socket, { type: 'log', message: `Left guild: ${g.name}` })).catch((err) => server.sendToSocket(socket, { type: 'log', message: String(err) }));
        } else {
            server.sendToSocket(socket, { type: 'log', message: `Guild not found: ${guildId}` });
        }
    }
};
