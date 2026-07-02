import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    data: new SlashCommandBuilder()
        .setName('ban_add')
        .setDescription('🔨 Banea a un usuario permanentemente del servidor')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a banear')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón del ban')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || 'es';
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
            await guild.members.ban(usuario, { reason: razon });
            await db.addModAction('ban', guild.id, usuario.id, author.id, razon);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.ban.successTitle'))
                .setDescription(await t(guildId, 'commands.ban.successDesc', { user: usuario.toString() }))
                .setThumbnail(usuario.displayAvatarURL())
                .addFields(
                    { name: await t(guildId, 'commands.ban.reasonLabel'), value: razon, inline: false },
                    { name: await t(guildId, 'commands.ban.idLabel'), value: usuario.id, inline: false }
                )
                .setColor(Colors.SUCCESS);

            if (interactionOrMessage.isChatInputCommand?.()) {
                await interactionOrMessage.reply({ embeds: [embed] });
            } else {
                interactionOrMessage.reply({ embeds: [embed] });
            }

            const logEmbed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.ban.logTitle'))
                .setColor(Colors.MODERATION)
                .addFields(
                    { name: await t(guildId, 'commands.ban.logUserLabel'), value: `${usuario.tag} (<@${usuario.id}>)`, inline: true },
                    { name: await t(guildId, 'commands.ban.logModLabel'), value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: await t(guildId, 'commands.ban.logReasonLabel'), value: razon, inline: false }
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

    name: 'ban_add',
    category: '🛡️ Moderación'
};
