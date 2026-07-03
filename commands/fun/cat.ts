import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import axios from 'axios';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder().setName('gato'),
        'gato'
    ),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || 'es';

        try {
            const response = await axios.get('https://api.thecatapi.com/v1/images/search');
            const imagenUrl = response.data[0].url;

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.cat.title'))
                .setImage(imagenUrl)
                .setColor(Colors.GENERAL)
                .setFooter({
                    text: `Solicitado por ${interactionOrMessage.user?.tag || interactionOrMessage.author?.tag}`,
                    iconURL: interactionOrMessage.user?.displayAvatarURL() || interactionOrMessage.author?.displayAvatarURL()
                });

            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed] });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }

        } catch (error: any) {
            console.error('Error fetching cat image:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.cat.error'))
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
