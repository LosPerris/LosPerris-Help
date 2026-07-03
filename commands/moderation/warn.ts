import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('warn_add')
            .addUserOption(option =>
                slashOpt(
                    option.setName('usuario').setRequired(true),
                    'warn_add', 'usuario'))
            .addStringOption(option =>
                slashOpt(
                    option.setName('motivo').setRequired(false),
                    'warn_add', 'motivo'))
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
        'warn_add'
    ),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || interactionOrMessage.guild?.id || 'es';
        const member = await Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let motivo;
        let author;
        let guild;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getMember('usuario');
            motivo = interactionOrMessage.options.getString('motivo') || await t(guildId, 'commands.warn.noReason');
            author = interactionOrMessage.user;
            guild = interactionOrMessage.guild;
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.warn.errNoUser'))] });
            }
            motivo = prefixArgs.slice(1).join(' ') || await t(guildId, 'commands.warn.noReason');
            author = message.author;
            guild = message.guild;
        }

        if (usuario.id === author.id) {
            return interactionOrMessage.isChatInputCommand?.() 
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.warn.errWarnSelf'))], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.warn.errWarnSelf'))] });
        }

        if (!(await Permissions.checkHierarchy(interactionOrMessage, usuario, guild))) return;

        try {
            await db.addWarning(usuario.id, guild.id, author.id, motivo);
            const warnings = await db.getWarnings(usuario.id, guild.id);
            const count = warnings.length;

            const embedPublico = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.warn.issuedTitle'))
                .setDescription(await t(guildId, 'commands.warn.issuedDesc', { user: usuario.toString(), reason: motivo, count }))
                .setThumbnail(usuario.displayAvatarURL())
                .setFooter({ text: await t(guildId, 'commands.kick.moderatorFooter', { mod: author.tag }), iconURL: author.displayAvatarURL() })
                .setColor(Colors.WARNING);

            if (interactionOrMessage.isChatInputCommand?.()) {
                await interactionOrMessage.reply({ embeds: [embedPublico], flags: MessageFlags.Ephemeral });
            } else {
                interactionOrMessage.reply({ embeds: [embedPublico] });
            }

            const embedPrivado = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.warn.dmTitle'))
                .setDescription(await t(guildId, 'commands.warn.dmDesc', { guild: guild.name }))
                .setThumbnail(guild.iconURL())
                .addFields(
                    { name: await t(guildId, 'common.logReason'), value: motivo, inline: false },
                    { name: await t(guildId, 'commands.warn.totalWarningsLabel'), value: count.toString(), inline: false }
                )
                .setFooter({ text: await t(guildId, 'commands.warn.dmFooter') })
                .setColor(Colors.WARNING);

            try {
                await usuario.send({ embeds: [embedPrivado] });
            } catch (error) {
                console.error('Error enviando DM al usuario:', error);
            }

            if (count >= config.AUTO_BAN_THRESHOLD) {
                const embedBan = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.warn.autoBanDmTitle'))
                    .setDescription(await t(guildId, 'commands.warn.autoBanDmDesc', { guild: guild.name, threshold: config.AUTO_BAN_THRESHOLD }))
                    .setThumbnail(guild.iconURL())
                    .setColor(Colors.ERROR);

                try {
                    await usuario.send({ embeds: [embedBan] });
                } catch (error) {
                    console.error('Error enviando DM de ban:', error);
                }

                await guild.members.ban(usuario, { reason: await t(guildId, 'commands.warn.autoBanReason', { threshold: config.AUTO_BAN_THRESHOLD }) });

                const banEmbed = new EmbedBuilder()
                    .setDescription(await t(guildId, 'commands.warn.autoBanPublic', { user: usuario.toString(), threshold: config.AUTO_BAN_THRESHOLD }))
                    .setColor(Colors.ERROR);

                if (interactionOrMessage.isChatInputCommand?.()) {
                    await interactionOrMessage.followUp({ embeds: [banEmbed] });
                } else {
                    interactionOrMessage.channel.send({ embeds: [banEmbed] });
                }
            }

            const client = interactionOrMessage.client;
            const logEmbed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.warn.logTitle'))
                .setColor(Colors.WARNING)
                .addFields(
                    { name: await t(guildId, 'common.logUser'), value: `${usuario.user?.tag || usuario.tag} (<@${usuario.id}>)`, inline: true },
                    { name: await t(guildId, 'common.logModerator'), value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: await t(guildId, 'commands.warn.logTotalLabel'), value: count.toString(), inline: true },
                    { name: await t(guildId, 'common.logReason'), value: motivo, inline: false }
                )
                .setTimestamp();
            await sendModLog(client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error warning user:', error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.warn.errGeneric')).setColor(Colors.ERROR);
            
            if (interactionOrMessage.isChatInputCommand?.()) {
                if (interactionOrMessage.replied || interactionOrMessage.deferred) {
                    return interactionOrMessage.followUp({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral }).catch(() => null);
                } else {
                    return interactionOrMessage.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral }).catch(() => null);
                }
            } else {
                return interactionOrMessage.reply({ embeds: [errorEmbed] }).catch(() => null);
            }
        }
    },

    name: 'warn_add',
    description: `⚠️ Advierte a un usuario. A las ${config.AUTO_BAN_THRESHOLD} advertencias será baneado.`,
    category: '🛡️ Moderación'
};
