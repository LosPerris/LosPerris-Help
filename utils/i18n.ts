import fs from 'fs';
import path from 'path';
import db from '../config/database';
import i18next from 'i18next';

const supportedLanguages = ['es', 'en'];
const defaultLanguage = 'es';

// Cargar traducciones
const translationsPath = path.join(__dirname, '../translations');
const resources: Record<string, any> = {};

for (const lang of supportedLanguages) {
    const filePath = path.join(translationsPath, `${lang}.json`);
    if (fs.existsSync(filePath)) {
        resources[lang] = { translation: JSON.parse(fs.readFileSync(filePath, 'utf-8')) };
    }
}

i18next.init({
    lng: defaultLanguage,
    fallbackLng: defaultLanguage,
    resources,
    interpolation: {
        escapeValue: false // Discord doesn't need HTML escaping
    }
});

/**
 * Obtiene el idioma configurado para un servidor
 */
export async function getGuildLanguage(guildId: string): Promise<string> {
    try {
        const lang = await db.getGuildConfig(guildId, 'guild_language');
        if (lang && supportedLanguages.includes(lang)) {
            return lang;
        }
    } catch (error) {
        console.error('Error getting guild language:', error);
    }
    return defaultLanguage;
}

/**
 * Establece el idioma para un servidor
 */
export async function setGuildLanguage(guildId: string, lang: string): Promise<boolean> {
    if (!supportedLanguages.includes(lang)) {
        return false;
    }
    try {
        await db.setGuildConfig(guildId, 'guild_language', lang);
        return true;
    } catch (error) {
        console.error('Error setting guild language:', error);
        return false;
    }
}

/**
 * Obtiene una traducción para una clave específica
 * @param guildId ID del servidor (para obtener el idioma)
 * @param keyPath Ruta de la clave separada por puntos (ej: "commands.help.title")
 * @param replacements Objeto con reemplazos (ej: { user: "Juan" })
 */
export async function t(guildId: string, keyPath: string, replacements?: Record<string, any>): Promise<string> {
    const lang = await getGuildLanguage(guildId);
    return i18next.t(keyPath, { lng: lang, ...replacements });
}

/**
 * Versión síncrona de t() que usa el idioma por defecto
 * Útil para contextos donde no tenemos guildId
 */
export function tSync(keyPath: string, lang: string = defaultLanguage, replacements?: Record<string, any>): string {
    return i18next.t(keyPath, { lng: lang, ...replacements });
}

/**
 * Obtiene el nombre del bot según el idioma
 */
export async function getBotName(guildId: string): Promise<string> {
    return t(guildId, 'bot.name');
}

/**
 * Lista de idiomas soportados
 */
export function getSupportedLanguages(): string[] {
    return [...supportedLanguages];
}

/**
 * Nombre del idioma en su propio idioma
 */
export const languageNames: Record<string, string> = {
    es: 'Español',
    en: 'English'
};

export default {
    t,
    tSync,
    getGuildLanguage,
    setGuildLanguage,
    getBotName,
    getSupportedLanguages,
    languageNames,
    supportedLanguages,
    defaultLanguage
};
