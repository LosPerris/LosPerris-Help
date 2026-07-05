import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const inviteCommand: DashboardCommand = {
    name: 'invite',
    execute(dashboard, args) {
        console.log(`\x1b[36m Enlace de Invitacion:\x1b[0m https://discord.com/api/oauth2/authorize?client_id=${dashboard.client.user?.id}&permissions=8&scope=bot%20applications.commands`);
    }
};
