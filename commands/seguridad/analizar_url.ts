import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import config from '../../config/config';
import axios from 'axios';

export default {
    data: new SlashCommandBuilder()
        .setName('analizar_url')
        .setDescription('🛡️ Analiza una URL en busca de virus usando VirusTotal')
        .addStringOption(option =>
            option.setName('url')
                .setDescription('La URL a analizar (ej. https://losperris.dev)')
                .setRequired(true)),
    cooldown: 10,

    async execute(interaction: any, client: any) {
        const url = interaction.options.getString('url');

        // Basic URL validation
        try {
            new URL(url);
        } catch (error: any) {
            const errorEmbed = new EmbedBuilder().setDescription('❌ La URL proporcionada no es válida. Asegúrate de incluir http:// o https://').setColor(0xFF0000);
            return interaction.reply({
                embeds: [errorEmbed],
                flags: MessageFlags.Ephemeral
            });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        if (!config.VIRUSTOTAL_KEY) {
            const errorEmbed = new EmbedBuilder().setDescription('❌ La API Key de VirusTotal no está configurada.').setColor(0xFF0000);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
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
                    const infoEmbed = new EmbedBuilder().setDescription('⏳ Esta URL es nueva para VirusTotal y ha sido enviada a analizar. Por favor, intenta de nuevo en un minuto.').setColor(0x3498db);
                    return interaction.editReply({ embeds: [infoEmbed], content: null });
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
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al conectar con la API de VirusTotal.').setColor(0xFF0000);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    category: '🔐 Seguridad',
    name: 'analizar_url',
    description: '🔍 Analiza una URL para verificar su seguridad con VirusTotal'
};
