import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import axios from 'axios';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('gato')
        .setDescription('😺 Muestra una imagen aleatoria de un gato'),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        let user;

        try {
            const response = await axios.get('https://api.thecatapi.com/v1/images/search');
            const imagenUrl = response.data[0].url;

            // Verificar si es un Comando Slash
            if (interactionOrMessage.isChatInputCommand?.()) {
                const interaction = interactionOrMessage;
                user = interaction.user;

                const embed = new EmbedBuilder()
                    .setTitle('🐱 Miau')
                    .setImage(imagenUrl)
                    .setColor(config.COLOR_GENERAL)
                    .setFooter({
                        text: `Solicitado por ${user.tag}`,
                        iconURL: user.displayAvatarURL()
                    });

                return interaction.reply({ embeds: [embed] });
            }

            // Comando de Prefijo
            else {
                const message = interactionOrMessage;
                user = message.author;

                const embed = new EmbedBuilder()
                    .setTitle('🐱 Miau')
                    .setImage(imagenUrl)
                    .setColor(config.COLOR_GENERAL)
                    .setFooter({
                        text: `Solicitado por ${user.tag}`,
                        iconURL: user.displayAvatarURL()
                    });

                return message.reply({ embeds: [embed] });
            }

        } catch (error: any) {
            console.error('Error fetching cat image:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription('❌ No se pudo obtener un gato en este momento 🐾')
                .setColor(0xFF0000);
            
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({
                    embeds: [errorEmbed],
                    flags: MessageFlags.Ephemeral
                });
            } else {
                return interactionOrMessage.reply({ embeds: [errorEmbed] });
            }
        }
    },

    // Metadatos del comando de prefijo
    name: 'gato',
    category: '🎉 Diversión'
};
