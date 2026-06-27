import dotenv from 'dotenv';

if (process.env.DISCORD_TOKEN && process.env.DISCORD_TOKEN.startsWith('TU_TO')) {
    delete process.env.DISCORD_TOKEN;
}

dotenv.config();

const requiredEnvVars = [
    'DISCORD_TOKEN',
    'SUPABASE_URL',
    'SUPABASE_KEY'
];

for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
        console.error(`\x1b[31m[CRITICAL ERROR]\x1b[0m Falsa la variable de entorno crítica: ${envVar}`);
        console.error(`\x1b[31m[CRITICAL ERROR]\x1b[0m El bot no puede iniciar. Por favor, añádela al archivo .env`);
        process.exit(1);
    }
}

export const config = {
    // Bot Configuration
    TOKEN: process.env.DISCORD_TOKEN as string,
    PREFIX: process.env.PREFIX || '%',
    OWNER_ID: process.env.OWNER_ID || '704153706500980746',

    // Colores
    COLOR_THEME: process.env.COLOR_THEME || '#b1443f',
    COLOR_GENERAL: parseInt((process.env.COLOR_THEME || 'b1443f').replace('#', ''), 16),

    // External APIs
    API_COOKIE: process.env.API_COOKIE,
    VIRUSTOTAL_KEY: process.env.VIRUSTOTAL_KEY,
    CAT_API_KEY: process.env.CAT_API_KEY,

    // Azure TTS
    AZURE_SPEECH_KEY: process.env.AZURE_SPEECH_KEY,
    AZURE_SPEECH_REGION: process.env.AZURE_SPEECH_REGION || 'eastus',

    // Bot Activity
    ACTIVITY: {
        name: 'ayudar a Ponsscito 🦆',
        type: 0 // Playing
    }
};

export default config;
