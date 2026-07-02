import { Client, EmbedBuilder } from 'discord.js';
import db from '../config/database';
import config from '../config/config';
import { t } from './i18n';

const SCHEDULER_INTERVAL_MS = 30_000; // Se ejecuta cada 30 segundos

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
                    .setTitle(await t(record.guild_id, 'commands.remind.notifyTitle'))
                    .setDescription(record.message)
                    .setColor(config.COLOR_GENERAL)
                    .setFooter({ text: await t(record.guild_id, 'commands.remind.notifyFooter') })
                    .setTimestamp();

                await user.send({ embeds: [embed] }).catch(() => {
                    // Si el mensaje directo falla, intentar enviar en el canal original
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

let isProcessingScheduler = false;
export const initScheduler = (client: Client) => {
    console.log('⏱️ Sistema de Programador (Scheduler) Inicializado');

    // Se ejecuta cada minuto
    setInterval(async () => {
        if (isProcessingScheduler) return;
        isProcessingScheduler = true;
        try {
            await processTempRoles(client);
            await processReminders(client);
        } catch (error) {
            console.error('Error in scheduler check:', error);
        } finally {
            isProcessingScheduler = false;
        }
    }, 60 * 1000);
};
