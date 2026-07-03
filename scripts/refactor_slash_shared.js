/**
 * One-off helper: adds _shared labels and $label refs to slashCommands.json
 */
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '../translations/slashCommands.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));

const SHARED = {
    usuario: { es: 'usuario', en: 'user' },
    razon: { es: 'razon', en: 'reason' },
    motivo: { es: 'motivo', en: 'reason' },
    cantidad: { es: 'cantidad', en: 'amount' },
    duracion: { es: 'duracion', en: 'duration' },
    moderador: { es: 'moderador', en: 'moderator' },
    rol: { es: 'rol', en: 'role' },
    canal: { es: 'canal', en: 'channel' },
    channel: { es: 'canal', en: 'channel' },
    id: { es: 'id', en: 'id' },
    idioma: { es: 'idioma', en: 'language' },
    texto: { es: 'texto', en: 'text' },
    text: { es: 'texto', en: 'text' },
    voice: { es: 'voz', en: 'voice' },
    voz: { es: 'voz', en: 'voice' },
    nickname: { es: 'apodo', en: 'nickname' },
    apodo: { es: 'apodo', en: 'nickname' },
    pregunta: { es: 'pregunta', en: 'question' },
    opciones: { es: 'opciones', en: 'options' },
    mensaje: { es: 'mensaje', en: 'message' },
    url: { es: 'url', en: 'url' },
    archivo: { es: 'archivo', en: 'file' },
    longitud: { es: 'longitud', en: 'length' },
    proveedor: { es: 'proveedor', en: 'provider' },
    userid: { es: 'userid', en: 'userid' },
    miembro: { es: 'miembro', en: 'member' },
    ticket_id: { es: 'ticket_id', en: 'ticket_id' },
    tiempo: { es: 'tiempo', en: 'time' },
    ganadores: { es: 'ganadores', en: 'winners' },
    premio: { es: 'premio', en: 'prize' },
    rol_requerido: { es: 'rol_requerido', en: 'required_role' },
    rol_remover: { es: 'rol_remover', en: 'remove_role' },
    rol_staff1: { es: 'rol_staff1', en: 'staff_role1' },
    rol_staff2: { es: 'rol_staff2', en: 'staff_role2' },
    canal_logs: { es: 'canal_logs', en: 'logs_channel' },
    color_embed: { es: 'color_embed', en: 'embed_color' },
    pedir_valoracion: { es: 'pedir_valoracion', en: 'ask_rating' },
    tipo: { es: 'tipo', en: 'type' }
};

function labelMatchesShared(label, key) {
    const shared = SHARED[key];
    if (!shared || !label) return false;
    return label.es === shared.es && label.en === shared.en;
}

function refactorOptions(options) {
    if (!options) return;
    for (const [key, opt] of Object.entries(options)) {
        if (opt.label && labelMatchesShared(opt.label, key)) {
            opt.$label = key;
            delete opt.label;
        }
    }
}

function refactorSubcommands(subcommands) {
    if (!subcommands) return;
    for (const sub of Object.values(subcommands)) {
        if (sub.label) {
            for (const [sharedKey, sharedVal] of Object.entries(SHARED)) {
                if (sub.label.es === sharedVal.es && sub.label.en === sharedVal.en) {
                    sub.$label = sharedKey;
                    delete sub.label;
                    break;
                }
            }
        }
        refactorOptions(sub.options);
    }
}

for (const [cmdKey, cmd] of Object.entries(data)) {
    if (cmdKey === '_shared') continue;
    refactorOptions(cmd.options);
    refactorSubcommands(cmd.subcommands);
}

data._shared = SHARED;

// Choice localizations
data.confesar = data.confesar || {};
data.confesar.choices = {
    tipo: {
        anonimo: {
            es: '🕵️ Anónima (No se mostrará tu nombre)',
            en: '🕵️ Anonymous (your name will be hidden)'
        },
        publico: {
            es: '🗣️ Pública (Se mostrará tu nombre)',
            en: '🗣️ Public (your name will be shown)'
        }
    }
};

data.verificacion_setup = data.verificacion_setup || {};
data.verificacion_setup.choices = {
    proveedor: {
        cloudflare: {
            es: 'Cloudflare Turnstile (Recomendado)',
            en: 'Cloudflare Turnstile (Recommended)'
        },
        google: {
            es: 'Google reCAPTCHA v2',
            en: 'Google reCAPTCHA v2'
        }
    }
};

// Shared giveaway id description
const giveawayIdDesc = {
    es: 'ID del mensaje del sorteo',
    en: 'Giveaway message ID'
};
if (data.giveaway?.subcommands?.end?.options?.id) {
    data.giveaway.subcommands.end.options.id.description = giveawayIdDesc;
}
if (data.giveaway?.subcommands?.reroll?.options?.id) {
    data.giveaway.subcommands.reroll.options.id.description = giveawayIdDesc;
}
if (data.giveaway?.subcommands?.end?.options?.id?.$label === 'id') {
    // keep $label for id
}

fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
console.log('slashCommands.json updated with _shared, $label refs, and choices');
