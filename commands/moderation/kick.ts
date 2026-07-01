import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';

export default {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('👢 Expulsa a un usuario del servidor')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a expulsar')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo de la expulsión')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const member = Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let motivo;
        let author;
        let guild;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getMember('usuario');
            motivo = interactionOrMessage.options.getString('motivo') || 'No especificado';
            author = interactionOrMessage.user;
            guild = interactionOrMessage.guild;
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed('Debes mencionar a un usuario para expulsar.')] });
            }
            motivo = prefixArgs.slice(1).join(' ') || 'No especificado';
            author = message.author;
            guild = message.guild;
        }

        if (usuario.id === author.id) {
            return interactionOrMessage.isChatInputCommand?.()
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed('No puedes expulsarte a ti mismo.')], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed('No puedes expulsarte a ti mismo.')] });
        }

        if (!Permissions.checkHierarchy(interactionOrMessage, usuario, guild)) return;

        try {
            try {
                const embedDM = new EmbedBuilder()
                    .setTitle('🚪 Has sido expulsado')
                    .setDescription(`Has sido expulsado de **${guild.name}**.\n**Motivo:** ${motivo}`)
                    .setColor(Colors.ERROR);
                await usuario.send({ embeds: [embedDM] });
            } catch (e) {
                console.error('Error sending kick DM:', e);
            }

            await usuario.kick(motivo);
            await db.addModAction('kick', guild.id, usuario.id, author.id, motivo);

            const embed = new EmbedBuilder()
                .setTitle('✅ Usuario expulsado')
                .setDescription(`${usuario} ha sido expulsado del servidor.`)
                .addFields({ name: 'Motivo', value: motivo, inline: false })
                .setFooter({ text: `Moderador: ${author.tag}`, iconURL: author.displayAvatarURL() })
                .setColor(Colors.SUCCESS);

            if (interactionOrMessage.isChatInputCommand?.()) {
                await interactionOrMessage.reply({ embeds: [embed] });
            } else {
                interactionOrMessage.reply({ embeds: [embed] });
            }

            const logEmbed = new EmbedBuilder()
                .setTitle('🚪 Expulsión (Kick)')
                .setColor(Colors.MODERATION)
                .addFields(
                    { name: 'Usuario', value: `${usuario.user.tag} (<@${usuario.id}>)`, inline: true },
                    { name: 'Moderador', value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: 'Motivo', value: motivo, inline: false }
                )
                .setTimestamp();
            await sendModLog(interactionOrMessage.client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error kicking user:', error);
            const embed = new EmbedBuilder()
                .setTitle('❌ Error')
                .setDescription('No tengo permiso para expulsar a este usuario.')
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
