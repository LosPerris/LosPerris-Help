import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const clearCommand: DashboardCommand = {
    name: 'clear',
    execute(dashboard, args) {
        dashboard.clearLogs();
    }
};
