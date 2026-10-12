import { EmbedBuilder, MessageFlags, TextChannel } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { getModerationSettings } from '../../utils/guildSettings';
import { resolveModPublicChannel, sendStyledToTarget } from '../../utils/modPublic';
import {
    resolveUnwarnDmText,
    resolveUnwarnPublicText,
    resolveEmbedColor,
    EMBED_COLOR_DEFAULTS,
} from '../../utils/customMessages';
import { resolveAuthorOpts, resolveStyle, sendStyledAnnouncement } from '../../utils/embedStyle';

/** Prefiere el canal de warns; si no, el de mod pública; si no, el canal actual. */
async function resolvePublicUnwarnChannel(guild: any, fallbackChannel: any) {
    const warnChannelId = await db.getGuildConfig(guild.id, 'warn_channel');
    if (warnChannelId) {
        try {
            const channel = await guild.channels.fetch(warnChannelId).catch(() => null);
            if (channel?.isTextBased?.()) return channel as TextChannel;
        } catch {
            // fall through
        }
    }
    return resolveModPublicChannel(guild, fallbackChannel);
}

export default {
    _data: null,

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || interactionOrMessage.guild?.id || 'es';
        const member = await Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let cantidad;
        let guild;
        let author;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getMember('usuario');
            cantidad = interactionOrMessage.options.getInteger('cantidad') || 1;
            guild = interactionOrMessage.guild;
            author = interactionOrMessage.user;
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.unwarn.errNoUser'))] });
            }
            cantidad = parseInt(prefixArgs[1]) || 1;
            guild = message.guild;
            author = message.author;
        }

        try {
            const modSettings = await getModerationSettings(guild.id);
            const isSlash = interactionOrMessage.isChatInputCommand?.();
            const warnings = await db.getWarnings(usuario.id, guild.id);

            if (warnings.length === 0) {
                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.unwarn.noWarningsTitle'))
                    .setDescription(await t(guildId, 'commands.unwarn.noWarningsDesc', { user: usuario.toString() }))
                    .setColor(Colors.SUCCESS);
                return isSlash
                    ? interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral })
                    : interactionOrMessage.reply({ embeds: [embed] });
            }

            const toRemove = Math.min(cantidad, warnings.length);
            for (let i = 0; i < toRemove; i++) {
                await db.removeWarning(warnings[i].id);
            }

            const remaining = warnings.length - toRemove;
            const threshold = modSettings.warn_auto_ban_threshold;

            const publicText = await resolveUnwarnPublicText(guildId, { count: toRemove, user: usuario.toString() });
            const unwarnColor = await resolveEmbedColor(guildId, 'unwarn_color', EMBED_COLOR_DEFAULTS.unwarn_color);
            const unwarnFields = [
                { name: await t(guildId, 'common.logUser'), value: `${usuario.user.tag}\n\`${usuario.id}\`\n${usuario.toString()}`, inline: true },
                { name: await t(guildId, 'common.logModerator'), value: `${author.tag}\n<@${author.id}>`, inline: true },
                { name: '\u200b', value: '\u200b', inline: true },
                { name: await t(guildId, 'commands.unwarn.removedLabel'), value: `\`${toRemove}\``, inline: true },
                { name: await t(guildId, 'commands.unwarn.remainingLabel'), value: `\`${remaining}/${threshold}\``, inline: true },
            ];

            const confirmEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.unwarn.confirmDesc', { count: toRemove, user: usuario.toString() }))
                .setColor(Colors.SUCCESS);

            if (modSettings.unwarn_public) {
                const publicChannel = await resolvePublicUnwarnChannel(guild, interactionOrMessage.channel);
                let sent: any = null;
                try {
                    const { style, imageUrl, footer } = await resolveStyle(guildId, 'unwarn', {
                        footerIconURL: guild.iconURL(),
                    });
                    const extras = await resolveAuthorOpts(guildId, 'unwarn', style, guild.name, guild.iconURL());
                    sent = await sendStyledAnnouncement(publicChannel, {
                        asEmbed: style.asEmbed,
                        thumbnail: style.thumbnail,
                        thumbnailUrl: usuario.displayAvatarURL(),
                        title: publicText.title,
                        description: publicText.description,
                        color: unwarnColor,
                        fields: unwarnFields,
                        footer,
                        footerText: style.footerText,
                        footerIcon: style.footerIcon,
                        imageUrl,
                        ...extras,
                    });
                } catch (e) {
                    console.error('Error enviando unwarn público:', e);
                }
                if (isSlash) {
                    const channelMention = sent?.channel?.toString?.() || publicChannel?.toString?.() || interactionOrMessage.channel?.toString?.() || '';
                    await interactionOrMessage.reply({
                        embeds: [confirmEmbed.setDescription(await t(guildId, 'commands.unwarn.confirmPublicDesc', {
                            count: toRemove,
                            user: usuario.toString(),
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

            if (modSettings.unwarn_dm) {
                try {
                    const dmText = await resolveUnwarnDmText(guildId, { count: toRemove, guild: guild.name });
                    await sendStyledToTarget(usuario, guildId, {
                        stylePrefix: 'unwarn_dm',
                        title: dmText.title,
                        description: dmText.description,
                        color: await resolveEmbedColor(guildId, 'unwarn_dm_color', EMBED_COLOR_DEFAULTS.unwarn_dm_color),
                        thumbnailUrl: guild.iconURL(),
                        footerIconURL: guild.iconURL(),
                    });
                } catch (e) {
                    console.error('Error sending unwarn DM:', e);
                }
            }

            const logEmbed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.unwarn.logTitle'))
                .setColor(Colors.MODERATION)
                .addFields(
                    { name: await t(guildId, 'common.logUser'), value: `${usuario.user.tag} (<@${usuario.id}>)`, inline: true },
                    { name: await t(guildId, 'common.logModerator'), value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: await t(guildId, 'commands.unwarn.removedLabel'), value: toRemove.toString(), inline: true }
                )
                .setTimestamp();
            await sendModLog(interactionOrMessage.client, guild.id, logEmbed);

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

    name: 'warnremove',
    category: '🛡️ Moderación'
};
