import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const evalCommand: DashboardCommand = {
    name: 'eval',
    execute(dashboard, args) {
        const code = args.join(' ');
        if (!code) return console.log('\x1b[31mUsage: eval <code>\x1b[0m');
        try {
            const client = dashboard.client; 
            const result = eval(code);
            const util = require('util');
            console.log(`\x1b[32mEval Result:\x1b[0m`, util.inspect(result, { depth: 0 }));
        } catch (err) {
            console.error(`\x1b[31mEval Error:\x1b[0m`, err);
        }
    }
};
