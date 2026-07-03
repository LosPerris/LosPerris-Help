import * as fs from 'fs';
import * as path from 'path';

let emojiToText: Record<string, string> | null = null;
let emojiRegex: RegExp | null = null;

const isCompiled = __dirname.includes('dist');
const emojisPath = isCompiled
    ? path.join(__dirname, '../../../utils/voice/data/emojis_es_processed.json')
    : path.join(__dirname, 'data/emojis_es_processed.json');

const FALLBACK_EMOJIS: Record<string, string> = {
    '😊': 'cara sonriente con ojos sonrientes',
    '👍': 'pulgar arriba',
    '❤️': 'corazón rojo',
    '🔥': 'fuego',
    '😂': 'cara llorando de la risa',
    '🥰': 'cara sonriente con corazones',
    '😭': 'cara llorando fuerte',
    '🤔': 'cara pensando',
    '👏': 'manos aplaudiendo',
    '🎉': 'cañón de confeti',
    '💯': 'cien puntos',
    '✨': 'chispas',
};

function loadEmojiDictionary(): Record<string, string> {
    if (emojiToText) return emojiToText;

    try {
        const emojisData = fs.readFileSync(emojisPath, 'utf8');
        emojiToText = JSON.parse(emojisData) as Record<string, string>;
        console.log(`[emojiToText] Cargados ${Object.keys(emojiToText).length} emojis en español`);
    } catch (error) {
        console.error('[emojiToText] Error cargando emojis:', error);
        emojiToText = { ...FALLBACK_EMOJIS };
    }

    return emojiToText;
}

function getEmojiRegex(): RegExp {
    if (emojiRegex) return emojiRegex;

    emojiRegex = /\p{Extended_Pictographic}(\uFE0F|\uFE0E)?(\u200D\p{Extended_Pictographic}(\uFE0F|\uFE0E)?)*/gu;

    return emojiRegex;
}

function getDescription(dict: Record<string, string>, emoji: string): string | undefined {
    return dict[emoji]
        ?? dict[emoji.replace(/\uFE0F/g, '')]
        ?? dict[emoji + '\uFE0F'];
}

export function convertEmojisToText(text: string): string {
    if (!text || text.length === 0) return text;

    const dict = loadEmojiDictionary();
    const regex = getEmojiRegex();
    regex.lastIndex = 0;

    const result = text.replace(regex, (match) => {
        const description = getDescription(dict, match);
        return description ? ` ${description} ` : match;
    });

    return result.replace(/\s+/g, ' ').trim();
}

export function containsOnlyEmojis(text: string): boolean {
    if (!text || text.trim().length === 0) return false;

    const cleanText = text.replace(/\s/g, '');
    if (cleanText.length === 0) return false;

    const regex = getEmojiRegex();
    regex.lastIndex = 0;

    return cleanText.replace(regex, '').length === 0;
}

export function getEmojiDescription(emoji: string): string | undefined {
    return getDescription(loadEmojiDictionary(), emoji);
}

export function getEmojiCount(): number {
    return Object.keys(loadEmojiDictionary()).length;
}

export function preloadEmojis(): void {
    loadEmojiDictionary();
    getEmojiRegex();
    console.log(`[emojiToText] Listo (${getEmojiCount()} emojis en memoria)`);
}
