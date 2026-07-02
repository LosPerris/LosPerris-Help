import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { bindTTS } from '../../utils/voice/ttsSystem';
import config from '../../config/config';
import db from '../../config/database';
import { t } from '../../utils/i18n';

export default {
    category: '🗣️ Voz',
    data: new SlashCommandBuilder()
        .setName('voz_entrar')
        .setDescription('📥 Conéctame a voz para leer el chat (TTS)'),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';
        await interaction.deferReply();

        const configuredTextChannel = await db.getGuildConfig(guildId, 'tts_text_channel');
        const configuredVoiceChannel = await db.getGuildConfig(guildId, 'tts_voice_channel');

        if (!configuredTextChannel || !configuredVoiceChannel) {
            return interaction.editReply(await t(guildId, 'commands.voice_join.errMissingConfig'));
        }

        const result = await bindTTS(interaction.guild);

        if (result.success) {
            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.voice_join.successTitle'))
                .setDescription(await t(guildId, 'commands.voice_join.successDesc', { message: result.message, textChannel: configuredTextChannel }))
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        } else {
            await interaction.editReply(`❌ **${result.message}**`);
        }
    }
};
