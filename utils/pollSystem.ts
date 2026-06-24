import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ChatInputCommandInteraction, ButtonInteraction, Client, MessageActionRowComponentBuilder } from 'discord.js';
import db from '../config/database';
import config from '../config/config';

// Helper: Text Progress Bar
function generateProgressBar(votes: number, totalVotes: number) {
    const totalBars = 12; // Slightly wider
    const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
    const filledBars = Math.round((percentage / 100) * totalBars);
    const emptyBars = totalBars - filledBars;

    // Premium Blocks
    const filledChar = '█';
    const emptyChar = '░';

    return `\`${filledChar.repeat(filledBars)}${emptyChar.repeat(emptyBars)}\` **${percentage}%**`;
}

export const createPollCommand = async (interaction: ChatInputCommandInteraction) => {
    const question = interaction.options.getString('pregunta');
    const optionsInput = interaction.options.getString('opciones') || '';
    const duration = interaction.options.getInteger('duracion');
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
        .setColor(config.COLOR_THEME as any) // Vibrant Blue
        .setTimestamp()
        // Client avatar for footer
        .setFooter({ text: `LosPerris - Votos Totales: 0${duration ? ` • Termina en ${duration} min` : ''} • Autor: ${interaction.user.username}`, iconURL: interaction.client.user?.displayAvatarURL() });

    // Add Fields for Options
    pollOptions.forEach((opt, idx) => {
        embed.addFields({ name: `${idx + 1}️⃣ ${opt.label}`, value: generateProgressBar(0, 0), inline: false });
    });

    // Create Buttons
    const row = new ActionRowBuilder<ButtonBuilder>();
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
        channel_id: interaction.channelId,
        guild_id: interaction.guildId,
        question: question,
        options: pollOptions,
        voters: [],
        created_at: Date.now(),
        expires_at: duration ? Date.now() + (duration * 60 * 1000) : null,
        ended: false
    });
};

export const handleInteraction = async (client: Client, interaction: ButtonInteraction) => {
    const { customId, message } = interaction;
    if (!customId.startsWith('poll_vote_')) return;

    const optionIndex = parseInt(customId.split('_').pop() || '0');
    const messageId = message.id;

    // Perform Vote
    const result = await db.votePoll(messageId, interaction.user.id, optionIndex);

    if (!result.success) {
        return interaction.reply({ content: `❌ ${result.message}`, flags: MessageFlags.Ephemeral });
    }

    // Update UI
    const newOptions = result.options || [];
    const totalVotes = newOptions.reduce((acc: number, curr: any) => acc + curr.votes, 0);

    // Reconstruct Embed
    const oldEmbed = message.embeds[0];
    const newEmbed = EmbedBuilder.from(oldEmbed);

    newEmbed.setColor(config.COLOR_THEME as any);
    newEmbed.setFields([]); // Clear old fields

    const oldFooterText = oldEmbed.footer?.text || '';
    newEmbed.setFooter({ text: `LosPerris - Votos Totales: ${totalVotes} • Autor: ${oldFooterText.split('• Autor: ')[1] || 'Unknown'}`, iconURL: client.user?.displayAvatarURL() });

    newOptions.forEach((opt: any, idx: number) => {
        newEmbed.addFields({
            name: `${idx + 1}️⃣ ${opt.label}`,
            value: `${generateProgressBar(opt.votes, totalVotes)} (${opt.votes} votos)`,
            inline: false
        });
    });

    await interaction.update({ embeds: [newEmbed] });
};

export const checkExpiredPolls = async (client: Client) => {
    const expiredPolls = await db.getExpiredActivePolls();

    for (const poll of expiredPolls) {
        try {
            const channel: any = await client.channels.fetch(poll.channel_id).catch(() => null);
            if (!channel) continue;

            const message = await channel.messages.fetch(poll.message_id).catch(() => null);
            if (!message) continue;

            const options = poll.options || [];
            const totalVotes = options.reduce((acc: number, curr: any) => acc + curr.votes, 0);

            const sortedOptions = [...options].sort((a, b) => b.votes - a.votes);
            const winner = sortedOptions[0];
            const tie = sortedOptions.length > 1 && sortedOptions[0].votes === sortedOptions[1].votes;

            const oldEmbed = message.embeds[0];
            const newEmbed = EmbedBuilder.from(oldEmbed);
            newEmbed.setColor('Gold'); 

            if (totalVotes === 0) {
                newEmbed.setDescription(`### 📊 Encuesta Finalizada\n\n❌ **Nadie votó en esta encuesta.**`);
            } else if (tie) {
                newEmbed.setDescription(`### 📊 Encuesta Finalizada\n\n🤝 **¡Es un Empate!**`);
            } else {
                newEmbed.setDescription(`### 📊 Encuesta Finalizada\n\n🏆 **Ganador:** ${winner.label} (${winner.votes} votos)`);
            }

            newEmbed.setFooter({ text: `LosPerris - Encuesta Finalizada • Total: ${totalVotes}`, iconURL: client.user?.displayAvatarURL() });

            const rows = message.components;
            const disabledRows = rows.map((row: any) => {
                const newRow = ActionRowBuilder.from(row) as ActionRowBuilder<MessageActionRowComponentBuilder>;
                newRow.components.forEach((btn: any) => btn.setDisabled(true));
                return newRow;
            });

            await message.edit({ embeds: [newEmbed], components: disabledRows });
            await db.endPoll(poll.message_id);

        } catch (error) {
            console.error(`Error processing expired poll ${poll.message_id}:`, error);
        }
    }
};

export const initPollSystem = (client: Client) => {
    console.log('📊 Sistema de Encuestas Inicializado');

    setInterval(async () => {
        const twoDaysAgo = Date.now() - (48 * 60 * 60 * 1000);
        const deletedCount = await db.deleteOldPolls(twoDaysAgo);

        if (deletedCount > 0) {
            console.log(`🧹 ${deletedCount} encuestas antiguas eliminadas.`);
        }

        await checkExpiredPolls(client);
    }, 5 * 60 * 1000);
};

export default { createPollCommand, handleInteraction, checkExpiredPolls, initPollSystem };
