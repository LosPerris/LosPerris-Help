import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const sendCommand: DashboardCommand = {
    name: 'send',
    execute(dashboard, args) {
        const channelId = args.shift();
        const message = args.join(' ');
        if (!channelId || !message) return console.log('\x1b[31mUsage: send <channel_id> <message>\x1b[0m');
        const channel = dashboard.client.channels.cache.get(channelId);
        if (channel && channel.isTextBased()) {
            (channel as any).send(message).then(() => console.log(`Message sent to ${channelId}`)).catch(console.error);
        } else {
            console.log(`Text channel not found: ${channelId}`);
        }
    }
};
