import { Client, Message, EmbedBuilder, TextChannel } from 'discord.js';
import db from '../config/database';
import { t } from '../utils/i18n';
import { getAntiSpamSettings } from '../utils/guildSettings';

const SPAM_WARN_TTL_MS = 10 * 60_000;

const messageTracker = new Map<string, number[]>();
const spamWarns = new Map<string, { count: number; expires: number }>();

setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of spamWarns) {
        if (entry.expires <= now) spamWarns.delete(key);
    }
}, SPAM_WARN_TTL_MS).unref();

function trackerKey(guildId: string, userId: string) {
    return `${guildId}:${userId}`;
}

export async function handleAntiSpam(client: Client, message: Message) {
    if (message.author.bot || !message.guild) return;

    const userId = message.author.id;
    const guildId = message.guild.id;
    const settings = await getAntiSpamSettings(guildId);

    if (!settings.antispam_enabled) return;

    const now = Date.now();
    const key = trackerKey(guildId, userId);

    let timestamps = messageTracker.get(key) || [];

    timestamps = timestamps.filter(ts => now - ts < settings.antispam_window_ms);
    timestamps.push(now);
    messageTracker.set(key, timestamps);

    if (timestamps.length > settings.antispam_msg_limit) {
        const previous = spamWarns.get(key);
        const warns = (previous && previous.expires > now ? previous.count : 0) + 1;
        spamWarns.set(key, { count: warns, expires: now + SPAM_WARN_TTL_MS });

        const member = message.guild.members.cache.get(userId);

        const warnEmbed = new EmbedBuilder()
            .setDescription(await t(guildId, 'antispam.warn', {
                user: message.author.toString(),
                count: timestamps.length,
                seconds: settings.antispam_window_ms / 1000,
                current: warns,
                threshold: settings.antispam_warn_threshold
            }))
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

        if (warns >= settings.antispam_warn_threshold) {
            spamWarns.delete(key);

            if (member && member.moderatable) {
                try {
                    await member.timeout(settings.antispam_mute_duration_ms, await t(guildId, 'antispam.muteReason'));

                    const muteEmbed = new EmbedBuilder()
                        .setDescription(await t(guildId, 'antispam.muted', {
                            user: message.author.toString(),
                            minutes: settings.antispam_mute_duration_ms / 60000
                        }))
                        .setColor(0xFF0000);

                    if (message.channel.isTextBased()) {
                        await (message.channel as TextChannel).send({ embeds: [muteEmbed] });
                    }

                    const logsChannelId = await db.getGuildConfig(guildId, 'logs_channel');
                    if (logsChannelId) {
                        const logChannel = message.guild.channels.cache.get(logsChannelId) as TextChannel;
                        if (logChannel) {
                            const logEmbed = new EmbedBuilder()
                                .setTitle(await t(guildId, 'antispam.logTitle'))
                                .setColor(0xFF0000)
                                .addFields(
                                    { name: await t(guildId, 'common.logUser'), value: `${message.author.tag} (<@${userId}>)`, inline: true },
                                    { name: await t(guildId, 'antispam.logChannel'), value: `${message.channel}`, inline: true },
                                    { name: await t(guildId, 'antispam.logDuration'), value: await t(guildId, 'antispam.logDurationValue', { minutes: settings.antispam_mute_duration_ms / 60000 }), inline: true }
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

        setTimeout(() => {
            const current = messageTracker.get(key);
            if (current) {
                const filtered = current.filter(ts => now - ts < settings.antispam_window_ms);
                if (filtered.length === 0) {
                    messageTracker.delete(key);
                } else {
                    messageTracker.set(key, filtered);
                }
            }
        }, settings.antispam_window_ms * 2);
    }
}

export function clearUserFromTracker(userId: string) {
    for (const key of messageTracker.keys()) {
        if (key.endsWith(`:${userId}`)) {
            messageTracker.delete(key);
            spamWarns.delete(key);
        }
    }
}

export function clearAllSpamData() {
    messageTracker.clear();
    spamWarns.clear();
}
