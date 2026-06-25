import { Message, EmbedBuilder } from 'discord.js';
import { sendModLog } from '../utils/logger';

export default {
    name: 'messageUpdate',
    async execute(oldMessage: Message, newMessage: Message, client: any) {
        if (!oldMessage.guild || oldMessage.author?.bot) return;

        // If message is not cached, we can't reliably get the old content
        if (oldMessage.partial || newMessage.partial) return;

        // Ignore if the content didn't change (e.g., Discord just added an embed preview to a link)
        if (oldMessage.content === newMessage.content) return;

        const embed = new EmbedBuilder()
            .setTitle('✏️ Mensaje Editado')
            .setColor(0xFFA500) // Orange/Yellow
            .setAuthor({ name: oldMessage.author.tag, iconURL: oldMessage.author.displayAvatarURL() })
            .addFields(
                { name: 'Canal', value: `<#${oldMessage.channel.id}>`, inline: true },
                { name: 'Usuario', value: `<@${oldMessage.author.id}>`, inline: true }
            )
            .setTimestamp();

        // Comprobar si hay contenido antiguo, si está vacío ponemos "(Vacío)"
        const oldContent = oldMessage.content ? oldMessage.content : '(Vacío)';
        const newContent = newMessage.content ? newMessage.content : '(Vacío)';

        // Ensure we don't bypass the 1024 char limit per field
        const safeOld = oldContent.length > 1024 ? oldContent.substring(0, 1021) + '...' : oldContent;
        const safeNew = newContent.length > 1024 ? newContent.substring(0, 1021) + '...' : newContent;

        embed.addFields(
            { name: 'Antes', value: safeOld, inline: false },
            { name: 'Después', value: safeNew, inline: false },
            { name: 'Enlace al mensaje', value: `[Ir al mensaje](${newMessage.url})`, inline: false }
        );

        await sendModLog(client, oldMessage.guild.id, embed);
    }
};
