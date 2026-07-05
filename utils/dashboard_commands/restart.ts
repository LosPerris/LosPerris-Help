import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const restartCommand: DashboardCommand = {
    name: 'restart',
    execute(dashboard, args) {
        console.log('\x1b[31mRestarting process...\x1b[0m');
        dashboard.client.destroy();
        process.exit(1);
    }
};
