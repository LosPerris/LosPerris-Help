/** Discord API locale keys for slash command localizations */
export const LOCALE_ES = 'es-ES';
export const LOCALE_ES_LATAM = 'es-419';
export const LOCALE_EN = 'en-US';

export function esEnLocalizations(es: string, en: string) {
    return {
        [LOCALE_ES]: es,
        [LOCALE_ES_LATAM]: es,
        [LOCALE_EN]: en
    };
}
