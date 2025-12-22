const { Client, GatewayIntentBits, Collection } = require('discord.js');
const config = require('./config/config');

// Create Discord client
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildBans,
        GatewayIntentBits.GuildVoiceStates
    ]
});

// Collections for commands
client.commands = new Collection();
client.slashCommands = new Collection();

// Load handlers
require('./handlers/commandHandler')(client);
require('./handlers/eventHandler')(client);

// Login
client.login(config.TOKEN).catch(error => {
    console.error('❌ Error logging in:', error);
    process.exit(1);
});


// Handle process termination
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down bot...');
    client.destroy();
    process.exit(0);
});


