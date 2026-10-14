import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import config from '../../config/config';
import { Colors } from '../colors';
import { BUILTIN_ICON_URLS } from '../embedStyle';
import { t } from '../i18n';

export interface GiveawayData {
    prize: string;
    end_time: number;
    host_id: string;
    winners_count: number;
    participants?: string[];
    required_role_id?: string;
    guild_id?: string; // added this so UI knows the guild if passed inside data
}

export const giveawayUI = {
    getGiveawayEmbed: async (guildId: string, data: GiveawayData) => {
        const endTimestamp = Math.floor(data.end_time / 1000);
        const participantCount = data.participants ? data.participants.length : 0;
        const roleReqText = data.required_role_id ? await t(guildId, 'giveaways.reqRole', { role: data.required_role_id }) : '';

        return new EmbedBuilder()
            .setTitle(await t(guildId, 'giveaways.newTitle'))
            .setDescription(await t(guildId, 'giveaways.newDesc', { prize: data.prize, end: endTimestamp, host: data.host_id, winners: data.winners_count, req: roleReqText }))
            .addFields({ name: await t(guildId, 'giveaways.participants'), value: `\`${participantCount}\``, inline: true })
            .setColor(Colors.GOLD)
            .setThumbnail(BUILTIN_ICON_URLS.icon_gift)
            .setFooter({ text: await t(guildId, 'giveaways.footer') })
            .setTimestamp(data.end_time);
    },

    getGiveawayEndedEmbed: async (guildId: string, data: GiveawayData, winners: string[]) => {
        const winnerMentions = winners.length > 0 ? winners.map(id => `<@${id}>`).join(', ') : await t(guildId, 'giveaways.noWinners');
        const endColor = winners.length > 0 ? Colors.SUCCESS : Colors.ERROR;

        return new EmbedBuilder()
            .setTitle(await t(guildId, 'giveaways.endedTitle'))
            .setDescription(await t(guildId, 'giveaways.endedDesc', { prize: data.prize, winners: winnerMentions, host: data.host_id }))
            .setColor(endColor)
            .setFooter({ text: await t(guildId, 'giveaways.endedFooter') })
            .setTimestamp();
    },

    getJoinButton: async (guildId: string) => {
        const row = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('giveaway_join')
                    .setLabel(await t(guildId, 'giveaways.btnJoin'))
                    .setStyle(ButtonStyle.Success)
            );
        return row;
    },

    getActiveGiveawayComponents: async (guildId: string, messageId: string) => {
        const row = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('giveaway_join')
                    .setLabel(await t(guildId, 'giveaways.btnJoinLeave'))
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`giveaway_list_${messageId}`)
                    .setLabel(await t(guildId, 'giveaways.btnList'))
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`giveaway_force_end_${messageId}`)
                    .setLabel(await t(guildId, 'common.btnEnd'))
                    .setStyle(ButtonStyle.Danger)
            );
        return [row];
    },

    getEndedGiveawayComponents: async (guildId: string, messageId: string) => {
        const row = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId(`giveaway_reroll_${messageId}`)
                    .setLabel(await t(guildId, 'giveaways.btnReroll'))
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId(`giveaway_close_panel_${messageId}`)
                    .setLabel(await t(guildId, 'giveaways.btnClose'))
                    .setStyle(ButtonStyle.Secondary)
            );
        return [row];
    },

    getDisabledHostPanel: async (guildId: string) => {
        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'giveaways.panelClosedTitle'))
            .setDescription(await t(guildId, 'giveaways.panelClosedDesc'))
            .setColor('Grey');

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
                .setCustomId('disabled_1')
                .setLabel(await t(guildId, 'common.btnEnd').then(l => l.replace(' 🛑', '')))
                .setEmoji('🛑')
                .setStyle(ButtonStyle.Danger)
                .setDisabled(true),
            new ButtonBuilder()
                .setCustomId('disabled_2')
                .setLabel(await t(guildId, 'giveaways.btnReroll').then(l => l.replace(' 🎲','')))
                .setEmoji('🎲')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true),
            new ButtonBuilder()
                .setCustomId('disabled_3')
                .setLabel(await t(guildId, 'giveaways.btnClosed'))
                .setEmoji('🔒')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true)
        );

        return { embeds: [embed], components: [row] };
    }
};

export default giveawayUI;
