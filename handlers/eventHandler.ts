import fs from 'fs';
import path from 'path';

export default (client: any) => {
    const eventsPath = path.join(__dirname, '../events');

    if (!fs.existsSync(eventsPath)) return;

    console.log('🔄 Loading events...');

    const loadEvents = (dir: string) => {
        const files = fs.readdirSync(dir, { withFileTypes: true });

        for (const file of files) {
            const filePath = path.join(dir, file.name);

            if (file.isDirectory()) {
                loadEvents(filePath);
            } else if (file.name.endsWith('.js') || file.name.endsWith('.ts')) {
                try {
                    delete require.cache[require.resolve(filePath)];
                    let event = require(filePath);
                    if (event.default) event = event.default;

                    // Use exported name or filename without extension
                    const eventName = event.name || file.name.split('.')[0];

                    if (event.once) {
                        client.once(eventName, (...args: any[]) => event.execute(...args, client));
                    } else {
                        client.on(eventName, (...args: any[]) => event.execute(...args, client));
                    }

                    console.log(`✅ Loaded event: ${eventName}`);
                } catch (error) {
                    console.error(`❌ Error loading event ${file.name}:`, error);
                }
            }
        }
    };

    loadEvents(eventsPath);
    console.log('✨ Events loaded.');
};
