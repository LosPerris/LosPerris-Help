import { ActivityType, Events } from 'discord.js';
import config from '../config/config';
import { initGiveawaySystem } from '../utils/giveaways/giveawaySystem';
import pollSystem from '../utils/polls/pollSystem';
import { initScheduler } from '../utils/schedulerSystem';
import { initVerificationSystem } from '../utils/verification/verificationSystem';

export default {
    name: Events.ClientReady,
    once: true,
    async execute(client: any) {
        console.log(`\n✅ Bot conectado como ${client.user?.tag}`);

        // Set bot presence
        client.user?.setActivity(config.ACTIVITY.name, {
            type: ActivityType.Listening
        });

        // Initialize background tasks
        initGiveawaySystem(client);
        pollSystem.initPollSystem(client);
        initScheduler(client);
        initVerificationSystem();

        console.log(`\n📊 Estadísticas:`);
        console.log(`   Servidores: ${client.guilds.cache.size}`);
        console.log(`   Usuarios: ${client.guilds.cache.reduce((acc: number, guild: any) => acc + guild.memberCount, 0)}`);
        console.log(`   Comandos prefix: ${client.commands.size}`);
        console.log(`   Comandos slash: ${client.slashCommands.size}`);
        console.log(`\n🚀 Bot 100% optimizado y listo para usar!\n`);
    }
};
s.size}`);
        console.log(`   Comandos slash: ${client.slashCommands.size}`);
        console.log(`\n🚀 Bot 100% optimizado y listo para usar!\n`);
    }
};
