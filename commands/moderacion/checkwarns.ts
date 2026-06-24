import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('checkwarns')
        .setDescription('📖 Muestra la cantidad de advertencias de un usuario')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario para revisar las advertencias')
                .setRequired(false)),

    // Unified execution
    async execute(interactionOrMessage: any, ...args: any[]) {
        let usuario;
        let guild;

        // Check if it's a Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario') || interaction.member;
            guild = interaction.guild;

            // Slash Response Logic
            try {
                const warnings = await db.getWarnings(usuario.id, guild.id);
                const count = warnings.length;

                const embed = new EmbedBuilder()
                    .setTitle(`📋 Advertencias de ${usuario.user.tag}`)
                    .setThumbnail(usuario.displayAvatarURL())
                    .setColor(config.COLOR_GENERAL);

                embed.addFields({ name: 'Total', value: `**${count}** advertencia(s)`, inline: false });

                if (count === 0) {
                    embed.setDescription('✅ Este usuario no tiene advertencias.');
                } else {
                    let lista = '';
                    warnings.forEach((warn, index) => {
                        const fecha = new Date(warn.timestamp).toISOString().split('T')[0];
                        const motivo = warn.reason || 'Sin motivo';
                        lista += `**${index + 1}.** ${motivo} — *${fecha}*\n`;
                    });

                    if (lista.length > 1024) {
                        lista = lista.substring(0, 1021) + '...';
                    }

                    embed.addFields({ name: 'Historial', value: lista, inline: false });
                }

                return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } catch (error: any) {
                console.error(error);
                return interaction.reply({ content: '❌ Error al obtener advertencias.', flags: MessageFlags.Ephemeral });
            }
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            usuario = message.mentions.members.first() || message.member;
            guild = message.guild;

            // Prefix Response Logic
            try {
                const warnings = await db.getWarnings(usuario.id, guild.id);
                const count = warnings.length;

                if (count === 0) {
                    return message.reply(`✅ ${usuario} no tiene advertencias.`);
                }

                let lista = `📋 **Advertencias de ${usuario.user.tag}**: ${count}\n\n`;
                warnings.forEach((warn, index) => {
                    const fecha = new Date(warn.timestamp).toISOString().split('T')[0];
                    const motivo = warn.reason || 'Sin motivo';
                    lista += `**${index + 1}.** ${motivo} — *${fecha}*\n`;
                });

                message.reply(lista);
            } catch (error: any) {
                console.error(error);
                message.reply('❌ Error al obtener advertencias.');
            }
        }
    },

    // Prefix command metadata
    name: 'checkwarns',
    category: '🛡️ Moderación'
};
