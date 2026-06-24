import { Client, EmbedBuilder } from 'discord.js';
import db from '../config/database';

export const sendModLog = async (client: Client, guildId: string, embed: EmbedBuilder) => {
    try {
        const logsChannelId = await db.getGuildConfig(guildId, 'modlogs_channel');
        if (!logsChannelId) return;

        const guild = client.guilds.cache.get(guildId);
        if (!guild) return;

        const channel = guild.channels.cache.get(logsChannelId) as any;
        if (!channel || !channel.isTextBased()) return;

        await channel.send({ embeds: [embed] });
    } catch (error) {
        console.error('Error sending mod log:', error);
    }
};
