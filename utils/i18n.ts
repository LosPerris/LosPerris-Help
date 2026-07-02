import fs from 'fs';
import path from 'path';
import db from '../config/database';
import i18next from 'i18next';

const supportedLanguages = ['es', 'en'];
const defaultLanguage = 'es';

// Cargar traducciones - detectar si estamos en dist/ o en desarrollo
const isCompiled = __dirname.includes('dist');
const translationsPath = isCompiled 
    ? path.join(__dirname, '../../translations')  // En dist/utils/i18n.js -> ../../translations
    : path.join(__dirname, '../translations');    // En desarrollo: utils/i18n.ts -> ../translations
const resources: Record<string, any> = {};

for (const lang of supportedLanguages) {
    const filePath = path.join(translationsPath, `${lang}.json`);
    if (fs.existsSync(filePath)) {
        resources[lang] = { translation: JSON.parse(fs.readFileSync(filePath, 'utf-8')) };
    }
}

// Inicializar i18next de forma síncrona para asegurar que esté listo
i18next.init({
    lng: defaultLanguage,
    fallbackLng: defaultLanguage,
    resources,
    interpolation: {
        escapeValue: false // Discord doesn't need HTML escaping
    },
    initImmediate: false, // Inicialización síncrona
    returnNull: false, // Devolver string vacío en lugar de null
    returnEmptyString: false, // No devolver string vacío si falta traducción
    fallbackNS: false, // Desactivar namespace fallback
    ns: ['translation'] // Namespace por defecto
});

// Verificar que las traducciones se cargaron correctamente
console.log('[i18n] Modo:', isCompiled ? 'compilado (dist)' : 'desarrollo');
console.log('[i18n] Ruta de traducciones:', translationsPath);
console.log('[i18n] Idiomas cargados:', Object.keys(resources));
console.log('[i18n] Idioma por defecto:', defaultLanguage);
console.log('[i18n] Traducción de prueba:', i18next.t('bot.name', { lng: 'es' }));

// Advertencia si no se cargaron traducciones
if (Object.keys(resources).length === 0) {
    console.error('[i18n] ERROR: No se cargaron traducciones. Verifica que los archivos JSON existan en:', translationsPath);
}

/**
 * Obtiene el idioma configurado para un servidor
 */
export async function getGuildLanguage(guildId: string | null | undefined): Promise<string> {
    // Si no hay guildId (DMs u otros casos), usar idioma por defecto
    if (!guildId) {
        return defaultLanguage;
    }
    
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
 * @param guildId ID del servidor (para obtener el idioma) - puede ser null/undefined para DMs
 * @param keyPath Ruta de la clave separada por puntos (ej: "commands.help.title")
 * @param replacements Objeto con reemplazos (ej: { user: "Juan" })
 */
export async function t(guildId: string | null | undefined, keyPath: string, replacements?: Record<string, any>): Promise<string> {
    const lang = await getGuildLanguage(guildId);
    const result = i18next.t(keyPath, { lng: lang, ...replacements });
    
    // Si i18next devuelve la clave (no encontró traducción), intentar con el idioma por defecto
    if (result === keyPath && lang !== defaultLanguage) {
        const fallbackResult = i18next.t(keyPath, { lng: defaultLanguage, ...replacements });
        if (fallbackResult !== keyPath) {
            return fallbackResult;
        }
    }
    
    return result;
}

/**
 * Obtiene un array de traducciones (para mensajes aleatorios, etc.)
 * @param guildId ID del servidor (para obtener el idioma)
 * @param keyPath Ruta de la clave separada por puntos (ej: "commands.greet.greetings")
 * @returns Array de strings
 */
export async function tArray(guildId: string | null | undefined, keyPath: string): Promise<string[]> {
    const lang = await getGuildLanguage(guildId);
    const result = i18next.t(keyPath, { lng: lang, returnObjects: true }) as string[] | any;

    if (Array.isArray(result)) {
        return result as string[];
    }

    // Si no es un array, intentar con el idioma por defecto
    if (lang !== defaultLanguage) {
        const fallbackResult = i18next.t(keyPath, { lng: defaultLanguage, returnObjects: true }) as string[] | any;
        if (Array.isArray(fallbackResult)) {
            return fallbackResult as string[];
        }
    }

    // Si todo falla, devolver array vacío
    console.warn(`[i18n] No se encontró array para la clave: ${keyPath}`);
    return [];
}

/**
 * Versión síncrona de t() que usa el idioma por defecto
 * Útil para contextos donde no tenemos guildId
 */
export function tSync(keyPath: string, lang: string = defaultLanguage, replacements?: Record<string, any>): string {
    const result = i18next.t(keyPath, { lng: lang, ...replacements });
    
    // Si i18next devuelve la clave (no encontró traducción), intentar con el idioma por defecto
    if (result === keyPath && lang !== defaultLanguage) {
        const fallbackResult = i18next.t(keyPath, { lng: defaultLanguage, ...replacements });
        if (fallbackResult !== keyPath) {
            return fallbackResult;
        }
    }
    
    return result;
}

/**
 * Obtiene el nombre del bot según el idioma
 */
export async function getBotName(guildId: string | null | undefined): Promise<string> {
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
    tArray,
    tSync,
    getGuildLanguage,
    setGuildLanguage,
    getBotName,
    getSupportedLanguages,
    languageNames,
    supportedLanguages,
    defaultLanguage
};
