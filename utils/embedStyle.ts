import { EmbedBuilder, APIEmbedField } from 'discord.js';
import db from '../config/database';
import { applyTemplate } from './customMessages';

function coerceBool(raw: unknown, fallback: boolean): boolean {
    if (raw === null || raw === undefined || raw === '') return fallback;
    if (typeof raw === 'boolean') return raw;
    if (raw === 'true' || raw === 1 || raw === '1') return true;
    if (raw === 'false' || raw === 0 || raw === '0') return false;
    return fallback;
}

export type MessageStyle = {
    asEmbed: boolean;
    thumbnail: boolean;
    footerText: boolean;
    footerIcon: boolean;
    image: boolean;
    author: boolean;
    timestamp: boolean;
    /** `{{timestamp}}` / ISO; vacío + legacy boolean = ahora. */
    timestampValue?: string | null;
};

/** Fallback when Imagen is on but the server has no URL configured. */
const DEFAULT_STYLE_IMAGE = 'https://helpbot.losperris.dev/back.png';

/**
 * Imágenes por defecto del bot, disponibles en cualquier mensaje como `{{icon_*}}`.
 * Mantener en sync con el dashboard (`BUILTIN_ICON_URLS` en src/lib/messageVars.ts).
 */
export const BUILTIN_ICON_URLS: Record<string, string> = {
    icon_banner: DEFAULT_STYLE_IMAGE,
    icon_trophy: 'https://cdn-icons-png.flaticon.com/512/744/744922.png',
    icon_gift: 'https://cdn-icons-png.flaticon.com/512/4213/4213958.png',
    icon_default_avatar: 'https://cdn.discordapp.com/embed/avatars/0.png',
};

function isHttpUrl(raw: string): boolean {
    try {
        const url = new URL(raw.trim());
        return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
        return false;
    }
}

/**
 * URLs para `{{icon_*}}` (icon_server, icon_user, icon_moderator, icon_staff, icon_claimer,
 * icon_staff_role…). Cada tipo de mensaje rellena las suyas en `utils/messageContext.ts`.
 */
export type IconUrlVars = {
    icon_server?: string | null;
    icon_user?: string | null;
    icon_moderator?: string | null;
    [key: string]: string | null | undefined;
};

export function resolveMediaTemplateUrl(
    raw: string | null | undefined,
    vars?: Record<string, string | number>,
    icons?: IconUrlVars
): string | null {
    if (typeof raw !== 'string' || !raw.trim()) return null;
    const withIcons: Record<string, string | number> = { ...BUILTIN_ICON_URLS, ...(vars || {}) };
    for (const [key, value] of Object.entries(icons || {})) {
        withIcons[key] = value || '';
    }
    // alias corto
    if (withIcons.icon_mod === undefined) withIcons.icon_mod = withIcons.icon_moderator ?? '';
    // Cualquier {{icon_*}} sin valor en este contexto queda vacío (→ URL inválida → null)
    raw = raw.replace(/\{\{(icon_\w+)\}\}/g, (m, key: string) => (withIcons[key] === undefined ? '' : m));
    const filled = applyTemplate(raw.trim(), withIcons).trim();
    return filled && isHttpUrl(filled) ? filled : null;
}

