import { Client, Message, EmbedBuilder, TextChannel } from 'discord.js';
import config from '../config/config';
import db from '../config/database';
import { t } from '../utils/i18n';

const messageTracker = new Map<string, number[]>();
const spamWarns = new Map<string, number>();

export async function handleAntiSpam(client: Client, message: Message) {
    if (message.author.bot || !message.guild) return;
    
    if (!config.ANTISPAM_ENABLED) return;

    const userId = message.author.id;
    const guildId = message.guild.id;
    const now = Date.now();

    let timestamps = messageTracker.get(userId) || [];
    
    timestamps = timestamps.filter(ts => now - ts < config.ANTISPAM_WINDOW_MS);
    timestamps.push(now);
    messageTracker.set(userId, timestamps);

    if (timestamps.length > config.ANTISPAM_MSG_LIMIT) {
        let warns = spamWarns.get(userId) || 0;
        warns++;
        spamWarns.set(userId, warns);

        const member = message.guild.members.cache.get(userId);
        
        const warnEmbed = new EmbedBuilder()
            .setDescription(await t(guildId, 'antispam.warn', {
                user: message.author.toString(),
                count: timestamps.length,
                seconds: config.ANTISPAM_WINDOW_MS / 1000,
                current: warns,
                threshold: config.ANTISPAM_WARN_THRESHOLD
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

        if (warns >= config.ANTISPAM_WARN_THRESHOLD) {
            spamWarns.delete(userId);

            if (member && member.moderatable) {
                try {
                    await member.timeout(config.ANTISPAM_MUTE_DURATION, await t(guildId, 'antispam.muteReason'));
                    
                    const muteEmbed = new EmbedBuilder()
                        .setDescription(await t(guildId, 'antispam.muted', {
                            user: message.author.toString(),
                            minutes: config.ANTISPAM_MUTE_DURATION / 60000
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
                                    { name: await t(guildId, 'antispam.logUser'), value: `${message.author.tag} (<@${userId}>)`, inline: true },
                                    { name: await t(guildId, 'antispam.logChannel'), value: `${message.channel}`, inline: true },
                                    { name: await t(guildId, 'antispam.logDuration'), value: await t(guildId, 'antispam.logDurationValue', { minutes: config.ANTISPAM_MUTE_DURATION / 60000 }), inline: true }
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

export function clearUserFromTracker(userId: string) {
    messageTracker.delete(userId);
    spamWarns.delete(userId);
}

export function clearAllSpamData() {
    messageTracker.clear();
    spamWarns.clear();
}
