import { EmbedBuilder } from 'discord.js';
import { sendLog, LOG_TYPES } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    name: 'guildMemberRoleRemove',
    async execute(client: any, member: any, role: any) {
        if (member.user.bot) return;

        const guildId = member.guild.id;
        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'events.logs.roleRemoved.title'))
            .setDescription(await t(guildId, 'events.logs.roleRemoved.desc', { role: role.toString(), user: member.user.tag }))
            .setColor(Colors.ERROR)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: await t(guildId, 'common.userIdLog', { id: member.id }) });

        await sendLog(member.guild, embed, LOG_TYPES.role_remove);
    }
};
