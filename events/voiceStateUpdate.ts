import { ChannelType, PermissionFlagsBits, VoiceState, Client } from 'discord.js';
import db from '../config/database';
import tempVoiceUI from '../utils/tempvoice/tempVoiceSystem';

// Tracking de canales temporales activos
const tempChannels = new Set<string>();

// Protección Anti-Spam y Race Conditions
const userJoinLocks = new Set<string>();
const userCooldowns = new Set<string>();

export default {
    name: 'voiceStateUpdate',
    async execute(oldState: VoiceState, newState: VoiceState, client: Client) {
        // --- 1. USUARIO SE UNE A UN CANAL ---
        if (newState.channelId && newState.channelId !== oldState.channelId) {
            const guildId = newState.guild.id;
            const triggerChannelId = await db.getGuildConfig(guildId, 'temp_voice_trigger');

            // ¿Es el canal creador?
            if (triggerChannelId && newState.channelId === triggerChannelId) {
                const userId = newState.id;

                // Anti-Spam: ¿Está en cooldown?
                if (userCooldowns.has(userId)) return;

                // Race Condition: ¿Ya estamos procesando una creación para este usuario?
                if (userJoinLocks.has(userId)) return;

                userJoinLocks.add(userId);
                userCooldowns.add(userId);

                // Quitar cooldown después de 5 segundos
                setTimeout(() => userCooldowns.delete(userId), 5000);

                await createTempChannel(newState, client);
                userJoinLocks.delete(userId);
            }
        }

        // --- 2. USUARIO ABANDONA UN CANAL ---
        if (oldState.channelId && oldState.channelId !== newState.channelId) {
            const channel = oldState.channel;
            
            // Si el canal quedó vacío
            if (channel && channel.members.size === 0) {
                const categoryId = await db.getGuildConfig(oldState.guild.id, 'temp_voice_category');

                // Si está en nuestro registro (100% seguro)
                if (tempChannels.has(channel.id)) {
                    await channel.delete().catch(() => null);
                    tempChannels.delete(channel.id);
                } 
                // Fallback seguro: Si el bot se reinició y perdió el registro en RAM, 
                // pero el canal pertenece a la categoría correcta y su nombre encaja.
                else if (categoryId && channel.parentId === categoryId && channel.name.startsWith('🔊 Sala de')) {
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

    let newChannel;
    try {
        const channelName = `🔊 Sala de ${member.user.username}`;

        newChannel = await guild.channels.create({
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

        // Registrar en caché
        tempChannels.add(newChannel.id);

        // Enviar panel UI
        await tempVoiceUI.sendPanel(newChannel, member);

        // Mover al usuario
        await member.voice.setChannel(newChannel);

    } catch (error) {
        // Falló la creación o el movimiento
        console.error('Error creating temp voice:', error);
    }

    // --- CHEQUEO DE CANALES HUÉRFANOS ---
    // Si la operación anterior falló (ej. el usuario se desconectó mientras se creaba el canal)
    // el canal nuevo quedará vacío. Destruirlo inmediatamente.
    if (newChannel) {
        try {
            // Recargar datos frescos del canal
            const freshChannel = await guild.channels.fetch(newChannel.id).catch(() => null);
            if (freshChannel && freshChannel.isVoiceBased() && freshChannel.members.size === 0) {
                await freshChannel.delete().catch(() => null);
                tempChannels.delete(freshChannel.id);
            }
        } catch (e) {
            // Silencioso
        }
    }
}
