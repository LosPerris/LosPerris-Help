const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../../config/config');

module.exports = {
    getGiveawayEmbed: (data) => {
        // data: { prize, end_time, host_id, winners_count, participants }
        const endTimestamp = Math.floor(data.end_time / 1000);
        const participantCount = data.participants ? data.participants.length : 0;

        return new EmbedBuilder()
            .setTitle('🎉 ¡NUEVO SORTEO! 🎉')
            .setDescription(`**Premio:** ${data.prize}\n\nTermina: <t:${endTimestamp}:R>\nAnfitrión: <@${data.host_id}>\nGanadores: **${data.winners_count}**\n\n¡Reacciona con el botón para participar!`)
            .addFields({ name: 'Participantes', value: `${participantCount}`, inline: true })
            .setColor(config.COLOR_GENERAL || 'Red') // Festive Red
            .setThumbnail('https://cdn-icons-png.flaticon.com/512/4213/4213958.png') // Festive Gift Icon
            .setFooter({ text: 'LosPerris - Giveaway System' })
            .setTimestamp(data.end_time);
    },

    getGiveawayEndedEmbed: (data, winners) => {
        // winners: array of user IDs
        const winnerMentions = winners.length > 0 ? winners.map(id => `<@${id}>`).join(', ') : 'Nadie (Sin participantes)';

        return new EmbedBuilder()
            .setTitle('🎉 ¡SORTEO FINALIZADO! 🎉')
            .setDescription(`**Premio:** ${data.prize}\n\n**Ganadores:** ${winnerMentions}\n\nAnfitrión: <@${data.host_id}>`)
            .setColor('Grey')
            .setFooter({ text: 'LosPerris - Sorteo finalizado' })
            .setTimestamp();
    },

    getJoinButton() {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('giveaway_join')
                    .setLabel('Participar 🎉')
                    .setStyle(ButtonStyle.Success)
            );
        return row;
    },

    // New: Combined Join + Admin Buttons for the Public Message
    // State 1: Active Giveaway (Join + End)
    getActiveGiveawayComponents(messageId) {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('giveaway_join')
                    .setLabel('Participar 🎉')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`giveaway_force_end_${messageId}`)
                    .setLabel('Finalizar 🛑')
                    .setStyle(ButtonStyle.Danger)
            );
        return [row];
    },

    // State 2: Ended Giveaway (Reroll + Close)
    getEndedGiveawayComponents(messageId) {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId(`giveaway_reroll_${messageId}`)
                    .setLabel('Reroll 🎲')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId(`giveaway_close_panel_${messageId}`)
                    .setLabel('Cerrar Sorteo 🔒')
                    .setStyle(ButtonStyle.Secondary)
            );
        return [row];
    },

    getDisabledHostPanel: () => {
        const embed = new EmbedBuilder()
            .setTitle('🛡️ Panel de Control (Cerrado)')
            .setDescription('Este panel ha sido cerrado manualmente o ha expirado.\nYa no se pueden realizar acciones.')
            .setColor('Grey');

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('disabled_1')
                .setLabel('Finalizar')
                .setEmoji('🛑')
                .setStyle(ButtonStyle.Danger)
                .setDisabled(true),
            new ButtonBuilder()
                .setCustomId('disabled_2')
                .setLabel('Reroll')
                .setEmoji('🎲')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true),
            new ButtonBuilder()
                .setCustomId('disabled_3')
                .setLabel('Cerrado')
                .setEmoji('🔒')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true)
        );

        return { embeds: [embed], components: [row] };
    }
};
