import fs from 'fs';
import path from 'path';
import { Collection } from 'discord.js';

export interface Command {
    data?: {
        name: string;
        [key: string]: any;
    };
    name?: string;
    [key: string]: any;
}

function loadCommands(dir: string, collection: Collection<string, Command>, isSlash = false) {
    if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir, { withFileTypes: true });

    for (const file of files) {
        const filePath = path.join(dir, file.name);

        if (file.isDirectory()) {
            loadCommands(filePath, collection, isSlash);
        } else if (file.name.endsWith('.js') || (process.env.NODE_ENV !== 'production' && file.name.endsWith('.ts'))) {
            try {
                // Limpiar caché para permitir recarga dinámica si fuera necesario
                delete require.cache[require.resolve(filePath)];
                let command = require(filePath);
                if (command.default) command = command.default;

                if (isSlash && command.data) {
                    collection.set(command.data.name, command);
                    console.log(`✅ Comando slash cargado: ${command.data.name}`);
                } else if (!isSlash && command.name) {
                    collection.set(command.name, command);
                    console.log(`✅ Comando de prefijo cargado: ${command.name}`);
                }
            } catch (error) {
                console.error(`❌ Error cargando ${file.name}:`, error);
            }
        }
    }
}

export default (client: any) => {
    const commandsPath = path.join(__dirname, '../commands');

    if (fs.existsSync(commandsPath)) {
        console.log('🔄 Cargando comandos...');
        // Carga de comandos Legacy (Prefijo)
        loadCommands(commandsPath, client.commands, false);
        // Carga de comandos modernos (Slash)
        loadCommands(commandsPath, client.slashCommands, true);
        console.log('✨ Comandos cargados.');
    } else {
        console.warn('⚠️ No se encontró el directorio de comandos.');
    }
};
