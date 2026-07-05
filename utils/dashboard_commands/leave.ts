import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const leaveCommand: DashboardCommand = {
    name: 'leave',
    execute(dashboard, args) {
        const guildId = args.shift();
        if (!guildId) return console.log('\x1b[31mUsage: leave <guild_id>\x1b[0m');
        const guild = dashboard.client.guilds.cache.get(guildId);
        if (guild) {
            guild.leave().then(g => console.log(`Left guild: ${g.name}`)).catch(console.error);
        } else {
            console.log(`Guild not found: ${guildId}`);
        }
    }
};
