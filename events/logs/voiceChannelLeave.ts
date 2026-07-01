import { EmbedBuilder } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';

export default {
    name: 'voiceChannelLeave',
    async execute(member: any, channel: any, client: any) {
        if (member.user.bot) return;

        const embed = new EmbedBuilder()
            .setTitle('🚪 Salida de Canal de Voz')
            .setDescription(`**${member.user.tag}** se ha desconectado del canal de voz ${channel}`)
            .setColor(Colors.VOICE)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: `ID Usuario: ${member.id}` });

        await sendLog(member.guild, embed);
    }
};
