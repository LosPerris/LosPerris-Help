const fs = require('fs');
const path = require('path');

module.exports = (client) => {
    const eventsPath = path.join(__dirname, '../events');

    if (!fs.existsSync(eventsPath)) return;

    console.log('🔄 Loading events...');

    const loadEvents = (dir) => {
        const files = fs.readdirSync(dir, { withFileTypes: true });

        for (const file of files) {
            const filePath = path.join(dir, file.name);

            if (file.isDirectory()) {
                loadEvents(filePath);
            } else if (file.name.endsWith('.js')) {
                try {
                    delete require.cache[require.resolve(filePath)];
                    const event = require(filePath);

                    // Use exported name or filename without extension
                    const eventName = event.name || file.name.split('.')[0];

                    if (event.once) {
                        client.once(eventName, (...args) => event.execute(...args, client));
                    } else {
                        client.on(eventName, (...args) => event.execute(...args, client));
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
