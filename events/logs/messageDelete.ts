import { EmbedBuilder, Message } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';

export default {
    name: 'messageDelete',
    async execute(message: Message, client: any) {
        if (!message.guild || !message.author || message.author.bot) return;

        const embed = new EmbedBuilder()
            .setTitle('🗑️ Mensaje Eliminado')
            .setDescription(`Un mensaje de **${message.author.tag}** fue eliminado en ${message.channel}`)
            .setColor(0xff0000) // Rojo puro
            .setThumbnail(message.author.displayAvatarURL())
            .setFooter({ text: `ID Mensaje: ${message.id}` });

        if (message.content) {
            embed.addFields({ name: 'Contenido Original', value: message.content.substring(0, 1024) });
        } else if (message.attachments.size > 0) {
            embed.addFields({ name: 'Archivos', value: 'El mensaje contenía imágenes/archivos que no pueden ser recuperados.' });
        } else {
            embed.addFields({ name: 'Contenido', value: '*El mensaje estaba vacío o solo contenía un Embed.*' });
        }

        await sendLog(message.guild, embed);
    }
};
