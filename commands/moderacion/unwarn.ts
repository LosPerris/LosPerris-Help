import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('unwarn')
        .setDescription('✅ Quita advertencias a un usuario')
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

    // Unified execution
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Permissions Check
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

        // Check if it's a Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario');
            cantidad = interaction.options.getInteger('cantidad') || 1;
            guild = interaction.guild;
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply('❌ Debes mencionar a un usuario.');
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
                    return interactionOrMessage.reply(`✅ ${usuario} no tiene advertencias.`);
                }
            }

            // Remove the specified number of warnings (most recent first)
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
                interactionOrMessage.reply(`🔧 Se quitaron ${toRemove} advertencia(s) a ${usuario}.`);
            }

            // Try to send DM
            try {
                const embedDM = new EmbedBuilder()
                    .setTitle('✅ Te han quitado advertencias')
                    .setDescription(`Un moderador te ha quitado **${toRemove}** advertencia(s) en **${guild.name}**.`)
                    .setThumbnail(guild.iconURL())
                    .setColor(0x00FF00);

                await usuario.send({ embeds: [embedDM] });
            } catch {
                // User has DMs disabled
            }

        } catch (error: any) {
            console.error('Error removing warnings:', error);
            const errorMsg = '❌ Hubo un error al quitar las advertencias.';
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ content: errorMsg, flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply(errorMsg);
            }
        }
    },

    // Prefix command metadata
    name: 'unwarn',
    category: '🛡️ Moderación'
};
