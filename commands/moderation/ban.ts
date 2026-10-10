import { EmbedBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { getModerationSettings } from '../../utils/guildSettings';
import { sendPublicModEmbed } from '../../utils/modPublic';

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

            if (modSettings.ban_dm) {
                try {
                    const embedDM = new EmbedBuilder()
                        .setTitle(await t(guildId, 'commands.ban.dmTitle'))
                        .setDescription(await t(guildId, 'commands.ban.dmDesc', { guild: guild.name, reason: razon }))
                        .setColor(Colors.ERROR);
                    await usuario.send({ embeds: [embedDM] });
                } catch (e) {
                    console.error('Error sending ban DM:', e);
                }
            }

            await guild.members.ban(usuario, { reason: razon });
            await db.addModAction('ban', guild.id, usuario.id, author.id, razon);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.ban.successTitle'))
                .setDescription(await t(guildId, 'commands.ban.successDesc', { user: usuario.toString() }))
                .setThumbnail(usuario.displayAvatarURL())
                .addFields(
                    { name: await t(guildId, 'common.logUser'), value: `${usuario.tag}\n\`${usuario.id}\``, inline: true },
                    { name: await t(guildId, 'common.logModerator'), value: `${author.tag}\n<@${author.id}>`, inline: true },
                    { name: await t(guildId, 'common.logReason'), value: razon, inline: false }
                )
                .setFooter({ text: await t(guildId, 'commands.kick.moderatorFooter', { mod: author.tag }), iconURL: author.displayAvatarURL() })
                .setTimestamp()
                .setColor(Colors.ERROR);

            const confirmEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.ban.confirmDesc', { user: usuario.toString(), reason: razon }))
                .setColor(Colors.SUCCESS);

            if (modSettings.ban_public) {
                const sent = await sendPublicModEmbed(guild, interactionOrMessage.channel, embed);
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
