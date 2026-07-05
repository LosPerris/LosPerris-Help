import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const cacheCommand: DashboardCommand = {
    name: 'cache',
    execute(dashboard, args) {
        console.log(`Cache: ${dashboard.client.users.cache.size} Users | ${dashboard.client.guilds.cache.size} Guilds | ${dashboard.client.channels.cache.size} Channels`);
    }
};
