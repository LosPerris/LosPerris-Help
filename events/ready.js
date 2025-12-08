const { REST, Routes, ActivityType, Events } = require('discord.js');
const config = require('../config/config');
const db = require('../config/database');
const { initGiveawaySystem } = require('../utils/giveaways/giveawaySystem');
const { initPollSystem } = require('../utils/pollSystem');

module.exports = {
    name: Events.ClientReady,
    once: true,
    async execute(client) {
        console.log(`\n✅ Bot conectado como ${client.user.tag}`);

        // Set bot presence
        client.user.setActivity(config.ACTIVITY.name, {
            type: ActivityType.Playing
        });

        // Register slash commands
        const commands = [];
        client.slashCommands.forEach(cmd => {
            if (cmd.data) {
                commands.push(cmd.data.toJSON());
            }
        });

        if (commands.length > 0) {
            const rest = new REST({ version: '10' }).setToken(config.TOKEN);

            try {
                console.log(`🔄 Sincronizando ${commands.length} comandos slash...`);

                const data = await rest.put(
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
        initPollSystem(client);

        console.log(`\n📊 Estadísticas:`);
        console.log(`   Servidores: ${client.guilds.cache.size}`);
        console.log(`   Usuarios: ${client.users.cache.size}`);
        console.log(`   Comandos prefix: ${client.commands.size}`);
        console.log(`   Comandos slash: ${client.slashCommands.size}`);
        console.log(`\n🤖 Bot listo para usar!\n`);
    }
};
