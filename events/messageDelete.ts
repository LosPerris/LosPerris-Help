import { Message, EmbedBuilder } from 'discord.js';
import { sendModLog } from '../utils/logger';

export default {
    name: 'messageDelete',
    async execute(message: Message, client: any) {
        if (!message.guild || message.author?.bot) return;

        // Skip logging if the message content is completely empty and has no attachments
        if (!message.content && message.attachments.size === 0) return;

        const embed = new EmbedBuilder()
            .setTitle('🗑️ Mensaje Eliminado')
            .setColor(0xFF0000) // Red
            .setAuthor({ name: message.author.tag, iconURL: message.author.displayAvatarURL() })
            .addFields(
                { name: 'Canal', value: `<#${message.channel.id}>`, inline: true },
                { name: 'Usuario', value: `<@${message.author.id}>`, inline: true }
            )
            .setTimestamp();

        if (message.content) {
            // Limit to 1024 characters for the field value
            const content = message.content.length > 1024 ? message.content.substring(0, 1021) + '...' : message.content;
            embed.addFields({ name: 'Contenido', value: content, inline: false });
        }

        if (message.attachments.size > 0) {
            const attachmentUrls = message.attachments.map(a => `[${a.name}](${a.url})`).join('\n');
            embed.addFields({ name: 'Archivos Adjuntos', value: attachmentUrls, inline: false });
        }

        await sendModLog(client, message.guild.id, embed);
    }
};
