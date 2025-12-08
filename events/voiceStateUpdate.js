const { ChannelType, PermissionFlagsBits } = require('discord.js');
const db = require('../config/database');

// Cache to avoid constant DB calls (optional, but good practice). 
// For now, we will query DB for simplicity and statelessness across restarts.
// But we need to track WHICH channels are temporary to delete them. 
// We can check if name starts with "🔊 Sala de" or use a DB table.
// Simple approach: Check if channel name matches format OR store temp channels in memory set.
const tempChannels = new Set();

module.exports = {
    name: 'voiceStateUpdate',
    async execute(oldState, newState, client) {
        // User Joined a Channel
        if (newState.channelId && newState.channelId !== oldState.channelId) {
            const guildId = newState.guild.id;
            const triggerChannelId = await db.getGuildConfig(guildId, 'temp_voice_trigger');

            // Joined the Trigger Channel?
            if (triggerChannelId && newState.channelId === triggerChannelId) {
                await createTempChannel(newState, client);
            }
        }

        // User Left a Channel
        if (oldState.channelId && oldState.channelId !== newState.channelId) {
            // Check if the old channel ended up empty
            const channel = oldState.channel;
            if (channel && channel.members.size === 0) {
                // Check if it's a temp channel we track
                if (tempChannels.has(channel.id)) {
                    await channel.delete().catch(console.error);
                    tempChannels.delete(channel.id);
                }
                // Fallback: Check naming convention if bot restarted and lost Set cache
                else if (channel.name.startsWith('🔊 Sala de')) {
                    await channel.delete().catch(console.error);
                }
            }
        }
    }
};

async function createTempChannel(voiceState, client) {
    const guild = voiceState.guild;
    const member = voiceState.member;
    const categoryId = await db.getGuildConfig(guild.id, 'temp_voice_category');

    try {
        const channelName = `🔊 Sala de ${member.user.username}`;

        const newChannel = await guild.channels.create({
            name: channelName,
            type: ChannelType.GuildVoice,
            parent: categoryId,
            permissionOverwrites: [
                {
                    id: member.id,
                    allow: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.MoveMembers, PermissionFlagsBits.Connect],
                },
                {
                    id: guild.id,
                    allow: [PermissionFlagsBits.Connect],
                }
            ]
        });

        // Add to tracking set
        tempChannels.add(newChannel.id);

        // Move member
        await member.voice.setChannel(newChannel);

    } catch (error) {
        console.error('Error creating temp voice:', error);
    }
}
