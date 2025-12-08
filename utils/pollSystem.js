const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const db = require('../config/database');
const config = require('../config/config');

// Helper: Text Progress Bar
// Helper: Premium Text Progress Bar
function generateProgressBar(votes, totalVotes) {
    const totalBars = 12; // Slightly wider
    const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
    const filledBars = Math.round((percentage / 100) * totalBars);
    const emptyBars = totalBars - filledBars;

    // Premium Blocks
    const filledChar = '█';
    const emptyChar = '░';

    return `\`${filledChar.repeat(filledBars)}${emptyChar.repeat(emptyBars)}\` **${percentage}%**`;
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
            .setTitle('📊 Encuesta Pública')
            .setDescription(`### ${question}\n\n*Selecciona una opción abajo para votar.*`)
            .setColor(config.COLOR_THEME) // Vibrant Blue
            .setTimestamp()
            // Client avatar for footer
            .setFooter({ text: `LosPerris - Votos Totales: 0 • Autor: ${interaction.user.username}`, iconURL: interaction.client.user.displayAvatarURL() });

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
                    .setLabel(`${idx + 1}️⃣ ${opt.label.substring(0, 15)}`) // More descriptive buttons
                    .setStyle(ButtonStyle.Primary) // Blue Buttons
            );
        });

        await interaction.reply({ embeds: [embed], components: [row] });
        const message = await interaction.fetchReply();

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
        // Use EmbedBuilder.from to preserve data, but force Color and Fields
        const newEmbed = EmbedBuilder.from(oldEmbed);

        // Fix: Explicitly re-set color to ensure it doesn't get lost
        newEmbed.setColor(config.COLOR_THEME);

        newEmbed.setFields([]); // Clear old fields

        // Fix: Use Client user for footer icon
        newEmbed.setFooter({ text: `LosPerris - Votos Totales: ${totalVotes} • Autor: ${oldEmbed.footer.text.split('• Autor: ')[1] || 'Unknown'}`, iconURL: client.user.displayAvatarURL() });

        newOptions.forEach((opt, idx) => {
            newEmbed.addFields({
                name: `${idx + 1}️⃣ ${opt.label}`,
                value: `${generateProgressBar(opt.votes, totalVotes)} (${opt.votes} votos)`,
                inline: false
            });
        });

        await interaction.update({ embeds: [newEmbed] });
    },

    // 3. System Loop (Cleanup)
    initPollSystem: (client) => {
        console.log('📊 Poll System Initialized');

        // Cleanup Old Polls (Every 1 Hour)
        setInterval(async () => {
            console.log('🧹 Running Poll Cleanup...');
            // Delete polls older than 48 hours (2 days)
            const twoDaysAgo = Date.now() - (48 * 60 * 60 * 1000);
            await db.deleteOldPolls(twoDaysAgo);
        }, 60 * 60 * 1000);
    }
};
