const config = require('../config/config');

module.exports = {
    name: 'messageCreate',
    async execute(message, client) {
        // Ignore bots
        if (message.author.bot) return;

        // Check if message starts with prefix
        if (!message.content.startsWith(config.PREFIX)) return;

        // Parse command and arguments
        const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
        const commandName = args.shift().toLowerCase();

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
