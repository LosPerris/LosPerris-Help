import { Message, Collection } from 'discord.js';
import config from '../config/config';
import { handleAntiSpam } from './antiSpam';
import { handleIncomingMessage } from '../utils/voice/ttsSystem';
import { t } from '../utils/i18n';
import { getCommandPrefix } from '../utils/guildSettings';
import { DashboardServer } from '../utils/dashboard_server';

export default {
    name: 'messageCreate',
    async execute(client: any, message: Message) {
        if (message.author.bot) return;

        await handleAntiSpam(client, message);

        if (await handleIncomingMessage(message)) return;

        const prefix = await getCommandPrefix(message.guild?.id);
        if (!message.content.startsWith(prefix)) return;

        const args = message.content.slice(prefix.length).trim().split(/ +/);
        const commandName = args.shift()?.toLowerCase();
        if (!commandName) return;

        const command = client.commands.get(commandName);
        if (!command) return;

        if (DashboardServer.instance && DashboardServer.instance.isMaintenance) {
            if (message.author.id !== config.OWNER_ID) {
                return message.reply('🛠️ El bot se encuentra actualmente en mantenimiento temporal. Vuelve más tarde.').catch(() => null);
            }
        }

        if (DashboardServer.instance) {
            DashboardServer.instance.logDiscordCommand(message.author.username, commandName, message.guild?.name || 'MD');
        }

        const guildId = message.guild?.id || 'es';
        const { cooldowns } = client;
        if (!cooldowns.has(command.name)) {
            cooldowns.set(command.name, new Collection());
        }

        const now = Date.now();
        const timestamps = cooldowns.get(command.name);
        const defaultCooldownDuration = 3;
        const cooldownAmount = (command.cooldown ?? defaultCooldownDuration) * 1000;

        if (timestamps.has(message.author.id)) {
            const expirationTime = timestamps.get(message.author.id) + cooldownAmount;

            if (now < expirationTime) {
                const expiredTimestamp = Math.round(expirationTime / 1000);
                return message.reply(await t(guildId, 'errors.cooldownCommand', { command: command.name, timestamp: expiredTimestamp })).catch(() => null);
            }
        }

        timestamps.set(message.author.id, now);
        setTimeout(() => timestamps.delete(message.author.id), cooldownAmount);

        try {
            await command.execute(message, args, client);
        } catch (error) {
            console.error(`Error executing command ${commandName}:`, error);

            if (message.channel) {
                message.reply(await t(guildId, 'errors.generic')).catch(console.error);
            }
        }
    }
};
