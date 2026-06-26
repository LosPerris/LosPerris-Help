import { EmbedBuilder } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';

export default {
    name: 'guildMemberRoleRemove',
    async execute(member: any, role: any, client: any) {
        if (member.user.bot) return;

        const embed = new EmbedBuilder()
            .setTitle('➖ Rol Removido')
            .setDescription(`Se le ha quitado el rol ${role} a **${member.user.tag}**`)
            .setColor(0xe67e22) // Naranja
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: `ID Usuario: ${member.id}` });

        await sendLog(member.guild, embed);
    }
};
