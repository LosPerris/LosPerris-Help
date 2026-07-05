import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const serverinfoCommand: DashboardCommand = {
    name: 'serverinfo',
    execute(server, args, socket) {
        const guildId = args[0];
        if (!guildId) return server.sendToSocket(socket, { type: 'log', message: '\x1b[31mUsage: serverinfo <guild_id>\x1b[0m' });

        const guild = server.client.guilds.cache.get(guildId);
        if (!guild) return server.sendToSocket(socket, { type: 'log', message: `\x1b[31m Servidor no encontrado.\x1b[0m` });

        const owner = server.client.users.cache.get(guild.ownerId);
        const ownerTag = owner ? owner.tag : 'Desconocido';
        const channels = guild.channels.cache.filter(c => c.isTextBased()).map(c => '#' + c.name).slice(0, 5).join(', ');

        server.sendToSocket(socket, { type: 'log', message: `\x1b[36m--- Info del Servidor ---\x1b[0m` });
        server.sendToSocket(socket, { type: 'log', message: `\x1b[33mNombre Real:\x1b[0m ${guild.name}` });
        server.sendToSocket(socket, { type: 'log', message: `\x1b[33mDueño:\x1b[0m ${ownerTag}` });
        server.sendToSocket(socket, { type: 'log', message: `\x1b[33mMiembros:\x1b[0m ${guild.memberCount}` });
        server.sendToSocket(socket, { type: 'log', message: `\x1b[33mCanales:\x1b[0m ${channels}...` });
    }
};
