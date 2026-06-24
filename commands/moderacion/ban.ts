import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('❌ Prohíbe a un usuario del servidor')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a banear')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón del ban')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    // Unified execution
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Permissions Check
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.BanMembers)) {
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ content: '❌ No tienes permisos para banear usuarios.', flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply('❌ No tienes permisos para banear usuarios.');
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

        // Check if it's a Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getUser('usuario');
            razon = interaction.options.getString('razon') || 'No especificada';
            author = interaction.user;
            guild = interaction.guild;
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.users.first();
            if (!usuario) {
                return message.reply('❌ Debes mencionar a un usuario para banear.');
            }
            razon = prefixArgs.slice(1).join(' ') || 'No especificada';
            author = message.author;
            guild = message.guild;
        }

        // Self and Bot Checks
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

        try {
            await guild.members.ban(usuario, { reason: razon });

            // Log to database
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
                    .setColor(0xFF0000);
                await interactionOrMessage.reply({ embeds: [embed] });
            } else {
                interactionOrMessage.reply(`✅ ${usuario.tag} ha sido baneado. Razón: ${razon}`);
            }

            // MOD LOG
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

    // Prefix command metadata
    name: 'ban',
    category: '🛡️ Moderación'
};
