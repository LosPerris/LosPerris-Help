import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import axios from 'axios';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '🎉 Diversión',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('abrazo')
            .addUserOption(option =>
                slashOpt(
                    option.setName('usuario').setRequired(true),
                    'abrazo', 'usuario')
            ),
        'abrazo'
    ),

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();

        const guildId = interaction.guildId || 'es';
        const targetUser = interaction.options.getUser('usuario', true);

        if (targetUser.id === interaction.user.id) {
            return interaction.editReply({ content: await t(guildId, 'commands.hug.selfHug') });
        }

        if (targetUser.id === interaction.client.user!.id) {
            return interaction.editReply({ content: await t(guildId, 'commands.hug.botHug') });
        }

        try {
            const response = await axios.get('https://api.otakugifs.xyz/gif?reaction=hug');
            const gifUrl = response.data.url;

            const messages: string[] = (await t(guildId, 'commands.hug.messages', { returnObjects: true })) as unknown as string[];
            
            // To replace {{user}} and {{target}} randomly, we need to generate it.
            // Since we get raw unparsed strings from t() with returnObjects, 
            // actually i18next's returnObjects parses them if variables are passed, wait...
            // Let's pass variables directly into the t call but getting one string is easier if we randomly pick a number.
            // Let's just pick a random number between 0 and 3 and query that key directly.
            const randomIndex = Math.floor(Math.random() * 4);
            const mensajeAleatorio = await t(guildId, `commands.hug.messages.${randomIndex}`, { user: interaction.user.toString(), target: targetUser.toString() });

            const embed = new EmbedBuilder()
                .setColor(Colors.SUCCESS)
                .setDescription(mensajeAleatorio)
                .setImage(gifUrl)
                .setTimestamp();

            await interaction.editReply({ content: `${targetUser}`, embeds: [embed] });
        } catch (error) {
            console.error('Error al obtener gif de abrazo:', error);
            await interaction.editReply({ content: await t(guildId, 'common.gifError') });
        }
    }
};
