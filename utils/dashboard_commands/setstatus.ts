import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const setstatusCommand: DashboardCommand = {
    name: 'setstatus',
    execute(dashboard, args) {
        const typeStr = args.shift()?.toLowerCase();
        const statusMsg = args.join(' ');
        const types: any = { playing: 0, watching: 3, listening: 2, competing: 5 };
        if (!typeStr || !statusMsg || !(typeStr in types)) return console.log('\x1b[31mUsage: setstatus <playing|watching|listening|competing> <message>\x1b[0m');
        dashboard.client.user?.setActivity(statusMsg, { type: types[typeStr] });
        console.log(`\x1b[32mStatus changed\x1b[0m`);
    }
};