/** Preferencias de formato por tipo (warn, ban, auto_ban_public, …). */
export async function getMessageStyle(guildId: string, prefix: string): Promise<MessageStyle> {
    const [
        asEmbedRaw,
        thumbRaw,
        thumbUrlRaw,
        footerTextRaw,
        footerIconRaw,
        imageRaw,
        imageUrlRaw,
        authorRaw,
        authorNameRaw,
        timestampRaw,
        timestampValueRaw,
        footerRaw,
        footerIconUrlRaw,
    ] = await Promise.all([
        db.getGuildConfig(guildId, `${prefix}_as_embed`),
        db.getGuildConfig(guildId, `${prefix}_thumbnail`),
        db.getGuildConfig(guildId, `${prefix}_thumbnail_url`),
        db.getGuildConfig(guildId, `${prefix}_footer_text`),
        db.getGuildConfig(guildId, `${prefix}_footer_icon`),
        db.getGuildConfig(guildId, `${prefix}_image`),
        db.getGuildConfig(guildId, `${prefix}_image_url`),
        db.getGuildConfig(guildId, `${prefix}_author`),
        db.getGuildConfig(guildId, `${prefix}_author_name`),
        db.getGuildConfig(guildId, `${prefix}_timestamp`),
        db.getGuildConfig(guildId, `${prefix}_timestamp_value`),
        db.getGuildConfig(guildId, `${prefix}_footer`),
        db.getGuildConfig(guildId, `${prefix}_footer_icon_url`),
    ]);

    // Regla del dashboard: un string guardado (aunque sea "") es lo que el usuario quiere;
    // "" = nada. Solo null/undefined (nunca configurado) usa el valor por defecto del bot.

    const thumbUrl = typeof thumbUrlRaw === 'string' ? thumbUrlRaw.trim() : '';
    // URL → on; sin URL + boolean legacy true → on (icono guild); boolean false → off
    const thumbnail = typeof thumbUrlRaw === 'string' ? Boolean(thumbUrl) : coerceBool(thumbRaw, true);

    const imageUrl = typeof imageUrlRaw === 'string' ? imageUrlRaw.trim() : '';
    const image = typeof imageUrlRaw === 'string' ? Boolean(imageUrl) : coerceBool(imageRaw, false);

    const authorName = typeof authorNameRaw === 'string' ? authorNameRaw.trim() : '';
    const author = typeof authorNameRaw === 'string' ? Boolean(authorName) : coerceBool(authorRaw, false);

    const timestampValue = typeof timestampValueRaw === 'string' ? timestampValueRaw.trim() : '';
    // {{timestamp}} / valor / boolean legacy
    const timestamp =
        Boolean(timestampValue) ||
        (timestampValueRaw == null && coerceBool(timestampRaw, prefix.startsWith('ticket_')));

    return {
        asEmbed: coerceBool(asEmbedRaw, true),
        thumbnail,
        footerText: typeof footerRaw === 'string' ? Boolean(footerRaw.trim()) : coerceBool(footerTextRaw, true),
        footerIcon:
            typeof footerIconUrlRaw === 'string' ? Boolean(footerIconUrlRaw.trim()) : coerceBool(footerIconRaw, true),
        image,
        author,
        timestamp,
        timestampValue: timestampValue || null,
    };
}

/**
 * Interpreta el campo Fecha del dashboard.
 * `false` = off; `true` = hora de envío; `Date` = fecha fija (ISO).
 */
export function resolveEmbedTimestamp(style: {
    timestamp?: boolean;
    timestampValue?: string | null;
}): false | true | Date {
    if (!style.timestamp) return false;
    const raw = typeof style.timestampValue === 'string' ? style.timestampValue.trim() : '';
    if (!raw || /^\{\{(timestamp|now|fecha)\}\}$/i.test(raw)) return true;
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? true : new Date(ms);
}

export function applyEmbedTimestamp(
    embed: EmbedBuilder,
    style: { timestamp?: boolean; timestampValue?: string | null }
): void {
    const resolved = resolveEmbedTimestamp(style);
    if (resolved === false) return;
    if (resolved === true) embed.setTimestamp();
    else embed.setTimestamp(resolved);
}

/**
 * Image priority:
 * 1) command attachment URL
 * 2) dashboard `{prefix}_image_url` (http o {{icon_*}})
 * 3) back.png si imagen on sin URL
 */
async function resolveStyleImageUrl(
    guildId: string,
    prefix: string,
    style: MessageStyle,
    commandImageUrl?: string | null,
    vars?: Record<string, string | number>,
    icons?: IconUrlVars
): Promise<string | null> {
    const command = typeof commandImageUrl === 'string' ? commandImageUrl.trim() : '';
    if (command && isHttpUrl(command)) return command;
    if (!style.image) return null;

    const configured = await db.getGuildConfig(guildId, `${prefix}_image_url`);
    // Guardado (aunque sea una variable sin valor) = eso o nada; sin configurar + imagen on = banner.
    if (typeof configured === 'string') return resolveMediaTemplateUrl(configured, vars, icons);
    return DEFAULT_STYLE_IMAGE;
}

/**
 * Thumbnail configurado en el dashboard (`{prefix}_thumbnail_url`).
 * Devuelve null si no hay URL o miniatura apagada: el llamador usa su miniatura por defecto.
 */
async function resolveStyleThumbnailUrl(
    guildId: string,
    prefix: string,
    style: MessageStyle,
    vars?: Record<string, string | number>,
    icons?: IconUrlVars
): Promise<string | null> {
    if (!style.thumbnail) return null;

    const configured = await db.getGuildConfig(guildId, `${prefix}_thumbnail_url`);
    // "" = sin miniatura (el llamador no debe poner la suya); null = miniatura por defecto del comando.
    if (typeof configured === 'string') return resolveMediaTemplateUrl(configured, vars, icons) ?? '';
    return null;
}

export type StyleFooter = { text: string; iconURL?: string };

async function getCustomFooterText(guildId: string, prefix: string): Promise<string | null> {
    const configured = await db.getGuildConfig(guildId, `${prefix}_footer`);
    // "" guardado = sin footer (no se usa el del bot)
    if (typeof configured === 'string') return configured.trim().slice(0, 2048);
    return null;
}

