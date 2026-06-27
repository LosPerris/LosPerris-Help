import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('warn_remove')
        .setDescription('🩹 Quita una advertencia a un usuario')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario al que se le quitarán advertencias')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('Cantidad de advertencias a quitar (por defecto 1)')
                .setRequired(false)
                .setMinValue(1))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Verificación de Permisos
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Permiso denegado')
                .setDescription('No tienes permisos para usar este comando.')
                .setColor(0xFF0000);

            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        let usuario;
        let cantidad;
        let guild;

        // Verificar si es un Comando Slash
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario');
            cantidad = interaction.options.getInteger('cantidad') || 1;
            guild = interaction.guild;
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Debes mencionar a un usuario.').setColor(0xFF0000);
                return message.reply({ embeds: [errorEmbed] });
            }
            cantidad = parseInt(prefixArgs[1]) || 1;
            guild = message.guild;
        }

        try {
            const warnings = await db.getWarnings(usuario.id, guild.id);

            if (warnings.length === 0) {
                if (interactionOrMessage.isChatInputCommand?.()) {
                    const embed = new EmbedBuilder()
                        .setTitle('✅ Sin advertencias')
                        .setDescription(`${usuario} no tiene advertencias registradas en este servidor.`)
                        .setColor(0x00FF00);
                    return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
                } else {
                    const embed = new EmbedBuilder().setDescription(`✅ ${usuario} no tiene advertencias.`).setColor(0x00FF00);
                    return interactionOrMessage.reply({ embeds: [embed] });
                }
            }

            // Eliminar la cantidad especificada de advertencias (las más recientes primero)
            const toRemove = Math.min(cantidad, warnings.length);
            for (let i = 0; i < toRemove; i++) {
                await db.removeWarning(warnings[i].id);
            }

            if (interactionOrMessage.isChatInputCommand?.()) {
                const embed = new EmbedBuilder()
                    .setTitle('🔧 Advertencias eliminadas')
                    .setDescription(`Se han quitado **${toRemove}** advertencia(s) a ${usuario}.`)
                    .setThumbnail(usuario.displayAvatarURL())
                    .setColor(config.COLOR_GENERAL);

                await interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                const embed = new EmbedBuilder()
                    .setTitle('🔧 Advertencias eliminadas')
                    .setDescription(`Se han quitado **${toRemove}** advertencia(s) a ${usuario}.`)
                    .setThumbnail(usuario.displayAvatarURL())
                    .setColor(config.COLOR_GENERAL);
                interactionOrMessage.reply({ embeds: [embed] });
            }

            // Intentar enviar mensaje directo
            try {
                const embedDM = new EmbedBuilder()
                    .setTitle('✅ Te han quitado advertencias')
                    .setDescription(`Un moderador te ha quitado **${toRemove}** advertencia(s) en **${guild.name}**.`)
                    .setThumbnail(guild.iconURL())
                    .setColor(0x00FF00);

                await usuario.send({ embeds: [embedDM] });
            } catch {
                // El usuario tiene los DMs cerrados
            }

        } catch (error: any) {
            console.error('Error removing warnings:', error);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al quitar las advertencias.').setColor(0xFF0000);
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [errorEmbed] });
            }
        }
    },

    // Metadatos del comando de prefijo
    name: 'warn_remove',
    category: '🛡️ Moderación'
};
