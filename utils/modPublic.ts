import { TextChannel } from 'discord.js';
import db from '../config/database';
import { getMessageStyle, resolveStyleImageUrl, sendStyledAnnouncement } from './embedStyle';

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

/** Envía el embed público si hay canal; ignora errores de permisos. */
export async function sendPublicModEmbed(guild: any, fallbackChannel: any, embed: any): Promise<any> {
    const channel = await resolveModPublicChannel(guild, fallbackChannel);
    if (!channel) return null;
    try {
        return await channel.send({ embeds: [embed] });
    } catch (e) {
        console.error('Error enviando anuncio de moderación público:', e);
        return null;
    }
}

type StyledPublicOpts = {
    stylePrefix: string;
    title?: string;
    description: string;
    color: number;
    thumbnailUrl?: string | null;
    /** One-shot image from the command; wins over the dashboard default. */
    imageUrl?: string | null;
    fields?: { name: string; value: string; inline?: boolean }[];
    footer?: { text: string; iconURL?: string };
};

/** Anuncio público respetando as_embed / thumbnail del dashboard. */
export async function sendPublicStyled(
    guild: any,
    fallbackChannel: any,
    opts: StyledPublicOpts
): Promise<any> {
    const channel = await resolveModPublicChannel(guild, fallbackChannel);
    if (!channel) return null;
    try {
        const style = await getMessageStyle(guild.id, opts.stylePrefix);
        const imageUrl = await resolveStyleImageUrl(guild.id, opts.stylePrefix, opts.imageUrl);
        return await sendStyledAnnouncement(channel, {
            asEmbed: style.asEmbed,
            thumbnail: style.thumbnail,
            thumbnailUrl: opts.thumbnailUrl,
            imageUrl,
            title: opts.title,
            description: opts.description,
            color: opts.color,
            fields: opts.fields,
            footer: opts.footer,
            footerText: style.footerText,
            footerIcon: style.footerIcon,
            timestamp: true,
        });
    } catch (e) {
        console.error('Error enviando anuncio estilizado:', e);
        return null;
    }
}

/** DM o canal directo respetando as_embed / thumbnail. */
export async function sendStyledToTarget(
    target: { send: (payload: any) => Promise<any> },
    guildId: string,
    opts: StyledPublicOpts
): Promise<any> {
    const style = await getMessageStyle(guildId, opts.stylePrefix);
    const imageUrl = await resolveStyleImageUrl(guildId, opts.stylePrefix, opts.imageUrl);
    return sendStyledAnnouncement(target, {
        asEmbed: style.asEmbed,
        thumbnail: style.thumbnail,
        thumbnailUrl: opts.thumbnailUrl,
        imageUrl,
        title: opts.title,
        description: opts.description,
        color: opts.color,
        fields: opts.fields,
        footer: opts.footer,
        footerText: style.footerText,
        footerIcon: style.footerIcon,
        timestamp: Boolean(opts.footer),
    });
}
