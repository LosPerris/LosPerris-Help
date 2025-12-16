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

// --- RENDER CONFIGURATION (DELETE IF NOT HOSTING ON RENDER) ---
const http = require('http');
const port = process.env.PORT || 3000;
const server = http.createServer((req, res) => {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/plain');
    res.end('Bot is alive! (Render Health Check)');
});
server.listen(port, () => {
    console.log(`\n🤖 Render Health Check Server running on port ${port}`);
});

// SELF-PING TO KEEP ALIVE (Optional, removes need for UptimeRobot)
const RENDER_URL = 'https://losperris-help.onrender.com'; // 👈 REPLACE WITH YOUR RENDER URL
setInterval(() => {
    http.get(RENDER_URL);
    console.log('ping to keep alive');
}, 14 * 60 * 1000); // Ping every 14 minutes
// ---------------------RENDER CONFIGURATION----------------------------------------
