const fs = require('fs');
const path = require('path');

function loadCommands(dir, collection, isSlash = false) {
    const files = fs.readdirSync(dir, { withFileTypes: true });

    for (const file of files) {
        const filePath = path.join(dir, file.name);

        if (file.isDirectory()) {
            loadCommands(filePath, collection, isSlash);
        } else if (file.name.endsWith('.js')) {
            try {
                // Clear cache to allow reloading
                delete require.cache[require.resolve(filePath)];
                const command = require(filePath);

                if (isSlash && command.data) {
                    collection.set(command.data.name, command);
                    console.log(`✅ Loaded slash command: ${command.data.name}`);
                } else if (!isSlash && command.name) {
                    collection.set(command.name, command);
                    console.log(`✅ Loaded prefix command: ${command.name}`);
                }
            } catch (error) {
                console.error(`❌ Error loading ${file.name}:`, error);
            }
        }
    }
}

module.exports = (client) => {
    const commandsPath = path.join(__dirname, '../commands');

    if (fs.existsSync(commandsPath)) {
        console.log('🔄 Loading commands...');
        loadCommands(commandsPath, client.commands, false);
        loadCommands(commandsPath, client.slashCommands, true);
        console.log('✨ Commands loaded.');
    } else {
        console.warn('⚠️ No commands directory found.');
    }
};
