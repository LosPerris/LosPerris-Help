import { Client, EmbedBuilder } from 'discord.js';
import db from '../config/database';

const SCHEDULER_INTERVAL_MS = 30_000; // Tick every 30 seconds

async function processTempRoles(client: Client) {
    const expired = await db.getExpiredTempRoles();
    for (const record of expired) {
        try {
            const guild = client.guilds.cache.get(record.guild_id);
            if (!guild) { await db.deleteTempRole(record.id); continue; }

            const member = await guild.members.fetch(record.user_id).catch(() => null);
            if (member) {
                await member.roles.remove(record.role_id).catch(() => null);
                console.log(`⏰ [Scheduler] Removed temp role ${record.role_id} from ${record.user_id}`);
            }
        } catch (err) {
            console.error(`[Scheduler] Error removing temp role:`, err);
        } finally {
            await db.deleteTempRole(record.id);
        }
    }
}

async function processReminders(client: Client) {
    const expired = await db.getExpiredReminders();
    for (const record of expired) {
        try {
            const user = await client.users.fetch(record.user_id).catch(() => null);
            if (user) {
                const embed = new EmbedBuilder()
                    .setTitle('⏰ ¡Recordatorio!')
                    .setDescription(record.message)
                    .setColor(0x3498db)
                    .setFooter({ text: 'Recordatorio programado por ti' })
                    .setTimestamp();

                await user.send({ embeds: [embed] }).catch(() => {
                    // If DM fails, try to send in original channel
                    const guild = client.guilds.cache.get(record.guild_id);
                    if (!guild) return;
                    const channel = guild.channels.cache.get(record.channel_id) as any;
                    if (channel?.isTextBased()) {
                        channel.send({ content: `<@${record.user_id}>`, embeds: [embed] }).catch(() => null);
                    }
                });

                console.log(`⏰ [Scheduler] Reminder sent to ${record.user_id}`);
            }
        } catch (err) {
            console.error(`[Scheduler] Error sending reminder:`, err);
        } finally {
            await db.deleteReminder(record.id);
        }
    }
}

export function initScheduler(client: Client) {
    console.log('⏰ Scheduler system started.');
    setInterval(async () => {
        await processTempRoles(client);
        await processReminders(client);
    }, SCHEDULER_INTERVAL_MS);
}
