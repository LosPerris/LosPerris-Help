import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { bindTTS } from '../../utils/voice/ttsSystem';
import config from '../../config/config';
import db from '../../config/database';

export default {
    category: '🗣️ Voz',
    data: new SlashCommandBuilder()
        .setName('voz_entrar')
        .setDescription('🗣️ Conecta al bot al canal de voz oficial para que empiece a leer mensajes.'),

    async execute(interaction: any) {
        await interaction.deferReply();

        const configuredTextChannel = await db.getGuildConfig(interaction.guildId, 'tts_text_channel');
        const configuredVoiceChannel = await db.getGuildConfig(interaction.guildId, 'tts_voice_channel');

        if (!configuredTextChannel || !configuredVoiceChannel) {
            return interaction.editReply('❌ **Falta configurar los canales.** Un Administrador debe usar `/voz set_canal_texto` y `/voz set_canal_voz` primero.');
        }

        const result = await bindTTS(interaction.guild);

        if (result.success) {
            const embed = new EmbedBuilder()
                .setTitle('🎙️ Conectado y Escuchando')
                .setDescription(`${result.message}\n\nEl bot leerá en voz alta todos los mensajes enviados en <#${configuredTextChannel}>.\n\nPara detener esto, usa el comando \`/salir\`.`)
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        } else {
            await interaction.editReply(`❌ **${result.message}**`);
        }
    }
};
