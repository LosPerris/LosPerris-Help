import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const treeCommand: DashboardCommand = {
    name: 'tree',
    execute(dashboard, args) {
        console.log(`\x1b[36m--- Server Tree ---\x1b[0m`);
        dashboard.client.guilds.cache.first(5).forEach(g => {
            console.log(`\x1b[1m${g.name}\x1b[0m (${g.id})`);
            g.channels.cache.filter(c => c.isTextBased()).first(3).forEach(c => {
                console.log(`  \u2514\u2500 #${c.name}`);
            });
            if (g.channels.cache.size > 3) console.log(`  \u2514\u2500 ... y ${g.channels.cache.size - 3} mas`);
        });
    }
};
