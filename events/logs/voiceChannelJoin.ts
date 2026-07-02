import { EmbedBuilder } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    name: 'voiceChannelJoin',
    async execute(client: any, member: any, channel: any) {
        if (member.user.bot) return;

        const guildId = member.guild.id;
        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'events.logs.voiceJoin.title'))
            .setDescription(await t(guildId, 'events.logs.voiceJoin.desc', { user: member.user.tag, channel: channel.toString() }))
            .setColor(Colors.INFO)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: await t(guildId, 'events.logs.voiceJoin.footer', { id: member.id }) });

        await sendLog(member.guild, embed);
    }
};
