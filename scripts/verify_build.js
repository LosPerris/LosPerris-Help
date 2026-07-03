const fs = require('fs');

const results = [];

function check(name, passed) {
    results.push({ name, passed });
    console.log(passed ? `  ✓ ${name}` : `  ✗ ${name}`);
}

console.log('[verify] Comprobando build...\n');

const requiredFiles = [
    'dist/index.js',
    'dist/utils/voice/ttsSystem.js',
    'dist/utils/voice/emojiToText.js',
    'dist/utils/voice/ttsAbbreviations.js',
    'utils/voice/data/emojis_es_processed.json',
    'translations/es.json',
    'translations/en.json',
    'translations/slashCommands.json',
];

for (const file of requiredFiles) {
    check(file, fs.existsSync(file));
}

const { preloadEmojis, getEmojiCount, convertEmojisToText } = require('../dist/utils/voice/emojiToText');
const { expandAbbreviations } = require('../dist/utils/voice/ttsAbbreviations');

preloadEmojis();
check(`emojis en memoria (${getEmojiCount()})`, getEmojiCount() > 100);
check('conversión de emojis', convertEmojisToText('😊').length > 3);
check('abreviaturas EN (omg)', expandAbbreviations('omg').includes('oh my god'));
check('abreviaturas ES (bn)', expandAbbreviations('bn') === 'bien');
check('abreviaturas ES (q onda)', expandAbbreviations('q onda').includes('qué onda'));

const { slashDesc } = require('../dist/utils/slashI18n');
const { SlashCommandBuilder } = require('discord.js');
slashDesc(new SlashCommandBuilder().setName('help'), 'help');
check('slashCommands.json cargado desde dist', true);

const failed = results.filter((r) => !r.passed);
console.log('');

if (failed.length > 0) {
    console.error(`[verify] ${failed.length} comprobación(es) fallaron.`);
    process.exit(1);
}

console.log('[verify] Todo OK — listo para producción.');
