import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import config from '../../config/config';

export interface GiveawayData {
    prize: string;
    end_time: number;
    host_id: string;
    winners_count: number;
    participants?: string[];
    required_role_id?: string;
}

export const giveawayUI = {
    getGiveawayEmbed: (data: GiveawayData) => {
        const endTimestamp = Math.floor(data.end_time / 1000);
        const participantCount = data.participants ? data.participants.length : 0;
        const roleReqText = data.required_role_id ? `\nRequisito: <@&${data.required_role_id}>` : '';

        return new EmbedBuilder()
            .setTitle('🎉 ¡NUEVO SORTEO! 🎉')
            .setDescription(`**Premio:** ${data.prize}\n\nTermina: <t:${endTimestamp}:R>\nAnfitrión: <@${data.host_id}>\nGanadores: **${data.winners_count}**${roleReqText}\n\n¡Reacciona con el botón para participar!`)
            .addFields({ name: 'Participantes', value: `${participantCount}`, inline: true })
            .setColor(config.COLOR_GENERAL as any || 'Red')
            .setThumbnail('https://cdn-icons-png.flaticon.com/512/4213/4213958.png')
            .setFooter({ text: 'LosPerris - Giveaway System' })
            .setTimestamp(data.end_time);
    },

    getGiveawayEndedEmbed: (data: GiveawayData, winners: string[]) => {
        const winnerMentions = winners.length > 0 ? winners.map(id => `<@${id}>`).join(', ') : 'Nadie (Sin participantes)';

        return new EmbedBuilder()
            .setTitle('🎉 ¡SORTEO FINALIZADO! 🎉')
            .setDescription(`**Premio:** ${data.prize}\n\n**Ganadores:** ${winnerMentions}\n\nAnfitrión: <@${data.host_id}>`)
            .setColor('Grey')
            .setFooter({ text: 'LosPerris - Sorteo finalizado' })
            .setTimestamp();
    },

    getJoinButton() {
        const row = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('giveaway_join')
                    .setLabel('Participar 🎉')
                    .setStyle(ButtonStyle.Success)
            );
        return row;
    },

    getActiveGiveawayComponents(messageId: string) {
        const row = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('giveaway_join')
                    .setLabel('Participar / Salir')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`giveaway_list_${messageId}`)
                    .setLabel('📜 Lista')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`giveaway_force_end_${messageId}`)
                    .setLabel('Finalizar 🛑')
                    .setStyle(ButtonStyle.Danger)
            );
        return [row];
    },

    getEndedGiveawayComponents(messageId: string) {
        const row = new ActionRowBuilder<ButtonBuilder>()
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

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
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

export default giveawayUI;
