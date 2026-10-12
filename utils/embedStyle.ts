import { EmbedBuilder, APIEmbedField } from 'discord.js';
import db from '../config/database';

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
};

/** Fallback when Imagen is on but the server has no URL configured. */
const DEFAULT_STYLE_IMAGE = 'https://helpbot.losperris.dev/back.png';

function isHttpUrl(raw: string): boolean {
    try {
        const url = new URL(raw.trim());
        return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
        return false;
    }
}

/** Preferencias de formato por tipo (warn, ban, auto_ban_public, …). */
export async function getMessageStyle(guildId: string, prefix: string): Promise<MessageStyle> {
    const [asEmbedRaw, thumbRaw, footerTextRaw, footerIconRaw, imageRaw, authorRaw, timestampRaw] = await Promise.all([
        db.getGuildConfig(guildId, `${prefix}_as_embed`),
        db.getGuildConfig(guildId, `${prefix}_thumbnail`),
        db.getGuildConfig(guildId, `${prefix}_footer_text`),
        db.getGuildConfig(guildId, `${prefix}_footer_icon`),
        db.getGuildConfig(guildId, `${prefix}_image`),
        db.getGuildConfig(guildId, `${prefix}_author`),
        db.getGuildConfig(guildId, `${prefix}_timestamp`),
    ]);
    return {
        asEmbed: coerceBool(asEmbedRaw, true),
        thumbnail: coerceBool(thumbRaw, true),
        footerText: coerceBool(footerTextRaw, true),
        footerIcon: coerceBool(footerIconRaw, true),
        image: coerceBool(imageRaw, false),
        author: coerceBool(authorRaw, false),
        timestamp: coerceBool(timestampRaw, prefix.startsWith('ticket_')),
    };
}

/**
 * Image priority:
 * 1) command attachment URL
 * 2) dashboard-configured `{prefix}_image_url`
 * 3) back.png fallback when Imagen is enabled
 * If Imagen is off and there is no command image → null.
 */
export async function resolveStyleImageUrl(
    guildId: string,
    prefix: string,
    commandImageUrl?: string | null
): Promise<string | null> {
    const command = typeof commandImageUrl === 'string' ? commandImageUrl.trim() : '';
    if (command && isHttpUrl(command)) return command;

    const style = await getMessageStyle(guildId, prefix);
    if (!style.image) return null;

    const configured = await db.getGuildConfig(guildId, `${prefix}_image_url`);
    if (typeof configured === 'string' && isHttpUrl(configured)) return configured.trim();

    return DEFAULT_STYLE_IMAGE;
}

export type StyleFooter = { text: string; iconURL?: string };

async function getCustomFooterText(guildId: string, prefix: string): Promise<string | null> {
    const configured = await db.getGuildConfig(guildId, `${prefix}_footer`);
    if (typeof configured === 'string' && configured.trim()) return configured.trim().slice(0, 2048);
    return null;
}

/** Footer custom del dashboard; vacío = fallback del bot. */
export async function resolveStyleFooterText(
    guildId: string,
    prefix: string,
    fallback: string
): Promise<string> {
    return (await getCustomFooterText(guildId, prefix)) ?? fallback;
}

/**
 * Footer final: el texto del dashboard gana sobre el del comando, y existe
 * aunque el comando no traiga footer propio.
 */
export async function withResolvedFooter(
    guildId: string,
    prefix: string,
    footer?: StyleFooter | null,
    defaultIconURL?: string | null
): Promise<StyleFooter | undefined> {
    const custom = await getCustomFooterText(guildId, prefix);
    const iconURL = footer?.iconURL ?? defaultIconURL ?? undefined;
    if (custom) return { text: custom, iconURL };
    if (!footer) return undefined;
    return { text: footer.text, iconURL };
}

export type ResolvedStyle = {
    style: MessageStyle;
    imageUrl: string | null;
    footer: StyleFooter | undefined;
};

/** Estilo + imagen + footer de un prefijo en una sola llamada. */
export async function resolveStyle(
    guildId: string,
    prefix: string,
    opts: {
        imageUrl?: string | null;
        footer?: StyleFooter | null;
        footerIconURL?: string | null;
        /** El footer del comando no se sustituye por el del dashboard. */
        keepFooter?: boolean;
    } = {}
): Promise<ResolvedStyle> {
    const [style, imageUrl, footer] = await Promise.all([
        getMessageStyle(guildId, prefix),
        resolveStyleImageUrl(guildId, prefix, opts.imageUrl),
        opts.keepFooter
            ? Promise.resolve(opts.footer ?? undefined)
            : withResolvedFooter(guildId, prefix, opts.footer, opts.footerIconURL),
    ]);
    return { style, imageUrl, footer };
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
    author?: boolean;
    authorName?: string;
    authorIconURL?: string | null;
};

export async function resolveAuthorOpts(
    guildId: string,
    prefix: string,
    style: MessageStyle,
    fallbackName: string,
    iconURL?: string | null
) {
    if (!style.author) return { author: false as const, timestamp: style.timestamp };
    const raw = await db.getGuildConfig(guildId, `${prefix}_author_name`);
    const name = typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 256) : fallbackName;
    return {
        author: true as const,
        authorName: name,
        authorIconURL: iconURL || undefined,
        timestamp: style.timestamp,
    };
}

/** Envía embed o texto plano según preferencias del servidor. */
export async function sendStyledAnnouncement(channel: any, opts: SendOpts): Promise<any> {
    if (!channel) return null;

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
        return channel.send({ content });
    }

    const embed = new EmbedBuilder().setDescription(opts.description || '\u200b').setColor(opts.color);
    if (opts.title?.trim()) embed.setTitle(opts.title.trim());
    if (opts.fields?.length) embed.addFields(opts.fields);
    if (opts.footer) {
        const showText = opts.footerText !== false;
        const showIcon = opts.footerIcon !== false;
        if (showText || showIcon) {
            embed.setFooter({
                text: showText ? opts.footer.text : '\u200b',
                iconURL: showIcon ? opts.footer.iconURL : undefined,
            });
        }
    }
    if (opts.timestamp) embed.setTimestamp();
    if (opts.author && opts.authorName?.trim()) {
        embed.setAuthor({ name: opts.authorName.trim().slice(0, 256), iconURL: opts.authorIconURL || undefined });
    }
    withOptionalThumbnail(embed, opts.thumbnailUrl, opts.thumbnail);
    if (opts.imageUrl) embed.setImage(opts.imageUrl);

    return channel.send({ embeds: [embed] });
}
