import fs from 'fs';
import path from 'path';

export default (client: any) => {
    const eventsPath = path.join(__dirname, '../events');

    if (!fs.existsSync(eventsPath)) return;

    console.log('🔄 Cargando eventos...');

    const loadEvents = (dir: string) => {
        const files = fs.readdirSync(dir, { withFileTypes: true });

        for (const file of files) {
            const filePath = path.join(dir, file.name);

            if (file.isDirectory()) {
                loadEvents(filePath);
            } else if (file.name.endsWith('.js') || file.name.endsWith('.ts')) {
                try {
                    // Limpiar caché para permitir recarga dinámica si fuera necesario
                    delete require.cache[require.resolve(filePath)];
                    let event = require(filePath);
                    if (event.default) event = event.default;

                    // Usar el nombre exportado o el nombre del archivo sin la extensión
                    const eventName = event.name || file.name.split('.')[0];

                    if (event.once) {
                        client.once(eventName, (...args: any[]) => event.execute(client, ...args));
                    } else {
                        client.on(eventName, (...args: any[]) => event.execute(client, ...args));
                    }

                    console.log(`✅ Evento cargado: ${eventName}`);
                } catch (error) {
                    console.error(`❌ Error cargando el evento ${file.name}:`, error);
                }
            }
        }
    };

    loadEvents(eventsPath);
    console.log('✨ Eventos cargados.');
};
