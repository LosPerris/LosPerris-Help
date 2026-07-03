import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import axios from 'axios';
import crypto from 'crypto';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('analizar_archivo')
            .addAttachmentOption(option =>
                slashOpt(
                    option.setName('archivo').setRequired(true),
                    'analizar_archivo', 'archivo')),
        'analizar_archivo'
    ),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        const archivo = interaction.options.getAttachment('archivo');

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        if (!config.VIRUSTOTAL_KEY) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.analyze_file.errNoApiKey')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        if (archivo.size > 32 * 1024 * 1024) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.analyze_file.errTooLarge')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        try {
            const fileRes = await axios.get(archivo.url, { responseType: 'arraybuffer' });
            const hash = crypto.createHash('sha256').update(Buffer.from(fileRes.data)).digest('hex');

            let vtData;
            try {
                const response = await axios.get(`https://www.virustotal.com/api/v3/files/${hash}`, {
                    headers: { 'x-apikey': config.VIRUSTOTAL_KEY }
                });
                vtData = response.data.data.attributes;
            } catch (error: any) {
                if (error.response?.status === 404) {
                    const warnEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.analyze_file.notInDb')).setColor(Colors.WARNING);
                    return interaction.editReply({ embeds: [warnEmbed], content: null });
                }
                throw error;
            }

            const stats = vtData.last_analysis_stats;
            const total = stats.harmless + stats.malicious + stats.suspicious + stats.undetected + stats.timeout;
            const maliciousCount = stats.malicious + stats.suspicious;
            const unknown = await t(guildId, 'common.unknown');

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.analyze_file.title'))
                .setURL(`https://www.virustotal.com/gui/file/${hash}`)
                .setDescription(await t(guildId, 'commands.analyze_file.fileLabel', { name: archivo.name }))
                .setColor(maliciousCount > 0 ? Colors.ERROR : Colors.SUCCESS)
                .addFields(
                    { name: await t(guildId, 'commands.analyze_file.detections'), value: await t(guildId, 'commands.analyze_file.detectionsValue', { count: maliciousCount, total }), inline: true },
                    { name: await t(guildId, 'commands.analyze_file.status'), value: maliciousCount > 0 ? await t(guildId, 'commands.analyze_file.statusDanger') : await t(guildId, 'commands.analyze_file.statusSafe'), inline: true },
                    {
                        name: await t(guildId, 'commands.analyze_file.details'), value: [
                            await t(guildId, 'commands.analyze_file.detailClean', { count: stats.harmless }),
                            await t(guildId, 'commands.analyze_file.detailMalicious', { count: stats.malicious }),
                            await t(guildId, 'commands.analyze_file.detailSuspicious', { count: stats.suspicious }),
                            await t(guildId, 'commands.analyze_file.detailType', { type: vtData.type_description || unknown })
                        ].join('\n'), inline: false
                    }
                )
                .setFooter({ text: await t(guildId, 'commands.analyze_file.footer', { hash: hash.substring(0, 16) }) })
                .setTimestamp();

            return interaction.editReply({ embeds: [embed] });

        } catch (error: any) {
            console.error('VirusTotal File Error:', error.response?.data || error.message);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.analyze_file.errGeneric')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    category: '🔐 Seguridad',
    name: 'analizar_archivo',
    description: '🔍 Analiza un archivo adjunto con VirusTotal'
};
