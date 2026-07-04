import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import axios from 'axios';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '🎉 Diversión',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('kiss')
            .addUserOption(option =>
                slashOpt(
                    option.setName('usuario').setRequired(true),
                    'kiss', 'usuario')
            ),
        'kiss'
    ),

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();

        const guildId = interaction.guildId || 'es';
        const targetUser = interaction.options.getUser('usuario', true);

        if (targetUser.id === interaction.user.id) {
            return interaction.editReply({ content: await t(guildId, 'commands.kiss.selfKiss') });
        }

        if (targetUser.id === interaction.client.user!.id) {
            return interaction.editReply({ content: await t(guildId, 'commands.kiss.botKiss') });
        }

        try {
            const response = await axios.get('https://api.otakugifs.xyz/gif?reaction=kiss');
            const gifUrl = response.data.url;

            const randomIndex = Math.floor(Math.random() * 4);
            const mensajeAleatorio = await t(guildId, `commands.kiss.messages.${randomIndex}`, { user: interaction.user.toString(), target: targetUser.toString() });

            const embed = new EmbedBuilder()
                .setColor(Colors.AQUA)
                .setDescription(mensajeAleatorio)
                .setImage(gifUrl)
                .setTimestamp();

            await interaction.editReply({ content: `${targetUser}`, embeds: [embed] });
        } catch (error) {
            console.error('Error al obtener gif de beso:', error);
            await interaction.editReply({ content: await t(guildId, 'common.gifError') });
        }
    }
};
