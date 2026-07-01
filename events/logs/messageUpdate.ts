import { EmbedBuilder, Message } from 'discord.js';
import { sendLog } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';

export default {
    name: 'messageUpdate',
    async execute(oldMessage: Message, newMessage: Message, client: any) {
        if (!oldMessage.guild || !oldMessage.author || oldMessage.author.bot) return;
        
        if (oldMessage.content === newMessage.content) return;

        const embed = new EmbedBuilder()
            .setTitle('✏️ Mensaje Editado')
            .setDescription(`Un mensaje de **${oldMessage.author.tag}** fue editado en ${oldMessage.channel}`)
            .setColor(Colors.WARNING)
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
