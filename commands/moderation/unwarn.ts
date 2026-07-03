import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('warn_remove')
            .addUserOption(option =>
                slashOpt(
                    option.setName('usuario').setRequired(true),
                    'warn_remove', 'usuario'))
            .addIntegerOption(option =>
                slashOpt(
                    option.setName('cantidad').setRequired(false).setMinValue(1),
                    'warn_remove', 'cantidad'))
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
        'warn_remove'
    ),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || interactionOrMessage.guild?.id || 'es';
        const member = await Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let cantidad;
        let guild;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getMember('usuario');
            cantidad = interactionOrMessage.options.getInteger('cantidad') || 1;
            guild = interactionOrMessage.guild;
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.unwarn.errNoUser'))] });
            }
            cantidad = parseInt(prefixArgs[1]) || 1;
            guild = message.guild;
        }

        try {
            const warnings = await db.getWarnings(usuario.id, guild.id);

            if (warnings.length === 0) {
                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.unwarn.noWarningsTitle'))
                    .setDescription(await t(guildId, 'commands.unwarn.noWarningsDesc', { user: usuario.toString() }))
                    .setColor(Colors.SUCCESS);
                return interactionOrMessage.isChatInputCommand?.()
                    ? interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral })
                    : interactionOrMessage.reply({ embeds: [embed] });
            }

            const toRemove = Math.min(cantidad, warnings.length);
            for (let i = 0; i < toRemove; i++) {
                await db.removeWarning(warnings[i].id);
            }

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.unwarn.successTitle'))
                .setDescription(await t(guildId, 'commands.unwarn.successDesc', { count: toRemove, user: usuario.toString() }))
                .setThumbnail(usuario.displayAvatarURL())
                .setColor(Colors.SUCCESS);

            if (interactionOrMessage.isChatInputCommand?.()) {
                await interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                interactionOrMessage.reply({ embeds: [embed] });
            }

            try {
                const embedDM = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.unwarn.dmTitle'))
                    .setDescription(await t(guildId, 'commands.unwarn.dmDesc', { count: toRemove, guild: guild.name }))
                    .setThumbnail(guild.iconURL())
                    .setColor(Colors.SUCCESS);

                await usuario.send({ embeds: [embedDM] });
            } catch (e) {
                console.error('Error sending unwarn DM:', e);
            }

        } catch (error: any) {
            console.error('Error removing warnings:', error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.unwarn.errGeneric')).setColor(Colors.ERROR);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [errorEmbed] });
            }
        }
    },

    name: 'warn_remove',
    category: '🛡️ Moderación'
};
