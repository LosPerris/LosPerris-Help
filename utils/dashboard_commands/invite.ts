import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const inviteCommand: DashboardCommand = {
    name: 'invite',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'log', message: `\x1b[36m Enlace de Invitacion:\x1b[0m https://discord.com/api/oauth2/authorize?client_id=${server.client.user?.id}&permissions=8&scope=bot%20applications.commands` });
    }
};
