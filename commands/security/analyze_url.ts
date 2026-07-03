import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import config from '../../config/config';
import axios from 'axios';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('analizar_url')
            .addStringOption(option =>
                slashOpt(
                    option.setName('url').setRequired(true),
                    'analizar_url', 'url')),
        'analizar_url'
    ),
    cooldown: 10,

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        const url = interaction.options.getString('url');

        try {
            new URL(url);
        } catch (error: any) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.analyze_url.errInvalidUrl')).setColor(Colors.ERROR);
            return interaction.reply({
                embeds: [errorEmbed],
                flags: MessageFlags.Ephemeral
            });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        if (!config.VIRUSTOTAL_KEY) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.analyze_url.errNoApiKey')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        try {
            const urlId = Buffer.from(url).toString('base64').replace(/=/g, '');

            let vtData;
            try {
                const response = await axios.get(`https://www.virustotal.com/api/v3/urls/${urlId}`, {
                    headers: { 'x-apikey': config.VIRUSTOTAL_KEY }
                });
                vtData = response.data.data.attributes;
            } catch (error: any) {
                if (error.response?.status === 404) {
                    await axios.post('https://www.virustotal.com/api/v3/urls', `url=${encodeURIComponent(url)}`, {
                        headers: {
                            'x-apikey': config.VIRUSTOTAL_KEY,
                            'Content-Type': 'application/x-www-form-urlencoded'
                        }
                    });
                    const infoEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.analyze_url.pending')).setColor(Colors.INFO);
                    return interaction.editReply({ embeds: [infoEmbed], content: null });
                }
                throw error;
            }

            const stats = vtData.last_analysis_stats;
            const total = stats.harmless + stats.malicious + stats.suspicious + stats.undetected + stats.timeout;
            const maliciousCount = stats.malicious + stats.suspicious;

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.analyze_url.title'))
                .setURL(`https://www.virustotal.com/gui/url/${urlId}`)
                .setDescription(await t(guildId, 'commands.analyze_url.urlLabel', { url }))
                .setColor(maliciousCount > 0 ? Colors.ERROR : Colors.SUCCESS)
                .addFields(
                    { name: await t(guildId, 'commands.analyze_url.detections'), value: await t(guildId, 'commands.analyze_url.detectionsValue', { count: maliciousCount, total }), inline: true },
                    { name: await t(guildId, 'commands.analyze_url.status'), value: maliciousCount > 0 ? await t(guildId, 'commands.analyze_url.statusDanger') : await t(guildId, 'commands.analyze_url.statusSafe'), inline: true },
                    {
                        name: await t(guildId, 'commands.analyze_url.details'), value: [
                            await t(guildId, 'commands.analyze_url.detailClean', { count: stats.harmless }),
                            await t(guildId, 'commands.analyze_url.detailMalicious', { count: stats.malicious }),
                            await t(guildId, 'commands.analyze_url.detailSuspicious', { count: stats.suspicious }),
                            await t(guildId, 'commands.analyze_url.detailUndetected', { count: stats.undetected })
                        ].join('\n'), inline: false
                    }
                )
                .setFooter({ text: await t(guildId, 'commands.analyze_url.footer') })
                .setTimestamp();

            return interaction.editReply({ embeds: [embed] });

        } catch (error: any) {
            console.error('VirusTotal URL Error:', error.response?.data || error.message);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.analyze_url.errGeneric')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    category: '🔐 Seguridad',
    name: 'analizar_url',
    description: '🔍 Analiza una URL para verificar su seguridad con VirusTotal'
};
