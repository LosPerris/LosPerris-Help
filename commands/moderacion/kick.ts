import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('❌ Expulsa a un usuario del servidor')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a expulsar')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo de la expulsión')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

    // Unified execution
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Permissions Check
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.KickMembers)) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Permiso denegado')
                .setDescription('No tienes permisos para expulsar usuarios.')
                .setColor(0xFF0000);

            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        let usuario;
        let motivo;
        let author;
        let guild;

        // Check if it's a Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario');
            motivo = interaction.options.getString('motivo') || 'No especificado';
            author = interaction.user;
            guild = interaction.guild;
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply('❌ Debes mencionar a un usuario para expulsar.');
            }
            motivo = prefixArgs.slice(1).join(' ') || 'No especificado';
            author = message.author;
            guild = message.guild;
        }

        // Self and Bot Checks (Common)
        if (usuario.id === author.id) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Acción inválida')
                .setDescription('No puedes expulsarte a ti mismo.')
                .setColor(0xFF0000);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        // Role Hierarchy Check
        if (usuario.roles.highest.position >= interactionOrMessage.member.roles.highest.position &&
            author.id !== guild.ownerId) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Acción no permitida')
                .setDescription('No puedes expulsar a alguien con un rol igual o superior al tuyo.')
                .setColor(0xFF0000);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        try {
            // Try to send DM
            try {
                const embedDM = new EmbedBuilder()
                    .setTitle('🚪 Has sido expulsado')
                    .setDescription(`Has sido expulsado de **${guild.name}**.\n**Motivo:** ${motivo}`)
                    .setColor(0xFF0000);
                await usuario.send({ embeds: [embedDM] });
            } catch { }

            await usuario.kick(motivo);

            // Log to database
            await db.addModAction('kick', guild.id, usuario.id, author.id, motivo);

            if (interactionOrMessage.isChatInputCommand?.()) {
                const embed = new EmbedBuilder()
                    .setTitle('✅ Usuario expulsado')
                    .setDescription(`${usuario} ha sido expulsado del servidor.`)
                    .addFields({ name: 'Motivo', value: motivo, inline: false })
                    .setFooter({ text: `Moderador: ${author.tag}`, iconURL: author.displayAvatarURL() })
                    .setColor(config.COLOR_GENERAL);

                await interactionOrMessage.reply({ embeds: [embed] });
            } else {
                interactionOrMessage.reply(`✅ ${usuario.user.tag} ha sido expulsado. Motivo: ${motivo}`);
            }

            // MOD LOG
            const client = interactionOrMessage.client;
            const logEmbed = new EmbedBuilder()
                .setTitle('🚪 Expulsión (Kick)')
                .setColor(0xFF8C00) // Dark Orange
                .addFields(
                    { name: 'Usuario', value: `${usuario.user.tag} (<@${usuario.id}>)`, inline: true },
                    { name: 'Moderador', value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: 'Motivo', value: motivo, inline: false }
                )
                .setTimestamp();
            await sendModLog(client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error kicking user:', error);
            const embed = new EmbedBuilder()
                .setTitle('❌ Error')
                .setDescription('No tengo permiso para expulsar a este usuario.')
                .setColor(0xFF0000);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }
    },

    // Prefix command metadata
    name: 'kick',
    category: '🛡️ Moderación'
};
