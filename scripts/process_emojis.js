const fs = require('fs');
const path = require('path');

const inputPath = path.join(__dirname, '../utils/voice/data/emojis_es.json');
const outputPath = path.join(__dirname, '../utils/voice/data/emojis_es_processed.json');

const data = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const annotations = data.annotations.annotations;
const emojiMap = {};

// Modificadores de piel y otros que no queremos como emojis individuales
const skipChars = new Set(['🏻', '🏼', '🏽', '🏾', '🏿', '♂', '♀', '🏳', '🏴', '🇦', '🇧', '🇨', '🇩', '🇪', '🇫', '🇬', '🇭', '🇮', '🇯', '🇰', '🇱', '🇲', '🇳', '🇴', '🇵', '🇶', '🇷', '🇸', '🇹', '🇺', '🇻', '🇼', '🇽', '🇾', '🇿']);

for (const [key, value] of Object.entries(annotations)) {
    if (!value.tts || !value.tts[0]) continue;

    if (skipChars.has(key) || key.length === 0) continue;

    const isEmoji = /[\u{1F000}-\u{1FFFF}]|[\u{2600}-\u{27BF}]|[\u{2000}-\u{206F}]|[\u{2300}-\u{23FF}]|[\u{2B00}-\u{2BFF}]|[\u{3000}-\u{303F}]|[\u{FE00}-\u{FE0F}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]/u.test(key);

    if (isEmoji || key.length > 1) {
        emojiMap[key] = value.tts[0];
    }
}

fs.writeFileSync(outputPath, JSON.stringify(emojiMap, null, 2));
console.log('✅ Procesados', Object.keys(emojiMap).length, 'emojis');
