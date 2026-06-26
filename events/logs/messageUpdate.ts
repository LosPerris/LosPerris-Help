import { EmbedBuilder, Message } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';

export default {
    name: 'messageUpdate',
    async execute(oldMessage: Message, newMessage: Message, client: any) {
        if (!oldMessage.guild || !oldMessage.author || oldMessage.author.bot) return;
        
        // Ignorar si solo cambió el embed (ej. Discord cargando el link)
        if (oldMessage.content === newMessage.content) return;

        const embed = new EmbedBuilder()
            .setTitle('✏️ Mensaje Editado')
            .setDescription(`Un mensaje de **${oldMessage.author.tag}** fue editado en ${oldMessage.channel}`)
            .setColor(0xf1c40f) // Amarillo
            .setThumbnail(oldMessage.author.displayAvatarURL())
            .addFields(
                { name: 'Antes', value: oldMessage.content?.substring(0, 1024) || '*Vacío*' },
                { name: 'Después', value: newMessage.content?.substring(0, 1024) || '*Vacío*' },
                { name: 'Enlace al mensaje', value: `[Ir al mensaje](${newMessage.url})` }
            )
            .setFooter({ text: `ID Mensaje: ${newMessage.id}` });

        await sendLog(oldMessage.guild, embed);
    }
};
