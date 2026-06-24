import { REST, Routes, ActivityType, Events, Client } from 'discord.js';
import config from '../config/config';
import db from '../config/database';
import { initGiveawaySystem } from '../utils/giveaways/giveawaySystem';
import pollSystem from '../utils/pollSystem';
import { initScheduler } from '../utils/schedulerSystem';

export default {
    name: Events.ClientReady,
    once: true,
    async execute(client: any) {
        console.log(`\n✅ Bot conectado como ${client.user?.tag}`);

        // Set bot presence
        client.user?.setActivity(config.ACTIVITY.name, {
            type: ActivityType.Playing
        });

        // Register slash commands
        const commands: any[] = [];
        client.slashCommands.forEach((cmd: any) => {
            if (cmd.data) {
                commands.push(cmd.data.toJSON());
            }
        });

        if (commands.length > 0 && client.user) {
            const rest = new REST({ version: '10' }).setToken(config.TOKEN);

            try {
                console.log(`🔄 Sincronizando ${commands.length} comandos slash...`);

                const data: any = await rest.put(
                    Routes.applicationCommands(client.user.id),
                    { body: commands }
                );

                console.log(`✅ Comandos slash sincronizados: ${data.length}`);
            } catch (error) {
                console.error('❌ Error sincronizando comandos:', error);
            }
        }

        // Start Giveaway System Loop
        initGiveawaySystem(client);

        // Start Poll System Loop
        pollSystem.initPollSystem(client);

        // Start Scheduler (temp roles + reminders)
        initScheduler(client);

        console.log(`\n📊 Estadísticas:`);
        console.log(`   Servidores: ${client.guilds.cache.size}`);
        console.log(`   Usuarios: ${client.users.cache.size}`);
        console.log(`   Comandos prefix: ${client.commands.size}`);
        console.log(`   Comandos slash: ${client.slashCommands.size}`);
        console.log(`\n🤖 Bot listo para usar!\n`);
    }
};
