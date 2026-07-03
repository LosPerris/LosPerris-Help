/**
 * Abreviaturas que el TTS deletrea mal o no entiende.
 * Cada entrada es una pieza suelta: bn→bien, q→qué, etc.
 * Así funcionan solas ("bn") o en frase ("bn vdd", "q onda", "x favor").
 */

const ABBREVIATIONS: Record<string, string> = {
    // Inglés (Discord)
    omg: 'oh my god',
    omfg: 'oh my god',
    wtf: 'watafuck',
    stfu: 'shut the fuck up',
    tf: 'the fuck',
    brb: 'be right back',
    afk: 'away from keyboard',
    gg: 'good game',
    wp: 'well played',
    gl: 'good luck',
    hf: 'have fun',
    ty: 'thank you',
    thx: 'thanks',
    pls: 'please',
    plz: 'please',
    np: 'no problem',
    idk: "I don't know",
    idc: "I don't care",
    tbh: 'to be honest',
    ngl: 'not gonna lie',
    imo: 'in my opinion',
    imho: 'in my humble opinion',
    btw: 'by the way',
    rn: 'right now',
    smh: 'shaking my head',
    ffs: 'for fucks sake',
    ftw: 'for the win',
    irl: 'in real life',
    dm: 'direct message',
    nvm: 'never mind',
    asap: 'as soon as possible',
    fyi: 'for your information',
    pov: 'point of view',
    tbf: 'to be fair',
    istg: 'I swear to god',
    wyd: 'what are you doing',
    hbu: 'how about you',
    hmu: 'hit me up',
    ttyl: 'talk to you later',
    gtg: 'got to go',
    g2g: 'got to go',
    bff: 'best friend forever',
    lmk: 'let me know',
    jk: 'just kidding',
    ikr: 'I know right',
    omw: 'on my way',
    otw: 'on the way',
    atm: 'at the moment',
    smth: 'something',
    dw: "don't worry",
    wya: 'where you at',
    msg: 'message',
    vc: 'voice channel',
    tldr: "too long didn't read",
    nsfw: 'not safe for work',

    // Español (chat latino) — piezas sueltas
    ig: 'instagram',
    nmms: 'no mames',
    ntc: 'no te creas',
    xq: 'porque',
    pq: 'por qué',
    tmb: 'también',
    msj: 'mensaje',
    vdd: 'verdad',
    dnd: 'dónde',
    bbs: 'bebé',
    tb: 'también',
    bn: 'bien',
    bb: 'bebé',
    q: 'qué',
    k: 'qué',
    x: 'por',
};

const keys = Object.keys(ABBREVIATIONS).sort((a, b) => b.length - a.length);
const pattern = keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const abbreviationRegex = new RegExp(`(?<![\\w@])(${pattern})(?![\\w])`, 'gi');

/**
 * Expande abreviaturas que el TTS no puede leer bien.
 */
export function expandAbbreviations(text: string): string {
    if (!text) return text;

    return text.replace(abbreviationRegex, (match) => ABBREVIATIONS[match.toLowerCase()] ?? match);
}
