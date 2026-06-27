import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('warn_add')
        .setDescription('❌ Advierte a un usuario. A las 3 advertencias será baneado automáticamente.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a advertir')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo de la advertencia')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Verificación de Permisos
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            const errorEmbed = new EmbedBuilder().setDescription('❌ No tienes permisos para usar este comando.').setColor(0xFF0000);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [errorEmbed] });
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
            motivo = interaction.options.getString('motivo') || 'Sin motivo';
            author = interaction.user;
            guild = interaction.guild;
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Debes mencionar a un usuario para advertir.').setColor(0xFF0000);
                return message.reply({ embeds: [errorEmbed] });
            }
            motivo = prefixArgs.slice(1).join(' ') || 'Sin motivo';
            author = message.author;
            guild = message.guild;
        }

        // Hierarchy Check
        if (usuario.id === author.id) {
            const embed = new EmbedBuilder().setDescription('❌ No puedes advertirte a ti mismo.').setColor(0xFF0000);
            return interactionOrMessage.isChatInputCommand?.() ? interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral }) : interactionOrMessage.reply({ embeds: [embed] });
        }

        if (usuario.roles.highest.position >= interactionOrMessage.member.roles.highest.position && author.id !== guild.ownerId) {
            const embed = new EmbedBuilder().setDescription('❌ No puedes advertir a alguien con un rol igual o superior al tuyo.').setColor(0xFF0000);
            return interactionOrMessage.isChatInputCommand?.() ? interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral }) : interactionOrMessage.reply({ embeds: [embed] });
        }

        try {
            // Guardar advertencia en la base de datos
            await db.addWarning(usuario.id, guild.id, author.id, motivo);

            // Obtener total de advertencias
            const warnings = await db.getWarnings(usuario.id, guild.id);
            const count = warnings.length;

            if (interactionOrMessage.isChatInputCommand?.()) {
                // Embed público
                const embedPublico = new EmbedBuilder()
                    .setTitle('⚠️ Advertencia emitida')
                    .setDescription(`${usuario} ha sido advertido.\nMotivo: \`${motivo}\`\nTotal de warns: \`${count}\``)
                    .setThumbnail(usuario.displayAvatarURL())
                    .setFooter({ text: `Moderador: ${author.tag}`, iconURL: author.displayAvatarURL() })
                    .setColor(0xFFA500);

                await interactionOrMessage.reply({ embeds: [embedPublico], flags: MessageFlags.Ephemeral });
            } else {
                const embedPublico = new EmbedBuilder()
                    .setTitle('⚠️ Advertencia emitida')
                    .setDescription(`${usuario} ha sido advertido.\nMotivo: \`${motivo}\`\nTotal de warns: \`${count}\``)
                    .setThumbnail(usuario.displayAvatarURL())
                    .setFooter({ text: `Moderador: ${author.tag}`, iconURL: author.displayAvatarURL() })
                    .setColor(0xFFA500);
                interactionOrMessage.reply({ embeds: [embedPublico] });
            }

            // Lógica de mensaje directo privado
            const embedPrivado = new EmbedBuilder()
                .setTitle('⚠️ Has sido advertido')
                .setDescription(`Has recibido una advertencia en **${guild.name}**.`)
                .setThumbnail(guild.iconURL())
                .addFields(
                    { name: 'Motivo', value: motivo, inline: false },
                    { name: 'Total de advertencias', value: count.toString(), inline: false }
                )
                .setFooter({ text: 'Evita seguir incumpliendo las normas.' })
                .setColor(0xFFA500);

            try {
                await usuario.send({ embeds: [embedPrivado] });
            } catch {
                // El usuario tiene los DMs cerrados
            }

            // Auto-baneo al llegar a 3 advertencias
            if (count >= 3) {
                const embedBan = new EmbedBuilder()
                    .setTitle('🚫 Has sido baneado')
                    .setDescription(`Fuiste baneado de **${guild.name}** por acumular 3 advertencias.`)
                    .setThumbnail(guild.iconURL())
                    .setColor(0xFF0000);

                try {
                    await usuario.send({ embeds: [embedBan] });
                } catch { }

                await guild.members.ban(usuario, { reason: '3 advertencias acumuladas' });

                if (interactionOrMessage.isChatInputCommand?.()) {
                    const embed = new EmbedBuilder().setDescription(`🚫 ${usuario} ha sido baneado por 3 warns.`).setColor(0xFF0000);
                    await interactionOrMessage.followUp({ embeds: [embed] });
                } else {
                    const embed = new EmbedBuilder().setDescription(`🚫 ${usuario} ha sido baneado por 3 warns.`).setColor(0xFF0000);
                    interactionOrMessage.channel.send({ embeds: [embed] });
                }
            }

            // REGISTRO DE MODERACIÓN
            const client = interactionOrMessage.client;
            const logEmbed = new EmbedBuilder()
                .setTitle('⚠️ Advertencia (Warn)')
                .setColor(0xFFA500)
                .addFields(
                    { name: 'Usuario', value: `${usuario.user?.tag || usuario.tag} (<@${usuario.id}>)`, inline: true },
                    { name: 'Moderador', value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: 'Advertencias Totales', value: count.toString(), inline: true },
                    { name: 'Motivo', value: motivo, inline: false }
                )
                .setTimestamp();
            await sendModLog(client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error warning user:', error);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error interno al intentar advertir al usuario.').setColor(0xFF0000);
            
            // Comprobar si ya se respondió para evitar crasheos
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

    // Metadatos del comando de prefijo
    name: 'warn_add',
    description: '⚠️ Advierte a un usuario. A las 3 advertencias será baneado.',
    category: '🛡️ Moderación'
};
