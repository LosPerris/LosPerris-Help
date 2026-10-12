import { EmbedBuilder, MessageFlags, TextChannel } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { getModerationSettings } from '../../utils/guildSettings';
import {
    resolveWarnEmbedText,
    resolveAutoBanDmText,
    resolveAutoBanPublicText,
    resolveEmbedColor,
    EMBED_COLOR_DEFAULTS,
} from '../../utils/customMessages';
import { sendStyledAnnouncement, resolveStyle, resolveAuthorOpts } from '../../utils/embedStyle';
import { sendStyledToTarget } from '../../utils/modPublic';

function isImageAttachment(file: { contentType?: string | null; name?: string | null } | null) {
    if (!file) return false;
    if (file.contentType?.startsWith('image/')) return true;
    return /\.(png|jpe?g|gif|webp)$/i.test(file.name || '');
}

function imageUrlFromAttachment(file: { url?: string; contentType?: string | null; name?: string | null } | null) {
    if (!file?.url || !isImageAttachment(file)) return null;
    return file.url;
}

/** Discord packs 3 inline fields per row; blank spacer forces a clean 2×2 grid. */
const INLINE_SPACER = { name: '\u200b', value: '\u200b', inline: true as const };

async function resolvePublicWarnChannel(guild: any, fallbackChannel: any) {
    const channelId = await db.getGuildConfig(guild.id, 'warn_channel');
    if (!channelId) return fallbackChannel;

    try {
        const channel = await guild.channels.fetch(channelId).catch(() => null);
        if (channel?.isTextBased?.()) return channel as TextChannel;
    } catch {
        // fall through
    }
    return fallbackChannel;
}

