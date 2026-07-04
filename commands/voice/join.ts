import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { bindTTS } from '../../utils/voice/ttsSystem';
import config from '../../config/config';
import db from '../../config/database';
import { t } from '../../utils/i18n';
import { slashDesc } from '../../utils/slashI18n';
import { Colors } from '../../utils/colors';

export default {
    category: '🗣️ TTS',
    _data: null,

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';
        await interaction.deferReply();

        const configuredTextChannel = await db.getGuildConfig(guildId, 'tts_text_channel');
        const configuredVoiceChannel = await db.getGuildConfig(guildId, 'tts_voice_channel');

        if (!configuredTextChannel || !configuredVoiceChannel) {
            const embed = new EmbedBuilder()
                .setDescription(await t(guildId, 'tts.missingConfig'))
                .setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [embed] });
        }

        const result = await bindTTS(interaction.guild);

        if (result.success) {
            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.voice_join.successTitle'))
                .setDescription(await t(guildId, 'commands.voice_join.successDesc', { message: result.message, textChannel: configuredTextChannel }))
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        } else {
            const errEmbed = new EmbedBuilder()
                .setDescription(`❌ **${result.message}**`)
                .setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errEmbed] });
        }
    }
};
