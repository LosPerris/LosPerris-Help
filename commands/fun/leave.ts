import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { unbindTTS, isBound } from '../../utils/voice/ttsSystem';
import config from '../../config/config';

export default {
    category: '🗣️ Voz',
    data: new SlashCommandBuilder()
        .setName('voz_salir')
        .setDescription('👋 Desconecta al bot del canal de voz y detiene la lectura automática.'),

    async execute(interaction: any) {
        const guildId = interaction.guildId;

        if (!isBound(guildId)) {
            return interaction.reply({ content: '❌ El bot no está leyendo mensajes activamente en este servidor.', ephemeral: true });
        }

        unbindTTS(guildId);

        const embed = new EmbedBuilder()
            .setTitle('👋 Desconectado')
            .setDescription('La lectura automática de mensajes ha sido detenida y el bot ha salido del canal de voz.')
            .setColor(config.COLOR_GENERAL);
        
        await interaction.reply({ embeds: [embed] });
    }
};
