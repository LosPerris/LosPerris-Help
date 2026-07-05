import { Dashboard } from '../dashboard';
import { DashboardCommand } from './index';

export const embedCommand: DashboardCommand = {
    name: 'embed',
    execute(dashboard, args) {
        const channelId = args.shift();
        const fullText = args.join(' ');
        const parts = fullText.split('|').map(s => s.trim());
        if (!channelId || parts.length < 2) return console.log('\x1b[31mUsage: embed <channel_id> <title> | <desc>\x1b[0m');
        const channel = dashboard.client.channels.cache.get(channelId);
        if (channel && channel.isTextBased()) {
            const { EmbedBuilder } = require('discord.js');
            const embed = new EmbedBuilder().setTitle(parts[0]).setDescription(parts[1]).setColor('#b1443f');
            (channel as any).send({ embeds: [embed] })
                .then(() => console.log('\x1b[32mEmbed sent.\x1b[0m'))
                .catch((err: any) => console.error(err));
        } else {
            console.log(`\x1b[31mChannel not found\x1b[0m`);
        }
    }
};
