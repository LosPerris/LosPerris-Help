import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const stopCommand: DashboardCommand = {
    name: 'stop',
    execute(dashboard, args) {
        console.log('\x1b[31mShutting down...\x1b[0m');
        dashboard.client.destroy();
        process.exit(0);
    }
};
