import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import axios from 'axios';
import crypto from 'crypto';

export default {
    data: new SlashCommandBuilder()
        .setName('analizar_archivo')
        .setDescription('🔍 Analiza un archivo adjunto con VirusTotal')
        .addAttachmentOption(option =>
            option.setName('archivo')
                .setDescription('Archivo a analizar')
                .setRequired(true)),

    async execute(interaction: any, client: any) {
        const archivo = interaction.options.getAttachment('archivo');

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        if (!config.VIRUSTOTAL_KEY) {
            const errorEmbed = new EmbedBuilder().setDescription('❌ La API Key de VirusTotal no está configurada.').setColor(0xFF0000);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        if (archivo.size > 32 * 1024 * 1024) {
            const errorEmbed = new EmbedBuilder().setDescription('❌ El archivo es demasiado grande (>32MB). VirusTotal solo acepta archivos más pequeños en su API pública.').setColor(0xFF0000);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        try {
            // 1. Download file to calculate hash
            const fileRes = await axios.get(archivo.url, { responseType: 'arraybuffer' });
            const hash = crypto.createHash('sha256').update(Buffer.from(fileRes.data)).digest('hex');

            // 2. Check VT for hash
            let vtData;
            try {
                const response = await axios.get(`https://www.virustotal.com/api/v3/files/${hash}`, {
                    headers: { 'x-apikey': config.VIRUSTOTAL_KEY }
                });
                vtData = response.data.data.attributes;
            } catch (error: any) {
                if (error.response?.status === 404) {
                    // Not found, we could upload it, but for a bot it's better to just inform it's not in DB
                    // Uploading involves another cost/logic. Let's just say it's not in DB.
                    const warnEmbed = new EmbedBuilder().setDescription('🛡️ El archivo no se encuentra en la base de datos de VirusTotal. Esto suele significar que es un archivo nuevo o muy poco común. ¡Ten precaución!').setColor(0xFFA500);
                    return interaction.editReply({ embeds: [warnEmbed], content: null });
                }
                throw error;
            }

            const stats = vtData.last_analysis_stats;
            const total = stats.harmless + stats.malicious + stats.suspicious + stats.undetected + stats.timeout;
            const maliciousCount = stats.malicious + stats.suspicious;

            const embed = new EmbedBuilder()
                .setTitle('🔍 Resultados de VirusTotal')
                .setURL(`https://www.virustotal.com/gui/file/${hash}`)
                .setDescription(`**Archivo:** ${archivo.name}`)
                .setColor(maliciousCount > 0 ? 0xFF0000 : 0x00FF00)
                .addFields(
                    { name: '🚩 Detecciones', value: `**${maliciousCount}** / ${total} motores detectaron peligro`, inline: true },
                    { name: '🛡️ Estado', value: maliciousCount > 0 ? '❌ Peligroso' : '✅ Seguro', inline: true },
                    {
                        name: '📊 Detalles', value: [
                            `✅ Limpios: ${stats.harmless}`,
                            `🚨 Maliciosos: ${stats.malicious}`,
                            `⚠️ Sospechosos: ${stats.suspicious}`,
                            `📦 Tipo: ${vtData.type_description || 'Desconocido'}`
                        ].join('\n'), inline: false
                    }
                )
                .setFooter({ text: 'Hash SHA-256: ' + hash.substring(0, 16) + '...' })
                .setTimestamp();

            return interaction.editReply({ embeds: [embed] });

        } catch (error: any) {
            console.error('VirusTotal File Error:', error.response?.data || error.message);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al procesar el archivo o conectar con VirusTotal.').setColor(0xFF0000);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    category: '🔐 Seguridad',
    name: 'analizar_archivo',
    description: '🔍 Analiza un archivo adjunto con VirusTotal'
};
