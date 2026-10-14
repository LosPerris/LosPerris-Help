import { TextChannel } from 'discord.js';
import db from '../config/database';
import {
    IconUrlVars,
    resolveAuthorOpts,
    resolveStyle,
    resolveStyleFooterIconUrl,
    buildStyledPayload,
    StyleFooter,
    type StyledPayload,
} from './embedStyle';
import type { MessageContext } from './messageContext';

/** Canal para anuncios públicos de ban/kick/timeout/unban/unwarn. */
export async function resolveModPublicChannel(guild: any, fallbackChannel: any): Promise<any> {
    const channelId = await db.getGuildConfig(guild.id, 'mod_public_channel');
    if (!channelId) return fallbackChannel;

    try {
        const channel = await guild.channels.fetch(channelId).catch(() => null);
        if (channel?.isTextBased?.()) return channel as TextChannel;
    } catch {
        // fall through
    }
    return fallbackChannel;
}

export type StyledPublicOpts = {
    stylePrefix: string;
    title?: string;
    description: string;
    color: number;
    /** Miniatura por defecto del comando si el dashboard no define `{prefix}_thumbnail_url`. */
    thumbnailUrl?: string | null;
    imageUrl?: string | null;
    fields?: { name: string; value: string; inline?: boolean }[];
    footer?: StyleFooter;
    footerIconURL?: string | null;
    keepFooter?: boolean;
    authorFallbackName?: string;
    /** Contexto del tipo de mensaje (ver utils/messageContext.ts). */
    context?: MessageContext;
    icons?: IconUrlVars;
    guildIconURL?: string | null;
};

/** Resuelve estilo, imágenes, autor y footer del dashboard y construye el mensaje (sin enviarlo). */
export async function buildStyledMessage(guildId: string, opts: StyledPublicOpts): Promise<StyledPayload | null> {
    const vars = { ...(opts.context?.vars || {}) };
    const icons: IconUrlVars = { ...(opts.context?.icons || {}), ...(opts.icons || {}) };
    if (!icons.icon_server && opts.guildIconURL) icons.icon_server = opts.guildIconURL;
    const guildIcon = opts.guildIconURL ?? icons.icon_server ?? null;

    const { style, imageUrl, thumbnailUrl, footer } = await resolveStyle(guildId, opts.stylePrefix, {
        imageUrl: opts.imageUrl,
        footer: opts.footer,
        footerIconURL: opts.footerIconURL ?? guildIcon,
        keepFooter: opts.keepFooter,
        vars,
        icons,
        guildIconURL: guildIcon,
    });
    const [extras, footerIconResolved] = await Promise.all([
        resolveAuthorOpts(
            guildId,
            opts.stylePrefix,
            style,
            opts.authorFallbackName || String(vars.guild || 'LosPerris Help'),
            guildIcon,
            vars,
            icons
        ),
        resolveStyleFooterIconUrl(
            guildId,
            opts.stylePrefix,
            footer?.iconURL ?? opts.footerIconURL ?? guildIcon,
            vars,
            icons
        ),
    ]);
    const footerOut = footer
        ? { ...footer, iconURL: style.footerIcon ? footerIconResolved : footer.iconURL }
        : undefined;
    return buildStyledPayload({
        asEmbed: style.asEmbed,
        thumbnail: style.thumbnail,
        thumbnailUrl: thumbnailUrl ?? opts.thumbnailUrl ?? guildIcon,
        imageUrl,
        title: opts.title,
        description: opts.description,
        color: opts.color,
        fields: opts.fields,
        footer: footerOut,
        footerText: style.footerText,
        footerIcon: style.footerIcon,
        ...extras,
    });
}

/** Envía a un canal o usuario concreto respetando el estilo del dashboard. */
export async function sendStyledToChannel(
    target: { send: (payload: any) => Promise<any> } | null | undefined,
    guildId: string,
    opts: StyledPublicOpts
): Promise<any> {
    if (!target) return null;
    const payload = await buildStyledMessage(guildId, opts);
    if (!payload) return null;
    const { allowedMentions } = payload;
    return target.send(
        payload.content ? { content: payload.content, allowedMentions } : { embeds: payload.embeds, allowedMentions }
    );
}

/** Anuncio público (canal de mod pública) respetando el estilo del dashboard. */
export async function sendPublicStyled(
    guild: any,
    fallbackChannel: any,
    opts: StyledPublicOpts
): Promise<any> {
    const channel = await resolveModPublicChannel(guild, fallbackChannel);
    if (!channel) return null;
    try {
        return await sendStyledToChannel(channel, guild.id, {
            ...opts,
            guildIconURL: opts.guildIconURL ?? guild.iconURL?.({ size: 256 }) ?? null,
            authorFallbackName: opts.authorFallbackName || guild.name,
        });
    } catch (e) {
        console.error('Error enviando anuncio estilizado:', e);
        return null;
    }
}

/** DM o canal directo respetando el estilo del dashboard. */
export async function sendStyledToTarget(
    target: { send: (payload: any) => Promise<any> },
    guildId: string,
    opts: StyledPublicOpts
): Promise<any> {
    return sendStyledToChannel(target, guildId, {
        ...opts,
        authorFallbackName: opts.authorFallbackName || 'LosPerris Help',
    });
}
