import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';

export default {
    // Datos del comando Slash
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

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Verificación de Permisos
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.BanMembers)) {
            const errorEmbed = new EmbedBuilder().setDescription('❌ No tienes permisos para banear usuarios.').setColor(0xFF0000);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [errorEmbed] });
            }
        }

        // This command requires slightly more complex user resolution because "ban" can take an ID not in guild
        // For simplicity and matching current logic, we'll try to resolve user object.
        // Slash uses "usuario" (User type)
        // Prefix uses mentions or ID. Current prefix logic only checked mentions.users.first()

        let usuario; // User object
        let razon;
        let author;
        let guild;

        // Verificar si es un Comando Slash
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getUser('usuario');
            razon = interaction.options.getString('razon') || 'No especificada';
            author = interaction.user;
            guild = interaction.guild;
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.users.first();
            if (!usuario) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Debes mencionar a un usuario para banear.').setColor(0xFF0000);
                return message.reply({ embeds: [errorEmbed] });
            }
            razon = prefixArgs.slice(1).join(' ') || 'No especificada';
            author = message.author;
            guild = message.guild;
        }

        // Verificaciones propias y del Bot
        if (usuario.id === author.id) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Acción inválida')
                .setDescription('No puedes banearte a ti mismo.')
                .setColor(0xFF0000);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        // Need client to check bot ID? No, client is globally available usually or passed in. 
        // We can check against the message/interaction client user.
        if (usuario.id === interactionOrMessage.client.user.id) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Acción inválida')
                .setDescription('No puedo banearme a mí mismo.')
                .setColor(0xFF0000);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        // Miembro del servidor objetivo
        const targetMember = guild.members.cache.get(usuario.id);

        if (targetMember) {
            // Verificar si el autor es de mayor rango que el objetivo
            if (targetMember.roles.highest.position >= interactionOrMessage.member.roles.highest.position && author.id !== guild.ownerId) {
                const embed = new EmbedBuilder()
                    .setTitle('❌ Acción no permitida')
                    .setDescription('No puedes banear a alguien con un rol igual o superior al tuyo.')
                    .setColor(0xFF0000);
                if (interactionOrMessage.isChatInputCommand?.()) {
                    return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
                } else {
                    return interactionOrMessage.reply({ embeds: [embed] });
                }
            }

            // Verificar si el bot tiene permisos
            if (!targetMember.bannable) {
                const embed = new EmbedBuilder()
                    .setTitle('❌ Acción denegada')
                    .setDescription('No puedo banear a este usuario porque tiene un rol superior o igual al mío.')
                    .setColor(0xFF0000);
                if (interactionOrMessage.isChatInputCommand?.()) {
                    return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
                } else {
                    return interactionOrMessage.reply({ embeds: [embed] });
                }
            }
        }

        try {
            await guild.members.ban(usuario, { reason: razon });

            // Registrar acción en la base de datos
            await db.addModAction('ban', guild.id, usuario.id, author.id, razon);

            if (interactionOrMessage.isChatInputCommand?.()) {
                const embed = new EmbedBuilder()
                    .setTitle('✅ Usuario baneado')
                    .setDescription(`${usuario} ha sido baneado del servidor.`)
                    .setThumbnail(usuario.displayAvatarURL())
                    .addFields(
                        { name: 'Razón', value: razon, inline: false },
                        { name: 'ID del usuario', value: usuario.id, inline: false }
                    )
                    .setColor(0x00FF00); // Changed to Green
                await interactionOrMessage.reply({ embeds: [embed] });
            } else {
                const embed = new EmbedBuilder()
                    .setTitle('✅ Usuario baneado')
                    .setDescription(`${usuario} ha sido baneado del servidor.`)
                    .setThumbnail(usuario.displayAvatarURL())
                    .addFields(
                        { name: 'Razón', value: razon, inline: false },
                        { name: 'ID del usuario', value: usuario.id, inline: false }
                    )
                    .setColor(0x00FF00); // Changed to Green
                interactionOrMessage.reply({ embeds: [embed] });
            }

            // REGISTRO DE MODERACIÓN
            const client = interactionOrMessage.client;
            const logEmbed = new EmbedBuilder()
                .setTitle('🔨 Baneo (Ban)')
                .setColor(0xFF0000)
                .addFields(
                    { name: 'Usuario', value: `${usuario.tag} (<@${usuario.id}>)`, inline: true },
                    { name: 'Moderador', value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: 'Motivo', value: razon, inline: false }
                )
                .setTimestamp();
            await sendModLog(client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error banning user:', error);
            const embed = new EmbedBuilder()
                .setTitle('❌ Error')
                .setDescription('No tengo permiso para banear a este usuario.')
                .setColor(0xFF0000);

            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }
    },

    // Metadatos del comando de prefijo
    name: 'ban_add',
    category: '🛡️ Moderación'
};
