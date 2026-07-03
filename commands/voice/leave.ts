import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { unbindTTS, isBound } from '../../utils/voice/ttsSystem';
import config from '../../config/config';
import { t } from '../../utils/i18n';
import { slashDesc } from '../../utils/slashI18n';

export default {
    category: '🗣️ TTS',
    data: slashDesc(
        new SlashCommandBuilder().setName('tts_leave'),
        'tts_leave'
    ),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';

        if (!isBound(guildId)) {
            return interaction.reply({ content: await t(guildId, 'commands.voice_leave.errNotActive'), ephemeral: true });
        }

        unbindTTS(guildId);

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.voice_leave.successTitle'))
            .setDescription(await t(guildId, 'commands.voice_leave.successDesc'))
            .setColor(config.COLOR_GENERAL);
        
        await interaction.reply({ embeds: [embed] });
    }
};
