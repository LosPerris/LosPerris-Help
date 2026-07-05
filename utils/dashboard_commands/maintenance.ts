import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const maintenanceCommand: DashboardCommand = {
    name: 'maintenance',
    execute(dashboard, args) {
        const mode = args[0];
        if (mode === 'on') {
            dashboard.isMaintenance = true;
            console.log('\x1b[31m[MAINTENANCE MODE ACTIVATED] Bot will ignore users.\x1b[0m');
            dashboard.client.user?.setStatus('dnd');
            dashboard.client.user?.setActivity('MAINTENANCE', { type: 3 });
        } else if (mode === 'off') {
            dashboard.isMaintenance = false;
            console.log('\x1b[32m[MAINTENANCE MODE DEACTIVATED] Bot is back online.\x1b[0m');
            dashboard.client.user?.setStatus('online');
            dashboard.client.user?.setActivity('ayudar a Ponsscito', { type: 0 });
        } else {
            console.log('\x1b[31mUsage: maintenance <on|off>\x1b[0m');
        }
    }
};
