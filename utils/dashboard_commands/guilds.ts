import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const guildsCommand: DashboardCommand = {
    name: 'guilds',
    execute(dashboard, args) {
        console.log(`\x1b[36m--- Lista Completa de Servidores (${dashboard.client.guilds.cache.size}) ---\x1b[0m`);
        dashboard.client.guilds.cache.forEach(g => {
            console.log(`> ${g.name} | ID: ${g.id} | Users: ${g.memberCount}`);
        });
        console.log('\x1b[36m----------------------------------------\x1b[0m');
    }
};
