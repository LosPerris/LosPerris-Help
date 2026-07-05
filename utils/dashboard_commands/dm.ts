import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const dmCommand: DashboardCommand = {
    name: 'dm',
    execute(dashboard, args) {
        const userId = args.shift();
        const dmMsg = args.join(' ');
        if (!userId || !dmMsg) return console.log('\x1b[31mUsage: dm <user_id> <message>\x1b[0m');
        dashboard.client.users.fetch(userId).then(user => {
            user.send(dmMsg)
                .then(() => console.log(`\x1b[32m DM sent to ${user.tag}\x1b[0m`))
                .catch((err: any) => console.error(`\x1b[31m Could not DM user:\x1b[0m`, err.message));
        }).catch(() => console.log(`\x1b[31m User not found\x1b[0m`));
    }
};
