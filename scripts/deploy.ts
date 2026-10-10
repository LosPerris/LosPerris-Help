import { Client, Events, GatewayIntentBits, REST, Routes } from 'discord.js';
import config from '../config/config';
import fs from 'fs';
import path from 'path';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

type LoadedCommand = {
    json: any;
    guildOnlyId?: string;
};

const loaded: LoadedCommand[] = [];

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

                if (command.data && command.data.name) {
                    const exists = loaded.find(c => c.json.name === command.data.name);
                    if (exists) {
                        console.error(`🚨 ALERTA: Nombre de comando duplicado encontrado: /${command.data.name} en el archivo ${file.name}`);
                    } else {
                        loaded.push({
                            json: command.data.toJSON(),
                            guildOnlyId: command.guildOnlyId || undefined
                        });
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
    console.log('🔄 Iniciando actualización de comandos de aplicación (/).');

    loadCommands(path.join(__dirname, '../commands'));

    const globalCommands = loaded.filter(c => !c.guildOnlyId).map(c => c.json);
    const guildOnly = loaded.filter(c => c.guildOnlyId);

    const rest = new REST({ version: '10' }).setToken(config.TOKEN);
    const appId = client.user!.id;

    try {
        await rest.put(Routes.applicationCommands(appId), { body: globalCommands });
        console.log(`✨ Se registraron ${globalCommands.length} comandos globales.`);

        const byGuild = new Map<string, any[]>();
        for (const cmd of guildOnly) {
            const list = byGuild.get(cmd.guildOnlyId!) || [];
            list.push(cmd.json);
            byGuild.set(cmd.guildOnlyId!, list);
        }

        for (const [guildId, body] of byGuild) {
            await rest.put(Routes.applicationGuildCommands(appId, guildId), { body });
            console.log(`✨ Se registraron ${body.length} comando(s) solo en el servidor ${guildId}: ${body.map((c: any) => c.name).join(', ')}`);
        }

        if (guildOnly.length === 0) {
            console.log('ℹ️ No hay comandos guild-only para registrar.');
        }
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
