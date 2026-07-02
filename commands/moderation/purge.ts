import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('🧹 Borra una cantidad masiva de mensajes a la vez')
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription(`Cantidad de mensajes a borrar (1-${config.PURGE_LIMIT})`)
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(config.PURGE_LIMIT))
        .addUserOption(option => 
            option.setName('usuario')
                .setDescription('Usuario específico para borrarle los mensajes (Opcional)')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || interactionOrMessage.guild?.id || 'es';
        const member = await Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let cantidad;
        let targetUser: any;
        let user;

        if (interactionOrMessage.isChatInputCommand?.()) {
            cantidad = interactionOrMessage.options.getInteger('cantidad');
            targetUser = interactionOrMessage.options.getUser('usuario');
            user = interactionOrMessage.user;

            try {
                await interactionOrMessage.deferReply({ flags: MessageFlags.Ephemeral });
                
                const fetchLimit = targetUser ? config.PURGE_LIMIT : cantidad;
                const fetched = await interactionOrMessage.channel.messages.fetch({ limit: fetchLimit });
                
                let deletedCount = 0;
                if (targetUser) {
                    const userMessages = fetched.filter((m: any) => m.author.id === targetUser.id);
                    const toDelete = Array.from(userMessages.values()).slice(0, cantidad);
                    if (toDelete.length > 0) {
                        const deleted = await interactionOrMessage.channel.bulkDelete(toDelete, true);
                        deletedCount = deleted.size;
                    }
                } else {
                    const deleted = await interactionOrMessage.channel.bulkDelete(cantidad, true);
                    deletedCount = deleted.size;
                }

                const targetStr = targetUser
                    ? await t(guildId, 'commands.purge.successDescTarget', { target: targetUser.toString() })
                    : '';

                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.purge.successTitle'))
                    .setDescription(await t(guildId, 'commands.purge.successDesc', { count: deletedCount, target: targetStr, user: user.toString() }))
                    .setColor(config.COLOR_GENERAL);

                await interactionOrMessage.editReply({ embeds: [embed] });

            } catch (error: any) {
                console.error('Error purging messages:', error);
                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.purge.errTitle'))
                    .setDescription(await t(guildId, 'commands.purge.errOldMessages'))
                    .setColor(Colors.ERROR);
                await interactionOrMessage.editReply({ embeds: [embed] });
            }
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            cantidad = parseInt(prefixArgs[0]);
            targetUser = message.mentions.users.first();
            user = message.author;

            if (!cantidad || cantidad < 1 || cantidad > config.PURGE_LIMIT) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.purge.errInvalidAmount', { limit: config.PURGE_LIMIT }))] });
            }

            try {
                await message.delete().catch(() => { });
                
                const fetchLimit = targetUser ? config.PURGE_LIMIT : cantidad;
                const fetched = await message.channel.messages.fetch({ limit: fetchLimit });
                
                let deletedCount = 0;
                if (targetUser) {
                    const userMessages = fetched.filter((m: any) => m.author.id === targetUser.id);
                    const toDelete = Array.from(userMessages.values()).slice(0, cantidad);
                    if (toDelete.length > 0) {
                        const deleted = await message.channel.bulkDelete(toDelete, true);
                        deletedCount = deleted.size;
                    }
                } else {
                    const deleted = await message.channel.bulkDelete(cantidad, true);
                    deletedCount = deleted.size;
                }

                const targetStr = targetUser
                    ? await t(guildId, 'commands.purge.successShortTarget', { target: targetUser.toString() })
                    : '';

                const embed = new EmbedBuilder()
                    .setDescription(await t(guildId, 'commands.purge.successShort', { count: deletedCount, target: targetStr }))
                    .setColor(config.COLOR_GENERAL);
                const reply = await message.channel.send({ embeds: [embed] });

                setTimeout(() => reply.delete().catch(() => { }), 5000);
            } catch (error: any) {
                console.error('Error purging messages:', error);
                message.channel.send({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.purge.errPrefixOld'))] });
            }
        }
    },

    name: 'purge',
    description: '🚮 Elimina una cantidad de mensajes del canal',
    category: '🛡️ Moderación'
};
