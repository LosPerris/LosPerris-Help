import { EmbedBuilder } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';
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
            .setColor(Colors.WARNING)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: await t(guildId, 'events.logs.roleRemoved.footer', { id: member.id }) });

        await sendLog(member.guild, embed);
    }
};
