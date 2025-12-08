// Force clear invalid token from environment if it exists (fix for stuck shell variable)
if (process.env.DISCORD_TOKEN && process.env.DISCORD_TOKEN.startsWith('TU_TO')) {
    delete process.env.DISCORD_TOKEN;
}

require('dotenv').config();

module.exports = {
    // Bot Configuration
    TOKEN: process.env.DISCORD_TOKEN,
    PREFIX: process.env.PREFIX || '%',
    OWNER_ID: process.env.OWNER_ID || '704153706500980746',

    // Colors (convert hex to decimal for Discord embeds)
    COLOR_THEME: process.env.COLOR_THEME || '#0099ff',
    COLOR_GENERAL: parseInt(process.env.COLOR_GENERAL || 'b1443f', 16),

    // External APIs
    API_COOKIE: process.env.API_COOKIE,

    // Bot Activity
    ACTIVITY: {
        name: 'ayudar a Ponsscito 🦆',
        type: 0 // 0 = Playing, 1 = Streaming, 2 = Listening, 3 = Watching
    },

    // API Keys
    CAT_API_KEY: process.env.CAT_API_KEY || '',

    // Welcome Config
    WELCOME_CHANNEL_ID: process.env.WELCOME_CHANNEL_ID || '',
    WELCOME_BG: process.env.WELCOME_BG || 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=1000' // Default sleek dark background
};
