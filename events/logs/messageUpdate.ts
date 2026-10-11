import { EmbedBuilder, Message } from 'discord.js';
import { sendLog, LOG_TYPES } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    name: 'messageUpdate',
    async execute(client: any, oldMessage: Message, newMessage: Message) {
        if (!oldMessage.guild || !oldMessage.author || oldMessage.author.bot) return;
        
        if (oldMessage.content === newMessage.content) return;

        const guildId = oldMessage.guild.id;
        await sendLog(oldMessage.guild, LOG_TYPES.message_edit, async () => {
            const empty = await t(guildId, 'events.logs.messageEdited.empty');
            return new EmbedBuilder()
                .setTitle(await t(guildId, 'events.logs.messageEdited.title'))
                .setDescription(await t(guildId, 'events.logs.messageEdited.desc', { author: oldMessage.author!.tag, channel: oldMessage.channel.toString() }))
                .setColor(Colors.WARNING)
                .setThumbnail(oldMessage.author!.displayAvatarURL())
                .addFields(
                    { name: await t(guildId, 'events.logs.messageEdited.before'), value: oldMessage.content?.substring(0, 1024) || empty },
                    { name: await t(guildId, 'events.logs.messageEdited.after'), value: newMessage.content?.substring(0, 1024) || empty },
                    { name: await t(guildId, 'events.logs.messageEdited.link'), value: await t(guildId, 'events.logs.messageEdited.linkValue', { url: newMessage.url }) }
                )
                .setFooter({ text: await t(guildId, 'events.logs.messageEdited.footer', { id: newMessage.id }) });
        });
    }
};
