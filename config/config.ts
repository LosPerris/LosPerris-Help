import dotenv from 'dotenv';
import { Colors } from '../utils/colors';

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

// Alias de colores para compatibilidad
export const COLOR_GENERAL = Colors.GENERAL;
export const COLOR_THEME = '#b1443f';

export const config = {
    // Bot Configuration
    TOKEN: process.env.DISCORD_TOKEN as string,
    PREFIX: process.env.PREFIX || '%',
    /** Vacío si no hay OWNER_ID (forks seguros: nadie es owner por defecto). */
    OWNER_ID: (process.env.OWNER_ID || '').trim(),
    BOT_NAME: process.env.BOT_NAME || 'LosPerris Help',
    /** Web dashboard base URL (no trailing slash). */
    DASHBOARD_URL: (process.env.DASHBOARD_URL || 'https://helpbot.losperris.dev').replace(/\/$/, ''),

    // Colores (alias para compatibilidad)
    COLOR_GENERAL: Colors.GENERAL,
    COLOR_THEME: '#b1443f', // Hex string para APIs que lo necesiten

    // External APIs
    API_COOKIE: process.env.API_COOKIE,
    VIRUSTOTAL_KEY: process.env.VIRUSTOTAL_KEY,

    // Azure TTS
    AZURE_SPEECH_KEY: process.env.AZURE_SPEECH_KEY,
    AZURE_SPEECH_REGION: process.env.AZURE_SPEECH_REGION || 'eastus',

    // Bot Activity
    ACTIVITY: {
        name: process.env.ACTIVITY_NAME || 'LosPerris Help',
        type: 0 // Playing
    },

    // Moderation
    AUTO_BAN_THRESHOLD: parseInt(process.env.AUTO_BAN_THRESHOLD || '3', 10),
    PURGE_LIMIT: parseInt(process.env.PURGE_LIMIT || '100', 10),

    // Anti-Spam
    ANTISPAM_ENABLED: process.env.ANTISPAM_ENABLED !== 'false',
    ANTISPAM_MSG_LIMIT: parseInt(process.env.ANTISPAM_MSG_LIMIT || '5', 10),       // Mensajes máximos
    ANTISPAM_WINDOW_MS: parseInt(process.env.ANTISPAM_WINDOW_MS || '3000', 10),     // Ventana de tiempo (3 seg)
    ANTISPAM_WARN_THRESHOLD: parseInt(process.env.ANTISPAM_WARN_THRESHOLD || '3', 10), // Warns antes de mute
    ANTISPAM_MUTE_DURATION: parseInt(process.env.ANTISPAM_MUTE_DURATION || '300000', 10), // 5 min mute

    // System Timings (in milliseconds)
    LOG_BATCH_DELAY: parseInt(process.env.LOG_BATCH_DELAY || '3000', 10),
    GIVEAWAY_CHECK_INTERVAL: parseInt(process.env.GIVEAWAY_CHECK_INTERVAL || '30000', 10),
    POLL_CHECK_INTERVAL: parseInt(process.env.POLL_CHECK_INTERVAL || '300000', 10),
    VERIFICATION_CLEANUP_INTERVAL: parseInt(process.env.VERIFICATION_CLEANUP_INTERVAL || '300000', 10),
    VOICE_COOLDOWN: parseInt(process.env.VOICE_COOLDOWN || '5000', 10),
    CAPTCHA_SESSION_TTL: parseInt(process.env.CAPTCHA_SESSION_TTL || '900000', 10),
    CACHE_TTL: parseInt(process.env.CACHE_TTL || '300000', 10),
    OLD_DATA_RETENTION: parseInt(process.env.OLD_DATA_RETENTION || '172800000', 10), // 48 hours in ms
};

export default config;