import { EmbedBuilder, MessageFlags } from 'discord.js';
import config from '../config/config';
import { Colors } from './colors';
import { t } from './i18n';

export function guildDashboardUrl(guildId: string, path = ''): string {
    const base = `${config.DASHBOARD_URL}/dashboard/${guildId}`;
    if (!path) return base;
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `${base}${clean}`;
}

/** Ephemeral reply pointing admins to the web dashboard. */
export async function replyUseDashboard(interaction: any, pagePath = '') {
    const guildId = interaction.guildId || 'es';
    const url = interaction.guildId
        ? guildDashboardUrl(interaction.guildId, pagePath)
        : config.DASHBOARD_URL;

    const embed = new EmbedBuilder()
        .setTitle(await t(guildId, 'config.dashboardTitle'))
        .setDescription(await t(guildId, 'config.dashboardDesc', { url }))
        .setColor(Colors.GENERAL)
        .setFooter({ text: await t(guildId, 'config.dashboardFooter') });

    const payload = {
        embeds: [embed],
        flags: MessageFlags.Ephemeral,
    };

    if (interaction.deferred || interaction.replied) {
        return interaction.followUp(payload);
    }
    return interaction.reply(payload);
}
