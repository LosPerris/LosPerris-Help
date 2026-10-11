import { EmbedBuilder } from 'discord.js';
import db from '../../config/database';

export const LOG_TYPES = {
    role_add: 'role_add',
    role_remove: 'role_remove',
    message_delete: 'message_delete',
    message_edit: 'message_edit',
    voice_join: 'voice_join',
    voice_leave: 'voice_leave'
} as const;

export type LogType = typeof LOG_TYPES[keyof typeof LOG_TYPES];

const DEFAULT_LOG_SETTINGS: Record<LogType, boolean> = {
    role_add: true,
    role_remove: true,
    message_delete: true,
    message_edit: true,
    voice_join: true,
    voice_leave: true
};

export async function isLogEnabled(guildId: string, logType: LogType): Promise<boolean> {
    const key = `logs_${logType}`;
    const value = await db.getGuildConfig(guildId, key);
    return value === null ? DEFAULT_LOG_SETTINGS[logType] : value === true;
}

export async function setLogEnabled(guildId: string, logType: LogType, enabled: boolean): Promise<void> {
    const key = `logs_${logType}`;
    await db.setGuildConfig(guildId, key, enabled);
}

export async function getAllLogSettings(guildId: string): Promise<Record<LogType, boolean>> {
    const settings: Record<string, boolean> = { ...DEFAULT_LOG_SETTINGS };
    
    for (const logType of Object.values(LOG_TYPES)) {
        const key = `logs_${logType}`;
        const value = await db.getGuildConfig(guildId, key);
        if (value !== null) {
            settings[logType] = value === true;
        }
    }
    
    return settings as Record<LogType, boolean>;
}

/**
 * Función central para enviar un embed de log al canal configurado.
 * El embed solo se construye si el log está habilitado y hay canal configurado.
 * @param guild El servidor de Discord
 * @param logType El tipo de log (para verificar si está habilitado)
 * @param buildEmbed Construye el EmbedBuilder con la información del evento
 */
export async function sendLog(guild: any, logType: LogType, buildEmbed: () => Promise<EmbedBuilder>) {
    if (!guild) return;

    try {
        if (!(await isLogEnabled(guild.id, logType))) return;

        const logChannelId = await db.getGuildConfig(guild.id, 'logs_channel');
        if (!logChannelId) return;

        const channel = guild.channels.cache.get(logChannelId)
            ?? await guild.channels.fetch(logChannelId).catch(() => null);
        if (!channel || !channel.isTextBased()) return;

        const embed = await buildEmbed();
        if (!embed.data.timestamp) {
            embed.setTimestamp();
        }

        await channel.send({ embeds: [embed] });
    } catch (error) {
        // Silencioso para no saturar la consola si borran el canal
    }
}
