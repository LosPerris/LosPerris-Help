import { EmbedBuilder, MessageFlags, TextChannel } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { getModerationSettings } from '../../utils/guildSettings';

/** Discord packs 3 inline fields per row; blank spacer forces a clean 2×2 grid. */
const INLINE_SPACER = { name: '\u200b', value: '\u200b', inline: true as const };

function applyTemplate(template: string, vars: Record<string, string | number>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
        vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : `{{${key}}}`
    );
}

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

async function resolveWarnEmbedText(guildId: string, userMention: string) {
    const customTitle = await db.getGuildConfig(guildId, 'warn_title');
    const customDesc = await db.getGuildConfig(guildId, 'warn_desc');
    const title = (typeof customTitle === 'string' && customTitle.trim())
        ? customTitle.trim()
        : await t(guildId, 'commands.warn.issuedTitle');
    const descTemplate = (typeof customDesc === 'string' && customDesc.trim())
        ? customDesc.trim()
        : await t(guildId, 'commands.warn.issuedDesc', { user: '{{user}}' });
    return {
        title,
        description: applyTemplate(descTemplate, { user: userMention })
    };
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
            const modSettings = await getModerationSettings(guild.id);
            await db.addWarning(usuario.id, guild.id, author.id, motivo);
            const warnings = await db.getWarnings(usuario.id, guild.id);
            const count = warnings.length;
            const threshold = modSettings.warn_auto_ban_threshold;
            const isSlash = interactionOrMessage.isChatInputCommand?.();

            const warnText = await resolveWarnEmbedText(guildId, usuario.toString());
            const embedPublico = new EmbedBuilder()
                .setTitle(warnText.title)
                .setDescription(warnText.description)
                .setThumbnail(usuario.displayAvatarURL())
                .addFields(
                    { name: await t(guildId, 'common.logUser'), value: `${usuario.user?.tag || usuario.tag}\n\`${usuario.id}\`\n${usuario.toString()}`, inline: true },
                    { name: await t(guildId, 'common.logModerator'), value: `${author.tag}\n<@${author.id}>`, inline: true },
                    INLINE_SPACER,
                    { name: await t(guildId, 'commands.warn.totalWarningsLabel'), value: `\`${count}/${threshold}\``, inline: true },
                    { name: await t(guildId, 'common.logReason'), value: motivo, inline: true }
                )
                .setFooter({ text: await t(guildId, 'commands.kick.moderatorFooter', { mod: author.tag }), iconURL: author.displayAvatarURL() })
                .setTimestamp()
                .setColor(Colors.WARNING);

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
                    await publicChannel.send({ embeds: [embedPublico] });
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
            }

            if (modSettings.warn_auto_ban && count >= threshold) {
                if (modSettings.ban_dm) {
                    const embedBan = new EmbedBuilder()
                        .setTitle(await t(guildId, 'commands.warn.autoBanDmTitle'))
                        .setDescription(await t(guildId, 'commands.warn.autoBanDmDesc', { guild: guild.name, threshold }))
                        .setThumbnail(guild.iconURL())
                        .setColor(Colors.ERROR);

                    try {
                        await usuario.send({ embeds: [embedBan] });
                    } catch (error) {
                        console.error('Error enviando DM de ban:', error);
                    }
                }

                await guild.members.ban(usuario, { reason: await t(guildId, 'commands.warn.autoBanReason', { threshold }) });

                const banEmbed = new EmbedBuilder()
                    .setDescription(await t(guildId, 'commands.warn.autoBanPublic', { user: usuario.toString(), threshold }))
                    .setColor(Colors.ERROR);

                if (modSettings.warn_public) {
                    const publicChannel = await resolvePublicWarnChannel(guild, interactionOrMessage.channel);
                    try {
                        await publicChannel.send({ embeds: [banEmbed] });
                    } catch (e) {
                        console.error('Error enviando auto-ban público:', e);
                    }
                }

                if (isSlash) {
                    await interactionOrMessage.followUp({ embeds: [banEmbed], flags: MessageFlags.Ephemeral });
                } else {
                    await interactionOrMessage.channel.send({ embeds: [banEmbed] });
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
