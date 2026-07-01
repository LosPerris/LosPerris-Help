import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import axios from 'axios';
import config from '../../config/config';
import { Colors } from '../../utils/colors';

export default {
    data: new SlashCommandBuilder()
        .setName('gato')
        .setDescription('😺 Muestra una foto aleatoria de un gato'),

    async execute(interactionOrMessage: any, ...args: any[]) {
        let user;

        try {
            const response = await axios.get('https://api.thecatapi.com/v1/images/search');
            const imagenUrl = response.data[0].url;

            if (interactionOrMessage.isChatInputCommand?.()) {
                const embed = new EmbedBuilder()
                    .setTitle('🐱 Miau')
                    .setImage(imagenUrl)
                    .setColor(config.COLOR_GENERAL)
                    .setFooter({
                        text: `Solicitado por ${interactionOrMessage.user.tag}`,
                        iconURL: interactionOrMessage.user.displayAvatarURL()
                    });

                return interactionOrMessage.reply({ embeds: [embed] });
            } else {
                const embed = new EmbedBuilder()
                    .setTitle('🐱 Miau')
                    .setImage(imagenUrl)
                    .setColor(config.COLOR_GENERAL)
                    .setFooter({
                        text: `Solicitado por ${interactionOrMessage.author.tag}`,
                        iconURL: interactionOrMessage.author.displayAvatarURL()
                    });

                return interactionOrMessage.reply({ embeds: [embed] });
            }

        } catch (error: any) {
            console.error('Error fetching cat image:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription('❌ No se pudo obtener un gato en este momento 🐾')
                .setColor(Colors.ERROR);
            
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

    name: 'gato',
    category: '🎉 Diversión'
};
