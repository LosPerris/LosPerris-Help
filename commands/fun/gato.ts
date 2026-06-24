import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import axios from 'axios';
import config from '../../config/config';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('gato')
        .setDescription('😺 Muestra una imagen aleatoria de un gato'),

    // Unified execution
    async execute(interactionOrMessage: any, ...args: any[]) {
        let user;

        try {
            const response = await axios.get('https://api.thecatapi.com/v1/images/search');
            const imagenUrl = response.data[0].url;

            // Check if it's a Slash Command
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

            // Prefix Command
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
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({
                    content: 'No se pudo obtener un gato en este momento 🐾',
                    flags: MessageFlags.Ephemeral
                });
            } else {
                return interactionOrMessage.reply('No se pudo obtener un gato en este momento 🐾');
            }
        }
    },

    // Prefix command metadata
    name: 'gato',
    category: '🎉 Diversión'
};
