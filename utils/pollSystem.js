const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const db = require('../../config/database');
const config = require('../../config/config');

// Helper: Text Progress Bar
function generateProgressBar(votes, totalVotes) {
    const totalBars = 10;
    const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
    const filledBars = Math.round((percentage / 100) * totalBars);
    const emptyBars = totalBars - filledBars;

    const filledChar = '🟦';
    const emptyChar = '⬛';

    return `${filledChar.repeat(filledBars)}${emptyChar.repeat(emptyBars)} **${percentage}%**`;
}

module.exports = {
    // 1. Create Command Logic
    createPollCommand: async (interaction) => {
        const question = interaction.options.getString('pregunta');
        const optionsInput = interaction.options.getString('opciones');
        const rawOptions = optionsInput.split(',').map(s => s.trim()).filter(s => s.length > 0);

        if (rawOptions.length < 2 || rawOptions.length > 5) {
            return interaction.reply({ content: '❌ Por favor, proporciona entre 2 y 5 opciones separadas por comas.', flags: MessageFlags.Ephemeral });
        }

        // Format options for DB and UI
        const pollOptions = rawOptions.map((label, index) => ({
            id: index,
            label: label.substring(0, 80), // Limit length
            votes: 0
        }));

        // Create UI
        const embed = new EmbedBuilder()
            .setTitle('📊 Encuesta: ' + question)
            .setDescription('¡Tu opinión cuenta! Vota abajo.')
            .setColor(config.COLOR_GENERAL || 'Blue')
            .setTimestamp()
            .setFooter({ text: `LosPerris - Encuesta de ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

        // Add Fields for Options
        pollOptions.forEach((opt, idx) => {
            embed.addFields({ name: `${idx + 1}️⃣ ${opt.label}`, value: generateProgressBar(0, 0), inline: false });
        });

        // Create Buttons
        const row = new ActionRowBuilder();
        pollOptions.forEach((opt, idx) => {
            row.addComponents(
                new ButtonBuilder()
                    .setCustomId(`poll_vote_${idx}`)
                    .setLabel(`${idx + 1}️⃣`) // Simple Number Labels to save space
                    .setStyle(ButtonStyle.Secondary)
            );
        });

        const message = await interaction.reply({ embeds: [embed], components: [row], fetchReply: true });

        // Save to DB
        await db.createPoll({
            message_id: message.id,
            channel_id: interaction.channel.id,
            guild_id: interaction.guild.id,
            question: question,
            options: pollOptions,
            voters: [],
            created_at: Date.now()
        });
    },

    // 2. Interaction Handlers
    handleInteraction: async (client, interaction) => {
        const { customId, message } = interaction;
        if (!customId.startsWith('poll_vote_')) return;

        const optionIndex = parseInt(customId.split('_').pop());
        const messageId = message.id;

        // Perform Vote
        const result = await db.votePoll(messageId, interaction.user.id, optionIndex);

        if (!result.success) {
            return interaction.reply({ content: `❌ ${result.message}`, flags: MessageFlags.Ephemeral });
        }

        // Update UI
        const newOptions = result.options;
        const totalVotes = newOptions.reduce((acc, curr) => acc + curr.votes, 0);

        // Reconstruct Embed
        const oldEmbed = message.embeds[0];
        const newEmbed = new EmbedBuilder(oldEmbed.json); // Clone properties
        newEmbed.setFields([]); // Clear old fields

        newOptions.forEach((opt, idx) => {
            newEmbed.addFields({
                name: `${idx + 1}️⃣ ${opt.label}`,
                value: `${generateProgressBar(opt.votes, totalVotes)} (${opt.votes} votos)`,
                inline: false
            });
        });

        await interaction.update({ embeds: [newEmbed] });
    }
};