/** Footer custom del dashboard; vacío = fallback del bot. */
export async function resolveStyleFooterText(
    guildId: string,
    prefix: string,
    fallback: string,
    vars?: Record<string, string | number>
): Promise<string> {
    const custom = await getCustomFooterText(guildId, prefix);
    const text = custom ?? fallback; // "" = sin footer
    return vars ? applyTemplate(text, vars) : text;
}

/**
 * Footer final: el texto del dashboard gana sobre el del comando, y existe
 * aunque el comando no traiga footer propio.
 */
export async function withResolvedFooter(
    guildId: string,
    prefix: string,
    footer?: StyleFooter | null,
    defaultIconURL?: string | null,
    vars?: Record<string, string | number>
): Promise<StyleFooter | undefined> {
    const custom = await getCustomFooterText(guildId, prefix);
    const iconURL = footer?.iconURL ?? defaultIconURL ?? undefined;
    if (custom !== null) return custom ? { text: vars ? applyTemplate(custom, vars) : custom, iconURL } : undefined;
    if (!footer) return undefined;
    // El footer por defecto del comando es una plantilla (p. ej. «Moderador: {{moderator_tag}}»),
    // igual que la que muestra el dashboard.
    return { text: vars ? applyTemplate(footer.text, vars) : footer.text, iconURL };
}

export type ResolvedStyle = {
    style: MessageStyle;
    imageUrl: string | null;
    thumbnailUrl: string | null;
    footer: StyleFooter | undefined;
};

/** Estilo + imagen + thumbnail + footer de un prefijo en una sola llamada. */
export async function resolveStyle(
    guildId: string,
    prefix: string,
    opts: {
        imageUrl?: string | null;
        footer?: StyleFooter | null;
        footerIconURL?: string | null;
        keepFooter?: boolean;
        vars?: Record<string, string | number>;
        icons?: IconUrlVars;
        guildIconURL?: string | null;
    } = {}
): Promise<ResolvedStyle> {
    // Se conservan todos los {{icon_*}} del contexto (staff, claimer, staff_role…), no solo los tres básicos.
    const icons: IconUrlVars = {
        ...(opts.icons || {}),
        icon_server: opts.icons?.icon_server ?? opts.guildIconURL ?? null,
    };
    const style = await getMessageStyle(guildId, prefix);
    const [imageUrl, thumbnailUrl, footer] = await Promise.all([
        resolveStyleImageUrl(guildId, prefix, style, opts.imageUrl, opts.vars, icons),
        resolveStyleThumbnailUrl(guildId, prefix, style, opts.vars, icons),
        opts.keepFooter
            ? Promise.resolve(opts.footer ?? undefined)
            : withResolvedFooter(guildId, prefix, opts.footer, opts.footerIconURL, opts.vars),
    ]);
    return { style, imageUrl, thumbnailUrl, footer };
}

export function withOptionalThumbnail(
    embed: EmbedBuilder,
    url: string | null | undefined,
    enabled: boolean
): EmbedBuilder {
    if (enabled && url) embed.setThumbnail(url);
    return embed;
}

type SendOpts = {
    asEmbed: boolean;
    thumbnail: boolean;
    thumbnailUrl?: string | null;
    imageUrl?: string | null;
    title?: string;
    description: string;
    color: number;
    fields?: APIEmbedField[];
    footer?: { text: string; iconURL?: string };
    /** Si el mensaje trae footer: mostrar el texto. Por defecto sí. */
    footerText?: boolean;
    /** Si el mensaje trae footer: mostrar el icono. Por defecto sí. */
    footerIcon?: boolean;
    timestamp?: boolean;
    timestampValue?: string | null;
    author?: boolean;
    authorName?: string;
    authorIconURL?: string | null;
    authorURL?: string;
};

