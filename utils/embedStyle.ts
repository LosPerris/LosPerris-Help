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
};

/** Preferencias de formato por tipo (warn, ban, auto_ban_public, …). */
export async function getMessageStyle(guildId: string, prefix: string): Promise<MessageStyle> {
    const [asEmbedRaw, thumbRaw, footerTextRaw, footerIconRaw] = await Promise.all([
        db.getGuildConfig(guildId, `${prefix}_as_embed`),
        db.getGuildConfig(guildId, `${prefix}_thumbnail`),
        db.getGuildConfig(guildId, `${prefix}_footer_text`),
        db.getGuildConfig(guildId, `${prefix}_footer_icon`),
    ]);
    return {
        asEmbed: coerceBool(asEmbedRaw, true),
        thumbnail: coerceBool(thumbRaw, true),
        footerText: coerceBool(footerTextRaw, true),
        footerIcon: coerceBool(footerIconRaw, true),
    };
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
};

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
    withOptionalThumbnail(embed, opts.thumbnailUrl, opts.thumbnail);
    if (opts.imageUrl) embed.setImage(opts.imageUrl);

    return channel.send({ embeds: [embed] });
}
