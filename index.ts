import { Client, GatewayIntentBits, Collection, Options, Partials } from 'discord.js';
import config from './config/config';
import { DashboardServer } from './utils/dashboard_server';

// Create Discord client with strict memory limits for 1GB VPS
const client: any = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ],
    partials: [Partials.Message, Partials.Channel],
    // Options is required to drastically limit what the discord.js library caches
    makeCache: Options.cacheWithLimits({
        ...Options.DefaultMakeCacheSettings,
        MessageManager: 25, // Only keep last 25 messages per channel
        PresenceManager: 0, // Never cache presences
        ReactionManager: 0,
        ReactionUserManager: 0,
        StageInstanceManager: 0,
        GuildScheduledEventManager: 0,
        GuildInviteManager: 0,
        GuildStickerManager: 0,
        AutoModerationRuleManager: 0,
        ThreadMemberManager: 0,
        ThreadManager: 10,
        GuildMemberManager: {
            maxSize: 50, // Keep at most 50 members per guild in cache
            keepOverLimit: member => member.id === client.user?.id, // Always keep bot itself
        },
        UserManager: 50 // Keep max 50 users in global cache
    }),
    sweepers: {
        ...Options.DefaultSweeperSettings,
        messages: {
            interval: 3600, // Sweep every hour
            lifetime: 3600, // Clear messages older than 1 hour
        },
        users: {
            interval: 3600,
            filter: () => user => user.id !== client.user?.id // Clear all except bot
        }
    }
});

// Collections for commands
client.commands = new Collection();
client.slashCommands = new Collection();
client.cooldowns = new Collection();

// Global Error Catchers (Anti-Crash)
process.on('unhandledRejection', (reason, promise) => {
    console.error('⚠️ [Anti-Crash] Unhandled Rejection:', reason);
});

process.on('uncaughtException', (err, origin) => {
    console.error('⚠️ [Anti-Crash] Uncaught Exception:', err, origin);
});

process.on('uncaughtExceptionMonitor', (err, origin) => {
    console.error('⚠️ [Anti-Crash] Uncaught Exception Monitor:', err, origin);
});

// Load handlers
import commandHandler from './handlers/commandHandler';
import eventHandler from './handlers/eventHandler';

// Initialize discord-logs
import logs from 'discord-logs';
logs(client);
import { clearAllSpamData } from './events/antiSpam';

commandHandler(client);
eventHandler(client);

// Iniciar el servidor TCP del Dashboard para intercomunicación
new DashboardServer(client);

// Login
client.login(config.TOKEN).catch((error: any) => {
    console.error('❌ Error logging in:', error);
    process.exit(1);
});

// Handle process termination
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down bot...');
    
    // Cleanup anti-spam
    clearAllSpamData();
    
    client.destroy();
    process.exit(0);
});
