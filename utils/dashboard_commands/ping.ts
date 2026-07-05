import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const pingCommand: DashboardCommand = {
    name: 'ping',
    execute(dashboard, args) {
        console.log(`Pong! WebSocket Ping: ${dashboard.client.ws.ping}ms`);
    }
};
