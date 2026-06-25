import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';

export default {
    category: '❓ Información',
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Muestra la latencia y tiempo de respuesta del bot'),

    async execute(interaction: ChatInputCommandInteraction) {
        // Enviar respuesta inicial para calcular la latencia de la API
        const sent = await interaction.reply({ content: 'Calculando ping...', fetchReply: true });

        const apiLatency = sent.createdTimestamp - interaction.createdTimestamp;
        const wsLatency = interaction.client.ws.ping;

        const embed = new EmbedBuilder()
            .setTitle('🏓 Pong!')
            .setColor('#3498DB')
            .addFields(
                { name: '📡 Latencia de la API', value: `\`${apiLatency}ms\``, inline: true },
                { name: '🔌 Latencia del WebSocket', value: `\`${wsLatency}ms\``, inline: true }
            )
            .setFooter({ text: `Solicitado por ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        await interaction.editReply({ content: null, embeds: [embed] });
    }
};
