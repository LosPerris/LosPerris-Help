import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';
import { getModerationSettings } from '../../utils/guildSettings';
import { sendPublicStyled, sendStyledToTarget } from '../../utils/modPublic';
import { moderationContext } from '../../utils/messageContext';
import {
    resolveKickDmText,
    resolveKickPublicText,
    resolveEmbedColor,
    EMBED_COLOR_DEFAULTS,
} from '../../utils/customMessages';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('kick')
            .addUserOption(option =>
                slashOpt(
                    option.setName('usuario').setRequired(true),
                    'kick', 'usuario'))
            .addStringOption(option =>
                slashOpt(
                    option.setName('motivo').setRequired(false),
                    'kick', 'motivo'))
            .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
        'kick'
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
            motivo = interactionOrMessage.options.getString('motivo') || await t(guildId, 'commands.kick.noReason');
            author = interactionOrMessage.user;
            guild = interactionOrMessage.guild;
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.kick.errNoUser'))] });
            }
            motivo = prefixArgs.slice(1).join(' ') || await t(guildId, 'commands.kick.noReason');
            author = message.author;
            guild = message.guild;
        }

        if (usuario.id === author.id) {
            return interactionOrMessage.isChatInputCommand?.()
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.kick.errKickSelf'))], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.kick.errKickSelf'))] });
        }

        if (!(await Permissions.checkHierarchy(interactionOrMessage, usuario, guild))) return;

        try {
            const modSettings = await getModerationSettings(guild.id);
            const isSlash = interactionOrMessage.isChatInputCommand?.();

            const kickCtx = moderationContext({ guild, target: usuario, moderator: author, extra: { reason: motivo } });
            const kickVars = kickCtx.vars;

            if (modSettings.kick_dm) {
                try {
                    const dmText = await resolveKickDmText(guildId, kickVars);
                    await sendStyledToTarget(usuario, guildId, {
                        stylePrefix: 'kick_dm',
                        title: dmText.title,
                        description: dmText.description,
                        color: await resolveEmbedColor(guildId, 'kick_dm_color', EMBED_COLOR_DEFAULTS.kick_dm_color),
                        thumbnailUrl: guild.iconURL(),
                        footerIconURL: guild.iconURL(),
                        context: kickCtx,
                    });
                } catch (e) {
                    console.error('Error sending kick DM:', e);
                }
            }

            await usuario.kick(motivo);
            await db.addModAction('kick', guild.id, usuario.id, author.id, motivo);

            const publicText = await resolveKickPublicText(guildId, kickVars);
            const kickColor = await resolveEmbedColor(guildId, 'kick_color', EMBED_COLOR_DEFAULTS.kick_color);
            const kickFields = [
                { name: await t(guildId, 'common.logUser'), value: `${usuario.user.tag}\n${usuario.toString()}\n\`${usuario.id}\``, inline: true },
                { name: await t(guildId, 'common.logModerator'), value: `${author.tag}\n<@${author.id}>`, inline: true },
                { name: await t(guildId, 'common.logReason'), value: motivo, inline: false },
            ];
            const kickFooter = {
                text: await t(guildId, 'commands.kick.moderatorFooter', { mod: '{{moderator_tag}}' }),
                iconURL: author.displayAvatarURL(),
            };

            const confirmEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.kick.confirmDesc', { user: usuario.toString(), reason: motivo }))
                .setColor(Colors.SUCCESS);

            if (modSettings.kick_public) {
                const sent = await sendPublicStyled(guild, interactionOrMessage.channel, {
                    stylePrefix: 'kick',
                    title: publicText.title,
                    description: publicText.description,
                    color: kickColor,
                    thumbnailUrl: usuario.displayAvatarURL(),
                    fields: kickFields,
                    footer: kickFooter,
                    context: kickCtx,
                });
                if (isSlash) {
                    const channelMention = sent?.channel?.toString?.() || interactionOrMessage.channel?.toString?.() || '';
                    await interactionOrMessage.reply({
                        embeds: [confirmEmbed.setDescription(await t(guildId, 'commands.kick.confirmPublicDesc', {
                            user: usuario.toString(),
                            reason: motivo,
                            channel: channelMention
                        }))],
                        flags: MessageFlags.Ephemeral
                    });
                } else {
                    await interactionOrMessage.reply({ embeds: [confirmEmbed] });
                }
            } else if (isSlash) {
                await interactionOrMessage.reply({ embeds: [confirmEmbed], flags: MessageFlags.Ephemeral });
            } else {
                await interactionOrMessage.reply({ embeds: [confirmEmbed] });
            }

            const logEmbed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.kick.logTitle'))
                .setColor(Colors.MODERATION)
                .addFields(
                    { name: await t(guildId, 'common.logUser'), value: `${usuario.user.tag} (<@${usuario.id}>)`, inline: true },
                    { name: await t(guildId, 'common.logModerator'), value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: await t(guildId, 'common.logReason'), value: motivo, inline: false }
                )
                .setTimestamp();
            await sendModLog(interactionOrMessage.client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error kicking user:', error);
            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.kick.errTitle'))
                .setDescription(await t(guildId, 'commands.kick.errNoPermission'))
                .setColor(Colors.ERROR);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }
    },

    name: 'kick',
    category: '🛡️ Moderación'
};
