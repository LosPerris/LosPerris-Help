import { EmbedBuilder } from 'discord.js';
import { sendLog, LOG_TYPES } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    name: 'guildMemberRoleAdd',
    async execute(client: any, member: any, role: any) {
        if (member.user.bot) return;

        const guildId = member.guild.id;
        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'events.logs.roleAdded.title'))
            .setDescription(await t(guildId, 'events.logs.roleAdded.desc', { role: role.toString(), user: member.user.tag }))
            .setColor(Colors.SUCCESS)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: await t(guildId, 'common.userIdLog', { id: member.id }) });

        await sendLog(member.guild, embed, LOG_TYPES.role_add);
    }
};
