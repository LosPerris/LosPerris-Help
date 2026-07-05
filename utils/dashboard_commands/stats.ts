import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const statsCommand: DashboardCommand = {
    name: 'stats',
    execute(dashboard, args) {
        console.log(`Servers: ${dashboard.client.guilds.cache.size} | Users: ${dashboard.client.users.cache.size} | Uptime: ${Math.floor((dashboard.client.uptime || 0) / 60000)}m`);
    }
};
