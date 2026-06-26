import { EmbedBuilder } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';

export default {
    name: 'voiceChannelJoin',
    async execute(member: any, channel: any, client: any) {
        if (member.user.bot) return;

        const embed = new EmbedBuilder()
            .setTitle('🎤 Unión a Canal de Voz')
            .setDescription(`**${member.user.tag}** se ha unido al canal de voz ${channel}`)
            .setColor(0x3498db) // Azul
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: `ID Usuario: ${member.id}` });

        await sendLog(member.guild, embed);
    }
};
