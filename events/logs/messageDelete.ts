import { EmbedBuilder, Message } from 'discord.js';
import { sendLog, LOG_TYPES } from '../../utils/logs/logSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    name: 'messageDelete',
    async execute(client: any, message: Message) {
        if (!message.guild || !message.author || message.author.bot) return;

        const guildId = message.guild.id;
        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'events.logs.messageDeleted.title'))
            .setDescription(await t(guildId, 'events.logs.messageDeleted.desc', { author: message.author.tag, channel: message.channel.toString() }))
            .setColor(Colors.ERROR)
            .setThumbnail(message.author.displayAvatarURL())
            .setFooter({ text: await t(guildId, 'events.logs.messageDeleted.footer', { id: message.id }) });

        if (message.content) {
            embed.addFields({ name: await t(guildId, 'events.logs.messageDeleted.originalContent'), value: message.content.substring(0, 1024) });
        } else if (message.attachments.size > 0) {
            embed.addFields({
                name: await t(guildId, 'events.logs.messageDeleted.attachments'),
                value: await t(guildId, 'events.logs.messageDeleted.attachmentsValue')
            });
        } else {
            embed.addFields({
                name: await t(guildId, 'events.logs.messageDeleted.emptyContent'),
                value: await t(guildId, 'events.logs.messageDeleted.emptyValue')
            });
        }

        await sendLog(message.guild, embed, LOG_TYPES.message_delete);
    }
};
