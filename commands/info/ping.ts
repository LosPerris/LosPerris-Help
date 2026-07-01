import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import { Colors } from '../../utils/colors';

export default {
    category: '❓ Información',
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('🏓 Comprueba mi latencia y conexión con Discord'),

    async execute(interaction: ChatInputCommandInteraction) {
        const sent = await interaction.reply({ content: 'Calculando ping...', fetchReply: true });

        const apiLatency = sent.createdTimestamp - interaction.createdTimestamp;
        const wsLatency = interaction.client.ws.ping;

        const embed = new EmbedBuilder()
            .setTitle('🏓 Pong!')
            .setColor(Colors.INFO)
            .addFields(
                { name: '📡 Latencia de la API', value: `\`${apiLatency}ms\``, inline: true },
                { name: '🔌 Latencia del WebSocket', value: `\`${wsLatency}ms\``, inline: true }
            )
            .setFooter({ text: `Solicitado por ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        await interaction.editReply({ content: null, embeds: [embed] });
    }
};
