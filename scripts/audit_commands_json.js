/**
 * Load all compiled commands and call data.toJSON() — catches slashI18n runtime errors.
 */
const fs = require('fs');
const path = require('path');

const commandsDir = path.join(__dirname, '../dist/commands');
const errors = [];
const names = [];

function loadCommands(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) loadCommands(p);
        else if (entry.name.endsWith('.js')) {
            try {
                let cmd = require(p);
                if (cmd.default) cmd = cmd.default;
                if (!cmd.data?.toJSON) continue;
                const json = cmd.data.toJSON();
                if (names.includes(json.name)) {
                    errors.push(`Duplicate command name: ${json.name} (${p})`);
                }
                names.push(json.name);
            } catch (e) {
                errors.push(`${entry.name}: ${e.message}`);
            }
        }
    }
}

loadCommands(commandsDir);

console.log(`Loaded ${names.length} slash commands from dist/commands`);
if (errors.length) {
    console.error('FAILURES:');
    errors.forEach((e) => console.error(' ✗', e));
    process.exit(1);
}
console.log('✓ All commands serialize to JSON OK');
console.log('Names:', names.sort().join(', '));
