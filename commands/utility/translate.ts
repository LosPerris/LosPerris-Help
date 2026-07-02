import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, MessageFlags } from 'discord.js';
import axios from 'axios';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    category: '🛠️ Utilidad',
    data: new SlashCommandBuilder()
        .setName('traducir')
        .setDescription('🌍 Traduce un texto de un idioma a otro')
        .addStringOption(option => 
            option.setName('texto')
                .setDescription('El texto que quieres traducir')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('idioma')
                .setDescription('El idioma al que quieres traducir (ej: en, es, fr, de, it, pt, ja, ko)')
                .setRequired(true)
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
