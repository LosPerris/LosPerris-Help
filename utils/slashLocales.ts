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

/** Pick Discord slash localized string for guild language (es/en from /language). */
export function pickLocalizedSlashText(
    lang: string,
    defaultText: string,
    localizations?: Record<string, string | null> | null
): string {
    if (!localizations) return defaultText;
    if (lang === 'es') {
        return localizations[LOCALE_ES_LATAM] || localizations[LOCALE_ES] || defaultText;
    }
    return localizations[LOCALE_EN] || defaultText;
}
