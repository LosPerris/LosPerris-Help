import { Message, Client } from 'discord.js';
import config from '../config/config';

export default {
    name: 'messageCreate',
    async execute(message: Message, client: any) {
        // Ignore bots
        if (message.author.bot) return;

        // Check if message starts with prefix
        if (!message.content.startsWith(config.PREFIX)) return;

        // Parse command and arguments
        const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
        const commandName = args.shift()?.toLowerCase();
        if (!commandName) return;

        // Get command
        const command = client.commands.get(commandName);
        if (!command) return;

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
