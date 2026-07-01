import { Client, Message, EmbedBuilder, TextChannel, GuildMember } from 'discord.js';
import config from '../config/config';
import db from '../config/database';

// Cola de mensajes por usuario: { userId: [timestamps] }
const messageTracker = new Map<string, number[]>();
// Contador de warns por usuario: { userId: count }
const spamWarns = new Map<string, number>();

export async function handleAntiSpam(client: Client, message: Message) {
    // Ignorar bots y DMs
    if (message.author.bot || !message.guild) return;
    
    // Ignorar si está deshabilitado
    if (!config.ANTISPAM_ENABLED) return;

    const userId = message.author.id;
    const guildId = message.guild.id;
    const now = Date.now();

    // Obtener historial de mensajes del usuario
    let timestamps = messageTracker.get(userId) || [];
    
    // Filtrar mensajes dentro de la ventana de tiempo
    timestamps = timestamps.filter(ts => now - ts < config.ANTISPAM_WINDOW_MS);
    timestamps.push(now);
    messageTracker.set(userId, timestamps);

    // Verificar si supera el límite
    if (timestamps.length > config.ANTISPAM_MSG_LIMIT) {
        // Obtener warns actuales
        let warns = spamWarns.get(userId) || 0;
        warns++;
        spamWarns.set(userId, warns);

        // Intentar obtener el miembro
        const member = message.guild.members.cache.get(userId);
        
        // Advertir al usuario
        const warnEmbed = new EmbedBuilder()
            .setDescription(`⚠️ **${message.author},** has enviado ${timestamps.length} mensajes en ${config.ANTISPAM_WINDOW_MS / 1000} segundos. Esto es spam.\n\n**Advertencia ${warns}/${config.ANTISPAM_WARN_THRESHOLD}**`)
            .setColor(0xFFA500);

        try {
            if (message.channel.isTextBased()) {
                await (message.channel as TextChannel).send({ embeds: [warnEmbed] }).then((msg: Message) => {
                    setTimeout(() => msg.delete().catch(() => {}), 3000);
                });
            }
        } catch (e) {
            console.error('Error enviando warn de spam:', e);
        }

        // Si supera el umbral, aplicar mute
        if (warns >= config.ANTISPAM_WARN_THRESHOLD) {
            spamWarns.delete(userId);

            if (member && member.moderatable) {
                try {
                    await member.timeout(config.ANTISPAM_MUTE_DURATION, 'Spam detectado automáticamente');
                    
                    const muteEmbed = new EmbedBuilder()
                        .setDescription(`🔇 **${message.author}** ha sido muteado por **${config.ANTISPAM_MUTE_DURATION / 60000} minutos** por spam.`)
                        .setColor(0xFF0000);
                    
                    if (message.channel.isTextBased()) {
                        await (message.channel as TextChannel).send({ embeds: [muteEmbed] });
                    }

                    // Log
                    const logsChannelId = await db.getGuildConfig(guildId, 'logs_channel');
                    if (logsChannelId) {
                        const logChannel = message.guild.channels.cache.get(logsChannelId) as TextChannel;
                        if (logChannel) {
                            const logEmbed = new EmbedBuilder()
                                .setTitle('🔇 Auto-Mute por Spam')
                                .setColor(0xFF0000)
                                .addFields(
                                    { name: 'Usuario', value: `${message.author.tag} (<@${userId}>)`, inline: true },
                                    { name: 'Canal', value: `${message.channel}`, inline: true },
                                    { name: 'Duración', value: `${config.ANTISPAM_MUTE_DURATION / 60000} minutos`, inline: true }
                                )
                                .setTimestamp();
                            await logChannel.send({ embeds: [logEmbed] });
                        }
                    }
                } catch (e) {
                    console.error('Error aplicando mute por spam:', e);
                }
            }
        }

        // Limpiar después de un rato
        setTimeout(() => {
            const current = messageTracker.get(userId);
            if (current) {
                const filtered = current.filter(ts => now - ts < config.ANTISPAM_WINDOW_MS);
                if (filtered.length === 0) {
                    messageTracker.delete(userId);
                } else {
                    messageTracker.set(userId, filtered);
                }
            }
        }, config.ANTISPAM_WINDOW_MS * 2);
    }
}

// Limpiar tracker de un usuario (para cuando sale del servidor)
export function clearUserFromTracker(userId: string) {
    messageTracker.delete(userId);
    spamWarns.delete(userId);
}

// Limpiar todo al apagar
export function clearAllSpamData() {
    messageTracker.clear();
    spamWarns.clear();
}
