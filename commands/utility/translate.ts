import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import axios from 'axios';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '🛠️ Utilidad',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('translate')
            .addStringOption(option =>
                slashOpt(
                    option.setName('texto').setRequired(true),
                    'translate', 'texto')
            )
            .addStringOption(option =>
                slashOpt(
                    option.setName('idioma').setRequired(true),
                    'translate', 'idioma')
            ),
        'translate'
    ),

    async execute(interaction: ChatInputCommandInteraction) {
        const guildId = interaction.guildId || 'es';
        await interaction.deferReply();

        const texto = interaction.options.getString('texto', true);
        const idioma = interaction.options.getString('idioma', true).toLowerCase();

        try {
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${idioma}&dt=t&q=${encodeURIComponent(texto)}`;
            
            const response = await axios.get(url);
            
            const traduccion = response.data[0].map((item: any) => item[0]).join('');
            const idiomaOriginal = response.data[2];

            const embed = new EmbedBuilder()
                .setColor(Colors.INFO)
                .setTitle(await t(guildId, 'commands.translate.title'))
                .addFields(
                    { name: await t(guildId, 'commands.translate.fromLabel', { lang: idiomaOriginal }), value: texto },
                    { name: await t(guildId, 'commands.translate.toLabel', { lang: idioma }), value: traduccion }
                )
                .setFooter({ text: await t(guildId, 'commands.translate.footer') })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error en el comando de traductor:', error);
            await interaction.editReply({ content: await t(guildId, 'commands.translate.errGeneric') });
        }
    }
};
