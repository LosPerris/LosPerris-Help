import { Client, Events, GatewayIntentBits, REST, Routes } from 'discord.js';
import config from '../config/config';
import fs from 'fs';
import path from 'path';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const commands: any[] = [];

function loadCommands(dir: string) {
    if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir, { withFileTypes: true });

    for (const file of files) {
        const filePath = path.join(dir, file.name);

        if (file.isDirectory()) {
            loadCommands(filePath);
        } else if (file.name.endsWith('.js') || file.name.endsWith('.ts')) {
            try {
                let command = require(filePath);
                if (command.default) command = command.default;

                // Solo comandos con SlashCommandBuilder (data)
                if (command.data && command.data.name) {
                    const exists = commands.find(c => c.name === command.data.name);
                    if (exists) {
                        console.error(`🚨 ALERTA: Nombre de comando duplicado encontrado: /${command.data.name} en el archivo ${file.name}`);
                    } else {
                        commands.push(command.data.toJSON());
                    }
                }
            } catch (error) {
                console.error(`❌ Error al cargar ${file.name}:`, error);
            }
        }
    }
}

client.once(Events.ClientReady, async () => {
    console.log(`🤖 Logged in as ${client.user?.tag}`);
    console.log('🔄 Iniciando actualización de comandos de aplicación (/) globales.');

    loadCommands(path.join(__dirname, '../commands'));

    const rest = new REST({ version: '10' }).setToken(config.TOKEN);

    try {
        await rest.put(
            Routes.applicationCommands(client.user!.id),
            { body: commands },
        );

        console.log(`✨ ¡Se registraron ${commands.length} comandos exitosamente en Discord!`);
    } catch (error) {
        console.error(error);
    }
    
    process.exit(0);
});

console.log('Iniciando script de Deploy...');
client.login(config.TOKEN).catch((err: any) => {
    console.error('❌ Error de login:', err);
    process.exit(1);
});
