import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';
import { Colors } from '../../utils/colors';

export default {
    data: new SlashCommandBuilder()
        .setName('warn_check')
        .setDescription('📋 Revisa el historial de advertencias de un usuario')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario para revisar las advertencias')
                .setRequired(false)),

    async execute(interactionOrMessage: any, ...args: any[]) {
        let usuario;
        let guild;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getMember('usuario') || interactionOrMessage.member;
            guild = interactionOrMessage.guild;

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

                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } catch (error: any) {
                console.error(error);
                const errorEmbed = new EmbedBuilder().setDescription('❌ Error al obtener advertencias.').setColor(Colors.ERROR);
                return interactionOrMessage.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
            }
        } else {
            const message = interactionOrMessage;
            usuario = message.mentions.members.first() || message.member;
            guild = message.guild;

            try {
                const warnings = await db.getWarnings(usuario.id, guild.id);
                const count = warnings.length;

                if (count === 0) {
                    const embed = new EmbedBuilder().setDescription(`✅ ${usuario} no tiene advertencias.`).setColor(Colors.SUCCESS);
                    return message.reply({ embeds: [embed] });
                }

                let lista = `📋 **Advertencias de ${usuario.user.tag}**: ${count}\n\n`;
                warnings.forEach((warn, index) => {
                    const fecha = new Date(warn.timestamp).toISOString().split('T')[0];
                    const motivo = warn.reason || 'Sin motivo';
                    lista += `**${index + 1}.** ${motivo} — *${fecha}*\n`;
                });

                const finalEmbed = new EmbedBuilder().setDescription(lista).setColor(config.COLOR_GENERAL);
                message.reply({ embeds: [finalEmbed] });
            } catch (error: any) {
                console.error(error);
                const errorEmbed = new EmbedBuilder().setDescription('❌ Error al obtener advertencias.').setColor(Colors.ERROR);
                message.reply({ embeds: [errorEmbed] });
            }
        }
    },

    name: 'warn_check',
    category: '🛡️ Moderación'
};
