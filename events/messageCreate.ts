import { Message, Client, Collection } from 'discord.js';
import config from '../config/config';
import { handleAntiSpam } from './antiSpam';

export default {
    name: 'messageCreate',
    async execute(message: Message, client: any) {
        // Ignorar bots
        if (message.author.bot) return;

        // --- Anti-Spam ---
        await handleAntiSpam(client, message);

        // --- TTS Auto-Read Hook ---
        const { handleIncomingMessage } = require('../utils/voice/ttsSystem');
        if (await handleIncomingMessage(message)) return;

        // Verificar si el mensaje empieza con el prefijo
        if (!message.content.startsWith(config.PREFIX)) return;

        // Extraer comando y argumentos
        const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
        const commandName = args.shift()?.toLowerCase();
        if (!commandName) return;

        // Obtener comando
        const command = client.commands.get(commandName);
        if (!command) return;

        // --- Cooldown Logic ---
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
                return message.reply(`⏳ Por favor espera, estás en cooldown para el comando \`${command.name}\`. Podrás usarlo de nuevo <t:${expiredTimestamp}:R>.`).catch(() => null);
            }
        }

        timestamps.set(message.author.id, now);
        setTimeout(() => timestamps.delete(message.author.id), cooldownAmount);
        // ---------------------

        try {
            await command.execute(message, args, client);
        } catch (error) {
            console.error(`Error executing command ${commandName}:`, error);

            if (message.channel) {
                message.reply('❌ Hubo un error al ejecutar ese comando.').catch(console.error);
            }
        }
    }
};
