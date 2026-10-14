import { EmbedBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { getModerationSettings } from '../../utils/guildSettings';
import { sendPublicStyled, sendStyledToTarget } from '../../utils/modPublic';
import { moderationContext } from '../../utils/messageContext';
import {
    resolveBanDmText,
    resolveBanPublicText,
    resolveEmbedColor,
    EMBED_COLOR_DEFAULTS,
} from '../../utils/customMessages';

export default {
    _data: null,

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || interactionOrMessage.guild?.id || 'es';
        const member = await Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let razon;
        let author;
        let guild;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getUser('usuario');
            razon = interactionOrMessage.options.getString('razon') || await t(guildId, 'commands.ban.noReason');
            author = interactionOrMessage.user;
            guild = interactionOrMessage.guild;
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.users.first();
            if (!usuario) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.ban.errNoUser'))] });
            }
            razon = prefixArgs.slice(1).join(' ') || await t(guildId, 'commands.ban.noReason');
            author = message.author;
            guild = message.guild;
        }

        if (usuario.id === author.id) {
            return interactionOrMessage.isChatInputCommand?.()
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.ban.errBanSelf'))], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.ban.errBanSelf'))] });
        }

        if (usuario.id === interactionOrMessage.client.user.id) {
            return interactionOrMessage.isChatInputCommand?.()
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.ban.errBanBot'))], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.ban.errBanBot'))] });
        }

        const targetMember = guild.members.cache.get(usuario.id);

        if (targetMember) {
            if (!(await Permissions.checkHierarchy(interactionOrMessage, targetMember, guild))) return;

            if (!targetMember.bannable) {
                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.ban.errActionDenied'))
                    .setDescription(await t(guildId, 'commands.ban.errHierarchy'))
                    .setColor(Colors.ERROR);
                return interactionOrMessage.isChatInputCommand?.()
                    ? interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral })
                    : interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        try {
            const modSettings = await getModerationSettings(guild.id);
            const isSlash = interactionOrMessage.isChatInputCommand?.();

            const banCtx = moderationContext({ guild, target: usuario, moderator: author, extra: { reason: razon } });
            const banVars = banCtx.vars;

            if (modSettings.ban_dm) {
                try {
                    const dmText = await resolveBanDmText(guildId, banVars);
                    await sendStyledToTarget(usuario, guildId, {
                        stylePrefix: 'ban_dm',
                        title: dmText.title,
                        description: dmText.description,
                        color: await resolveEmbedColor(guildId, 'ban_dm_color', EMBED_COLOR_DEFAULTS.ban_dm_color),
                        thumbnailUrl: guild.iconURL(),
                        footerIconURL: guild.iconURL(),
                        context: banCtx,
                    });
                } catch (e) {
                    console.error('Error sending ban DM:', e);
                }
            }

            await guild.members.ban(usuario, { reason: razon });
            await db.addModAction('ban', guild.id, usuario.id, author.id, razon);

            const publicText = await resolveBanPublicText(guildId, banVars);
            const banColor = await resolveEmbedColor(guildId, 'ban_color', EMBED_COLOR_DEFAULTS.ban_color);
            const banFields = [
                { name: await t(guildId, 'common.logUser'), value: `${usuario.tag}\n${usuario.toString?.() || `<@${usuario.id}>`}\n\`${usuario.id}\``, inline: true },
                { name: await t(guildId, 'common.logModerator'), value: `${author.tag}\n<@${author.id}>`, inline: true },
                { name: await t(guildId, 'common.logReason'), value: razon, inline: false },
            ];
            const banFooter = {
                text: await t(guildId, 'commands.kick.moderatorFooter', { mod: '{{moderator_tag}}' }),
                iconURL: author.displayAvatarURL(),
            };

            const confirmEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.ban.confirmDesc', { user: usuario.toString(), reason: razon }))
                .setColor(Colors.SUCCESS);

            if (modSettings.ban_public) {
                const sent = await sendPublicStyled(guild, interactionOrMessage.channel, {
                    stylePrefix: 'ban',
                    title: publicText.title,
                    description: publicText.description,
                    color: banColor,
                    thumbnailUrl: usuario.displayAvatarURL(),
                    fields: banFields,
                    footer: banFooter,
                    context: banCtx,
                });
                if (isSlash) {
                    const channelMention = sent?.channel?.toString?.() || interactionOrMessage.channel?.toString?.() || '';
                    await interactionOrMessage.reply({
                        embeds: [confirmEmbed.setDescription(await t(guildId, 'commands.ban.confirmPublicDesc', {
                            user: usuario.toString(),
                            reason: razon,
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
                .setTitle(await t(guildId, 'commands.ban.logTitle'))
                .setColor(Colors.MODERATION)
                .addFields(
                    { name: await t(guildId, 'common.logUser'), value: `${usuario.tag} (<@${usuario.id}>)`, inline: true },
                    { name: await t(guildId, 'common.logModerator'), value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: await t(guildId, 'common.logReason'), value: razon, inline: false }
                )
                .setTimestamp();
            await sendModLog(interactionOrMessage.client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error banning user:', error);
            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.ban.errTitle'))
                .setDescription(await t(guildId, 'commands.ban.errNoPermission'))
                .setColor(Colors.ERROR);

            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }
    },

    name: 'banadd',
    category: '🛡️ Moderación'
};
