import { EmbedBuilder } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';

export default {
    name: 'guildMemberRoleAdd',
    async execute(member: any, role: any, client: any) {
        if (member.user.bot) return;

        const embed = new EmbedBuilder()
            .setTitle('➕ Rol Agregado')
            .setDescription(`Se le ha otorgado el rol ${role} a **${member.user.tag}**`)
            .setColor(Colors.SUCCESS)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: `ID Usuario: ${member.id}` });

        await sendLog(member.guild, embed);
    }
};
