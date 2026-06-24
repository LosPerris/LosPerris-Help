import { ChannelType, PermissionFlagsBits, VoiceState, Client } from 'discord.js';
import db from '../config/database';
import tempVoiceUI from '../utils/tempVoiceUI';

const tempChannels = new Set<string>();

export default {
    name: 'voiceStateUpdate',
    async execute(oldState: VoiceState, newState: VoiceState, client: Client) {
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
                    await channel.delete().catch(() => null);
                    tempChannels.delete(channel.id);
                }
                // Fallback: Check naming convention if bot restarted and lost Set cache
                else if (channel.name.startsWith('🔊 Sala de')) {
                    await channel.delete().catch(() => null);
                }
            }
        }
    }
};

async function createTempChannel(voiceState: VoiceState, client: Client) {
    const guild = voiceState.guild;
    const member = voiceState.member;
    if (!member) return;
    const categoryId = await db.getGuildConfig(guild.id, 'temp_voice_category');

    try {
        const channelName = `🔊 Sala de ${member.user.username}`;

        const newChannel = await guild.channels.create({
            name: channelName,
            type: ChannelType.GuildVoice,
            parent: categoryId || undefined,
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

        // Send Control Panel
        await tempVoiceUI.sendPanel(newChannel, member);

        // Move member
        await member.voice.setChannel(newChannel);

    } catch (error) {
        console.error('Error creating temp voice:', error);
    }
}
