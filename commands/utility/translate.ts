import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, MessageFlags } from 'discord.js';
import axios from 'axios';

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
        await interaction.deferReply();

        const texto = interaction.options.getString('texto', true);
        const idioma = interaction.options.getString('idioma', true).toLowerCase();

        try {
            // Usar la API gratuita y sin key de Google Translate
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${idioma}&dt=t&q=${encodeURIComponent(texto)}`;
            
            const response = await axios.get(url);
            
            // Google Translate devuelve un array complicado, la traducción está en la primera posición
            const traduccion = response.data[0].map((item: any) => item[0]).join('');
            const idiomaOriginal = response.data[2]; // Autodetect language

            const embed = new EmbedBuilder()
                .setColor('#4285F4')
                .setTitle('🌍 Traductor')
                .addFields(
                    { name: `De (Auto: ${idiomaOriginal})`, value: texto },
                    { name: `A (${idioma})`, value: traduccion }
                )
                .setFooter({ text: 'Powered by Google Translate' })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error en el comando de traductor:', error);
            await interaction.editReply({ content: '❌ Ocurrió un error al intentar traducir el texto. Asegúrate de poner un código de idioma válido (ej: `en`, `es`, `fr`).' });
        }
    }
};