export async function resolveAuthorOpts(
    guildId: string,
    prefix: string,
    style: MessageStyle,
    fallbackName: string,
    iconURL?: string | null,
    vars?: Record<string, string | number>,
    icons?: IconUrlVars
) {
    if (!style.author) {
        return {
            author: false as const,
            timestamp: style.timestamp,
            timestampValue: style.timestampValue,
        };
    }
    const [raw, rawUrl, rawIcon, authorOnRaw] = await Promise.all([
        db.getGuildConfig(guildId, `${prefix}_author_name`),
        db.getGuildConfig(guildId, `${prefix}_author_url`),
        db.getGuildConfig(guildId, `${prefix}_author_icon_url`),
        db.getGuildConfig(guildId, `${prefix}_author`),
    ]);
    // Sin configurar: solo los configs antiguos con autor activado usan el icono del servidor;
    // en el resto el icono por defecto es ninguno (igual que el dashboard).
    const rawName = typeof raw === 'string' ? raw.trim() : fallbackName;
    const name = (vars ? applyTemplate(rawName, vars) : rawName).trim().slice(0, 256);
    const authorUrl =
        typeof rawUrl === 'string' && rawUrl.trim() && isHttpUrl(rawUrl.trim()) ? rawUrl.trim() : undefined;
    // Icono guardado ("" incluido) = ese o ninguno; sin configurar = icono por defecto.
    const resolvedIcon =
        typeof rawIcon === 'string'
            ? resolveMediaTemplateUrl(rawIcon, vars, icons) || undefined
            : coerceBool(authorOnRaw, false)
              ? iconURL || icons?.icon_server || undefined
              : undefined;
    return {
        author: true as const,
        authorName: name,
        authorIconURL: resolvedIcon || undefined,
        authorURL: authorUrl,
        timestamp: style.timestamp,
        timestampValue: style.timestampValue,
    };
}

/** Icono del footer desde dashboard (`{{icon_*}}` o http). */
export async function resolveStyleFooterIconUrl(
    guildId: string,
    prefix: string,
    fallback?: string | null,
    vars?: Record<string, string | number>,
    icons?: IconUrlVars
): Promise<string | undefined> {
    const configured = await db.getGuildConfig(guildId, `${prefix}_footer_icon_url`);
    // Guardado ("" incluido) = ese icono o ninguno; sin configurar = icono por defecto del mensaje.
    if (typeof configured === 'string') return resolveMediaTemplateUrl(configured, vars, icons) || undefined;
    return fallback || icons?.icon_server || undefined;
}

/**
 * Menciones permitidas en mensajes con plantilla: usuarios y roles sí, @everyone/@here nunca
 * (un {{reason}}, asunto o nombre con «@everyone» no debe avisar a todo el servidor).
 */
export const SAFE_MENTIONS = { parse: ['users', 'roles'] as ('users' | 'roles')[] };

export type StyledPayload = {
    content?: string;
    embeds: EmbedBuilder[];
    allowedMentions: typeof SAFE_MENTIONS;
};

/** Construye el mensaje (embed o texto plano) según preferencias del servidor, sin enviarlo. */
export function buildStyledPayload(opts: SendOpts): StyledPayload | null {
    if (!opts.asEmbed) {
        const lines: string[] = [];
        if (opts.title?.trim()) lines.push(`**${opts.title.trim()}**`);
        if (opts.description?.trim()) lines.push(opts.description.trim());
        if (opts.fields?.length) {
            for (const f of opts.fields) {
                if (!f.name || f.name === '\u200b') continue;
                lines.push(`**${f.name}:** ${f.value}`);
            }
        }
        const content = lines.join('\n').slice(0, 2000);
        if (!content) return null;
        return { content, embeds: [], allowedMentions: SAFE_MENTIONS };
    }

    const embed = new EmbedBuilder().setColor(opts.color);
    if (opts.description?.trim()) embed.setDescription(opts.description.slice(0, 4096));
    if (opts.title?.trim()) embed.setTitle(opts.title.trim().slice(0, 256));
    if (opts.fields?.length) embed.addFields(opts.fields);
    if (opts.footer) {
        // Discord: footer.text es obligatorio (1–2048 tras recortar espacios) y el icono solo se
        // muestra junto al texto. Sin texto no hay footer (antes un texto vacío hacía fallar el envío).
        const showText = opts.footerText !== false;
        const showIcon = opts.footerIcon !== false;
        const text = showText ? (opts.footer.text || '').trim().slice(0, 2048) : '';
        if (text) {
            embed.setFooter({
                text,
                iconURL: showIcon ? opts.footer.iconURL : undefined,
            });
        }
    }
    applyEmbedTimestamp(embed, opts);
    if (opts.author && opts.authorName?.trim()) {
        embed.setAuthor({
            name: opts.authorName.trim().slice(0, 256),
            iconURL: opts.authorIconURL || undefined,
            url: opts.authorURL || undefined,
        });
    }
    withOptionalThumbnail(embed, opts.thumbnailUrl, opts.thumbnail);
    if (opts.imageUrl) embed.setImage(opts.imageUrl);
    // Discord rechaza un embed vacío: si el usuario vació todo, se manda con un espacio invisible.
    const d = embed.data;
    if (!d.title && !d.description && !d.fields?.length && !d.footer && !d.author && !d.image && !d.thumbnail) {
        embed.setDescription('\u200b');
    }

    return { embeds: [embed], allowedMentions: SAFE_MENTIONS };
}
