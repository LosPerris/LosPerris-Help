import { ChannelType, PermissionFlagsBits, VoiceState, Client } from 'discord.js';
import db from '../config/database';
import config from '../config/config';
import tempVoiceUI from '../utils/tempvoice/tempVoiceSystem';

// Protección Anti-Spam y Race Conditions (en memoria, se reinician en cada ejecución)
const userJoinLocks = new Set<string>();
const userCooldowns = new Set<string>();

export default {
    name: 'voiceStateUpdate',
    async execute(client: Client, oldState: VoiceState, newState: VoiceState) {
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

                // Quitar cooldown después del tiempo configurado
                setTimeout(() => userCooldowns.delete(userId), config.VOICE_COOLDOWN);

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

                // Verificar en BD si es un canal temporal (100% seguro incluso después de reinicio)
                const isTempChannel = await db.isTempVoiceChannel(channel.id);
                
                if (isTempChannel) {
                    await channel.delete().catch((e) => console.error('Error deleting temp channel:', e));
                    await db.removeTempVoiceChannel(channel.id);
                } 
                // Fallback seguro: Si el bot se reinició y perdió el registro en BD/RAM,
                // pero el canal pertenece a la categoría correcta y su nombre encaja.
                else if (categoryId && channel.parentId === categoryId && channel.name.startsWith('🔊 Sala de')) {
                    const triggerChannelId = await db.getGuildConfig(oldState.guild.id, 'temp_voice_trigger');
                    if (channel.id !== triggerChannelId) {
                        await channel.delete().catch((e) => console.error('Error deleting orphan channel:', e));
                    }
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

        // Registrar en BD (persistente entre reinicios)
        await db.addTempVoiceChannel(guild.id, newChannel.id, member.id);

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
                await db.removeTempVoiceChannel(freshChannel.id);
            }
        } catch (e) {
            console.error('Error checking orphan channel:', e);
        }
    }
}

// Cleanup function para limpiar memoria
export const stopVoiceSystem = () => {
    userJoinLocks.clear();
    userCooldowns.clear();
    console.log('🔊 Sistema de voz temporal detenido');
};
