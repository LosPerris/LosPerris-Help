import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';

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
        const member = Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let razon;
        let author;
        let guild;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getUser('usuario');
            razon = interactionOrMessage.options.getString('razon') || 'No especificada';
            author = interactionOrMessage.user;
            guild = interactionOrMessage.guild;
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.users.first();
            if (!usuario) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed('Debes mencionar a un usuario para banear.')] });
            }
            razon = prefixArgs.slice(1).join(' ') || 'No especificada';
            author = message.author;
            guild = message.guild;
        }

        if (usuario.id === author.id) {
            return interactionOrMessage.isChatInputCommand?.()
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed('No puedes banearte a ti mismo.')], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed('No puedes banearte a ti mismo.')] });
        }

        if (usuario.id === interactionOrMessage.client.user.id) {
            return interactionOrMessage.isChatInputCommand?.()
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed('No puedo banearme a mí mismo.')], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed('No puedo banearme a mí mismo.')] });
        }

        const targetMember = guild.members.cache.get(usuario.id);

        if (targetMember) {
            if (!Permissions.checkHierarchy(interactionOrMessage, targetMember, guild)) return;

            if (!targetMember.bannable) {
                const embed = new EmbedBuilder()
                    .setTitle('❌ Acción denegada')
                    .setDescription('No puedo banear a este usuario porque tiene un rol superior o igual al mío.')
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
                .setTitle('✅ Usuario baneado')
                .setDescription(`${usuario} ha sido baneado del servidor.`)
                .setThumbnail(usuario.displayAvatarURL())
                .addFields(
                    { name: 'Razón', value: razon, inline: false },
                    { name: 'ID del usuario', value: usuario.id, inline: false }
                )
                .setColor(Colors.SUCCESS);

            if (interactionOrMessage.isChatInputCommand?.()) {
                await interactionOrMessage.reply({ embeds: [embed] });
            } else {
                interactionOrMessage.reply({ embeds: [embed] });
            }

            const logEmbed = new EmbedBuilder()
                .setTitle('🔨 Baneo (Ban)')
                .setColor(Colors.MODERATION)
                .addFields(
                    { name: 'Usuario', value: `${usuario.tag} (<@${usuario.id}>)`, inline: true },
                    { name: 'Moderador', value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: 'Motivo', value: razon, inline: false }
                )
                .setTimestamp();
            await sendModLog(interactionOrMessage.client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error banning user:', error);
            const embed = new EmbedBuilder()
                .setTitle('❌ Error')
                .setDescription('No tengo permiso para banear a este usuario.')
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
