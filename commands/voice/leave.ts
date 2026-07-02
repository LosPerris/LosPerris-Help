import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { unbindTTS, isBound } from '../../utils/voice/ttsSystem';
import config from '../../config/config';
import { t } from '../../utils/i18n';

export default {
    category: '🗣️ Voz',
    data: new SlashCommandBuilder()
        .setName('voz_salir')
        .setDescription('📤 Desconéctame de voz y detén la lectura'),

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
