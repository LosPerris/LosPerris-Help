import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';

export default {
    // Datos del comando Slash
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

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Verificación de Permisos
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

        // Verificar si es un Comando Slash
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario');
            motivo = interaction.options.getString('motivo') || 'No especificado';
            author = interaction.user;
            guild = interaction.guild;
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Debes mencionar a un usuario para expulsar.').setColor(0xFF0000);
                return message.reply({ embeds: [errorEmbed] });
            }
            motivo = prefixArgs.slice(1).join(' ') || 'No especificado';
            author = message.author;
            guild = message.guild;
        }

        // Verificaciones propias y del Bot (Common)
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

        // Verificación de jerarquía de roles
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
            // Intentar enviar mensaje directo
            try {
                const embedDM = new EmbedBuilder()
                    .setTitle('🚪 Has sido expulsado')
                    .setDescription(`Has sido expulsado de **${guild.name}**.\n**Motivo:** ${motivo}`)
                    .setColor(0xFF0000);
                await usuario.send({ embeds: [embedDM] });
            } catch { }

            await usuario.kick(motivo);

            // Registrar acción en la base de datos
            await db.addModAction('kick', guild.id, usuario.id, author.id, motivo);

            if (interactionOrMessage.isChatInputCommand?.()) {
                const embed = new EmbedBuilder()
                    .setTitle('✅ Usuario expulsado')
                    .setDescription(`${usuario} ha sido expulsado del servidor.`)
                    .addFields({ name: 'Motivo', value: motivo, inline: false })
                    .setFooter({ text: `Moderador: ${author.tag}`, iconURL: author.displayAvatarURL() })
                    .setColor(0x00FF00); // Green

                await interactionOrMessage.reply({ embeds: [embed] });
            } else {
                const embed = new EmbedBuilder()
                    .setTitle('✅ Usuario expulsado')
                    .setDescription(`${usuario} ha sido expulsado del servidor.`)
                    .addFields({ name: 'Motivo', value: motivo, inline: false })
                    .setFooter({ text: `Moderador: ${author.tag}`, iconURL: author.displayAvatarURL() })
                    .setColor(0x00FF00); // Green
                interactionOrMessage.reply({ embeds: [embed] });
            }

            // REGISTRO DE MODERACIÓN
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

    // Metadatos del comando de prefijo
    name: 'kick',
    category: '🛡️ Moderación'
};
