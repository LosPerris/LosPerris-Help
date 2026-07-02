import { EmbedBuilder } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    name: 'voiceChannelLeave',
    async execute(client: any, member: any, channel: any) {
        if (member.user.bot) return;

        const guildId = member.guild.id;
        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'events.logs.voiceLeave.title'))
            .setDescription(await t(guildId, 'events.logs.voiceLeave.desc', { user: member.user.tag, channel: channel.toString() }))
            .setColor(Colors.VOICE)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: await t(guildId, 'events.logs.voiceLeave.footer', { id: member.id }) });

        await sendLog(member.guild, embed);
    }
};
