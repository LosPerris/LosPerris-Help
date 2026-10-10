import { Client, EmbedBuilder, PermissionFlagsBits, TextChannel } from 'discord.js';
import db from '../config/database';
import config from '../config/config';

// Mapas para almacenar las colas y los temporizadores por servidor
const logQueues = new Map<string, EmbedBuilder[]>();
const processingTimers = new Map<string, NodeJS.Timeout>();

export const sendModLog = async (client: Client, guildId: string, embed: EmbedBuilder) => {
    try {
        const logsChannelId =
            (await db.getGuildConfig(guildId, 'modlogs_channel'))
            || (await db.getGuildConfig(guildId, 'logs_channel'));
        if (!logsChannelId) return;

        // 1. Añadir el embed a la cola del servidor
        if (!logQueues.has(guildId)) {
            logQueues.set(guildId, []);
        }
        logQueues.get(guildId)!.push(embed);

        // 2. Iniciar temporizador (Batching) si no hay uno activo
        if (!processingTimers.has(guildId)) {
            const timer = setTimeout(() => {
                processQueue(client, guildId, logsChannelId);
            }, config.LOG_BATCH_DELAY);
            processingTimers.set(guildId, timer);
        }
    } catch (error) {
        console.error('Error queuing mod log:', error);
    }
};

async function processQueue(client: Client, guildId: string, logsChannelId: string) {
    processingTimers.delete(guildId);
    const queue = logQueues.get(guildId) || [];
    if (queue.length === 0) return;

    // Discord solo permite enviar 10 embeds por mensaje. Extraemos hasta 10.
    const batch = queue.splice(0, 10);
    
    // Si sobraron embeds, reiniciamos el temporizador para enviarlos en el siguiente lote
    if (queue.length > 0) {
        const timer = setTimeout(() => {
            processQueue(client, guildId, logsChannelId);
        }, config.LOG_BATCH_DELAY);
        processingTimers.set(guildId, timer);
    } else {
        logQueues.delete(guildId);
    }

    try {
        const guild = client.guilds.cache.get(guildId);
        if (!guild) return;

        // Fetch seguro para evitar canales fantasma (no confiar solo en cache)
        const channel = await guild.channels.fetch(logsChannelId).catch(() => null);
        if (!channel || !channel.isTextBased()) return;

        // Validación de permisos completamente silenciosa (Anti-Crash)
        const permissions = (channel as TextChannel).permissionsFor(guild.members.me!);
        if (!permissions?.has(PermissionFlagsBits.SendMessages) || !permissions?.has(PermissionFlagsBits.EmbedLinks)) {
            return;
        }

        // Envío por lotes
        await channel.send({ embeds: batch }).catch(() => null);
    } catch (error) {
        console.error('Error procesando lote de logs:', error);
    }
}

// Cleanup function para detener timers
export const stopLogger = () => {
    for (const timer of processingTimers.values()) {
        clearTimeout(timer);
    }
    processingTimers.clear();
    logQueues.clear();
};
