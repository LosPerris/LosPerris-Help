import { EmbedBuilder } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';

export default {
    name: 'guildMemberRoleRemove',
    async execute(member: any, role: any, client: any) {
        if (member.user.bot) return;

        const embed = new EmbedBuilder()
            .setTitle('➖ Rol Removido')
            .setDescription(`Se le ha quitado el rol ${role} a **${member.user.tag}**`)
            .setColor(Colors.WARNING)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: `ID Usuario: ${member.id}` });

        await sendLog(member.guild, embed);
    }
};
