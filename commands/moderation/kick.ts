import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';
import { getModerationSettings } from '../../utils/guildSettings';
import { sendPublicModEmbed } from '../../utils/modPublic';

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

            if (modSettings.kick_dm) {
                try {
                    const embedDM = new EmbedBuilder()
                        .setTitle(await t(guildId, 'commands.kick.dmTitle'))
                        .setDescription(await t(guildId, 'commands.kick.dmDesc', { guild: guild.name, reason: motivo }))
                        .setColor(Colors.ERROR);
                    await usuario.send({ embeds: [embedDM] });
                } catch (e) {
                    console.error('Error sending kick DM:', e);
                }
            }

            await usuario.kick(motivo);
            await db.addModAction('kick', guild.id, usuario.id, author.id, motivo);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.kick.successTitle'))
                .setDescription(await t(guildId, 'commands.kick.successDesc', { user: usuario.toString() }))
                .setThumbnail(usuario.displayAvatarURL())
                .addFields(
                    { name: await t(guildId, 'common.logUser'), value: `${usuario.user.tag}\n\`${usuario.id}\``, inline: true },
                    { name: await t(guildId, 'common.logModerator'), value: `${author.tag}\n<@${author.id}>`, inline: true },
                    { name: await t(guildId, 'common.logReason'), value: motivo, inline: false }
                )
                .setFooter({ text: await t(guildId, 'commands.kick.moderatorFooter', { mod: author.tag }), iconURL: author.displayAvatarURL() })
                .setTimestamp()
                .setColor(Colors.WARNING);

            const confirmEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.kick.confirmDesc', { user: usuario.toString(), reason: motivo }))
                .setColor(Colors.SUCCESS);

            if (modSettings.kick_public) {
                const sent = await sendPublicModEmbed(guild, interactionOrMessage.channel, embed);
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
