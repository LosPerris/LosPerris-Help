import { DashboardServer } from '../dashboard_server';
import net from 'net';
import { DashboardCommand } from './index';

export const pingCommand: DashboardCommand = {
    name: 'ping',
    execute(server, args, socket) {
        server.sendToSocket(socket, { type: 'log', message: `Pong! WebSocket Ping: ${server.client.ws.ping}ms` });
    }
};
