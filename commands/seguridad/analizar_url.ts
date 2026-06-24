import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import axios from 'axios';

export default {
    data: new SlashCommandBuilder()
        .setName('analizar_url')
        .setDescription('🔍 Analiza una URL para verificar su seguridad con VirusTotal')
        .addStringOption(option =>
            option.setName('url')
                .setDescription('URL a analizar')
                .setRequired(true)),

    async execute(interaction: any, client: any) {
        const url = interaction.options.getString('url');

        // Basic URL validation
        try {
            new URL(url);
        } catch (error: any) {
            return interaction.reply({
                content: '❌ La URL proporcionada no es válida. Asegúrate de incluir http:// o https://',
                flags: MessageFlags.Ephemeral
            });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        if (!config.VIRUSTOTAL_KEY) {
            return interaction.editReply('❌ La API Key de VirusTotal no está configurada.');
        }

        try {
            // VirusTotal URL ID is base64 without padding
            const urlId = Buffer.from(url).toString('base64').replace(/=/g, '');

            let vtData;
            try {
                const response = await axios.get(`https://www.virustotal.com/api/v3/urls/${urlId}`, {
                    headers: { 'x-apikey': config.VIRUSTOTAL_KEY }
                });
                vtData = response.data.data.attributes;
            } catch (error: any) {
                if (error.response?.status === 404) {
                    // If not found, request a scan
                    await axios.post('https://www.virustotal.com/api/v3/urls', `url=${encodeURIComponent(url)}`, {
                        headers: {
                            'x-apikey': config.VIRUSTOTAL_KEY,
                            'Content-Type': 'application/x-www-form-urlencoded'
                        }
                    });
                    return interaction.editReply('⏳ Esta URL es nueva para VirusTotal y ha sido enviada a analizar. Por favor, intenta de nuevo en un minuto.');
                }
                throw error;
            }

            const stats = vtData.last_analysis_stats;
            const total = stats.harmless + stats.malicious + stats.suspicious + stats.undetected + stats.timeout;
            const maliciousCount = stats.malicious + stats.suspicious;

            const embed = new EmbedBuilder()
                .setTitle('🔍 Análisis de VirusTotal')
                .setURL(`https://www.virustotal.com/gui/url/${urlId}`)
                .setDescription(`**URL:** ${url}`)
                .setColor(maliciousCount > 0 ? 0xFF0000 : 0x00FF00)
                .addFields(
                    { name: '🚩 Detecciones', value: `**${maliciousCount}** / ${total} motores marcaron esto como peligroso`, inline: true },
                    { name: '🛡️ Estado', value: maliciousCount > 0 ? '❌ Peligroso' : '✅ Seguro', inline: true },
                    {
                        name: '📊 Detalles', value: [
                            `✅ Limpios: ${stats.harmless}`,
                            `🚨 Maliciosos: ${stats.malicious}`,
                            `⚠️ Sospechosos: ${stats.suspicious}`,
                            `❓ No detectados: ${stats.undetected}`
                        ].join('\n'), inline: false
                    }
                )
                .setFooter({ text: 'Análisis proporcionado por VirusTotal' })
                .setTimestamp();

            return interaction.editReply({ embeds: [embed] });

        } catch (error: any) {
            console.error('VirusTotal URL Error:', error.response?.data || error.message);
            return interaction.editReply('❌ Hubo un error al conectar con la API de VirusTotal.');
        }
    },

    category: '🔐 Seguridad',
    name: 'analizar_url',
    description: '🔍 Analiza una URL para verificar su seguridad con VirusTotal'
};
