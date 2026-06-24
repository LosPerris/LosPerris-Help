import dotenv from 'dotenv';

if (process.env.DISCORD_TOKEN && process.env.DISCORD_TOKEN.startsWith('TU_TO')) {
    delete process.env.DISCORD_TOKEN;
}

dotenv.config();

export const config = {
    // Bot Configuration
    TOKEN: process.env.DISCORD_TOKEN as string,
    PREFIX: process.env.PREFIX || '%',
    OWNER_ID: process.env.OWNER_ID || '704153706500980746',

    // Colors
    COLOR_THEME: process.env.COLOR_THEME || '#b1443f',
    COLOR_GENERAL: parseInt((process.env.COLOR_THEME || 'b1443f').replace('#', ''), 16),

    // External APIs
    API_COOKIE: process.env.API_COOKIE,
    VIRUSTOTAL_KEY: process.env.VIRUSTOTAL_KEY,
    CAT_API_KEY: process.env.CAT_API_KEY,

    // Bot Activity
    ACTIVITY: {
        name: 'ayudar a Ponsscito 🦆',
        type: 0 // Playing
    }
};

export default config;