export default {
    _data: null,

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || interactionOrMessage.guild?.id || 'es';
        const member = await Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let motivo;
        let author;
        let guild;
        let imageUrl: string | null = null;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getMember('usuario');
            motivo = interactionOrMessage.options.getString('motivo') || await t(guildId, 'commands.warn.noReason');
            author = interactionOrMessage.user;
            guild = interactionOrMessage.guild;
            imageUrl = imageUrlFromAttachment(interactionOrMessage.options.getAttachment('imagen'));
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
            const attached = message.attachments?.find((a: { url?: string; contentType?: string; name?: string }) => isImageAttachment(a));
            imageUrl = attached?.url || null;
        }

        if (usuario.id === author.id) {
            return interactionOrMessage.isChatInputCommand?.()
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.warn.errWarnSelf'))], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed(await t(guildId, 'commands.warn.errWarnSelf'))] });
        }

        if (!(await Permissions.checkHierarchy(interactionOrMessage, usuario, guild))) return;

        try {
            const modSettings = await getModerationSettings(guild.id);
            await db.addWarning(usuario.id, guild.id, author.id, motivo);
            const warnings = await db.getWarnings(usuario.id, guild.id);
            const count = warnings.length;
            const threshold = modSettings.warn_auto_ban_threshold;
            const isSlash = interactionOrMessage.isChatInputCommand?.();

            const warnText = await resolveWarnEmbedText(guildId, usuario.toString());
            const warnColor = await resolveEmbedColor(guildId, 'warn_color', EMBED_COLOR_DEFAULTS.warn_color);
            const warnFields = [
                { name: await t(guildId, 'common.logUser'), value: `${usuario.user?.tag || usuario.tag}\n\`${usuario.id}\`\n${usuario.toString()}`, inline: true },
                { name: await t(guildId, 'common.logModerator'), value: `${author.tag}\n<@${author.id}>`, inline: true },
                INLINE_SPACER,
                { name: await t(guildId, 'common.logReason'), value: motivo, inline: true },
                { name: await t(guildId, 'commands.warn.totalWarningsLabel'), value: `\`${count}/${threshold}\``, inline: true },
            ];
            const warnFooter = {
                text: await t(guildId, 'commands.kick.moderatorFooter', { mod: author.tag }),
                iconURL: author.displayAvatarURL(),
            };

            const confirmEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.warn.confirmDesc', {
                    user: usuario.toString(),
                    reason: motivo,
                    count
                }))
                .setColor(Colors.SUCCESS);

            if (modSettings.warn_public) {
                const sourceChannel = interactionOrMessage.channel;
                const publicChannel = await resolvePublicWarnChannel(guild, sourceChannel);

                try {
                    const { style, imageUrl: resolvedImage, footer } = await resolveStyle(guildId, 'warn', {
                        imageUrl,
                        footer: warnFooter,
                    });
                    const extras = await resolveAuthorOpts(guildId, 'warn', style, guild.name, guild.iconURL());
                    await sendStyledAnnouncement(publicChannel, {
                        asEmbed: style.asEmbed,
                        thumbnail: style.thumbnail,
                        thumbnailUrl: usuario.displayAvatarURL(),
                        title: warnText.title,
                        description: warnText.description,
                        color: warnColor,
                        fields: warnFields,
                        footer,
                        footerText: style.footerText,
                        footerIcon: style.footerIcon,
                        imageUrl: resolvedImage,
                        ...extras,
                    });
                } catch (e) {
                    console.error('Error enviando warn público:', e);
                }

                if (isSlash) {
                    const channelMention = publicChannel?.toString?.() || sourceChannel?.toString?.() || '';
                    await interactionOrMessage.reply({
                        embeds: [
                            confirmEmbed.setDescription(await t(guildId, 'commands.warn.confirmPublicDesc', {
                                user: usuario.toString(),
                                reason: motivo,
                                count,
                                channel: channelMention
                            }))
                        ],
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

            if (modSettings.warn_dm) {
                try {
                    await sendStyledToTarget(usuario, guildId, {
                        stylePrefix: 'warn',
                        title: await t(guildId, 'commands.warn.dmTitle'),
                        description: await t(guildId, 'commands.warn.dmDesc', { guild: guild.name }),
                        color: warnColor,
                        thumbnailUrl: guild.iconURL(),
                        fields: [
                            { name: await t(guildId, 'common.logReason'), value: motivo, inline: false },
                            { name: await t(guildId, 'commands.warn.totalWarningsLabel'), value: count.toString(), inline: false },
                        ],
                        footer: { text: await t(guildId, 'commands.warn.dmFooter') },
                        keepFooter: true,
                    });
                } catch (error) {
                    console.error('Error enviando DM al usuario:', error);
                }
            }

            if (modSettings.warn_auto_ban && count >= threshold) {
                if (modSettings.ban_dm) {
                    const autoBanDm = await resolveAutoBanDmText(guildId, { guild: guild.name, threshold });
                    try {
                        await sendStyledToTarget(usuario, guildId, {
                            stylePrefix: 'auto_ban_dm',
                            title: autoBanDm.title,
                            description: autoBanDm.description,
                            color: await resolveEmbedColor(guildId, 'auto_ban_dm_color', EMBED_COLOR_DEFAULTS.auto_ban_dm_color),
                            thumbnailUrl: guild.iconURL(),
                            footerIconURL: guild.iconURL(),
                        });
                    } catch (error) {
                        console.error('Error enviando DM de ban:', error);
                    }
                }

                await guild.members.ban(usuario, { reason: await t(guildId, 'commands.warn.autoBanReason', { threshold }) });

                const autoBanPublicDesc = await resolveAutoBanPublicText(guildId, { user: usuario.toString(), threshold });
                const autoBanPublicColor = await resolveEmbedColor(guildId, 'auto_ban_public_color', EMBED_COLOR_DEFAULTS.auto_ban_public_color);
                const {
                    style: autoBanStyle,
                    imageUrl: autoBanImage,
                    footer: autoBanFooter,
                } = await resolveStyle(guildId, 'auto_ban_public', { footerIconURL: guild.iconURL() });
                const autoBanExtras = await resolveAuthorOpts(
                    guildId,
                    'auto_ban_public',
                    autoBanStyle,
                    guild.name,
                    guild.iconURL()
                );

                if (modSettings.warn_public) {
                    const publicChannel = await resolvePublicWarnChannel(guild, interactionOrMessage.channel);
                    try {
                        await sendStyledAnnouncement(publicChannel, {
                            asEmbed: autoBanStyle.asEmbed,
                            thumbnail: autoBanStyle.thumbnail,
                            thumbnailUrl: usuario.displayAvatarURL(),
                            description: autoBanPublicDesc,
                            color: autoBanPublicColor,
                            footer: autoBanFooter,
                            footerText: autoBanStyle.footerText,
                            footerIcon: autoBanStyle.footerIcon,
                            imageUrl: autoBanImage,
                            ...autoBanExtras,
                        });
                    } catch (e) {
                        console.error('Error enviando auto-ban público:', e);
                    }
                }

                const confirmBanEmbed = new EmbedBuilder()
                    .setDescription(autoBanPublicDesc)
                    .setColor(autoBanPublicColor);

                if (isSlash) {
                    await interactionOrMessage.followUp({ embeds: [confirmBanEmbed], flags: MessageFlags.Ephemeral });
                } else {
                    await sendStyledAnnouncement(interactionOrMessage.channel, {
                        asEmbed: autoBanStyle.asEmbed,
                        thumbnail: autoBanStyle.thumbnail,
                        thumbnailUrl: usuario.displayAvatarURL(),
                        description: autoBanPublicDesc,
                        color: autoBanPublicColor,
                        footer: autoBanFooter,
                        footerText: autoBanStyle.footerText,
                        footerIcon: autoBanStyle.footerIcon,
                        imageUrl: autoBanImage,
                        ...autoBanExtras,
                    });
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

    name: 'warnadd',
    description: '⚠️ Advierte a un usuario. El umbral de auto-ban se configura por servidor.',
    category: '🛡️ Moderación'
};
