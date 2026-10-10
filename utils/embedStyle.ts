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
};

/** Preferencias de formato por tipo (warn, ban, auto_ban_public, …). */
export async function getMessageStyle(guildId: string, prefix: string): Promise<MessageStyle> {
    const [asEmbedRaw, thumbRaw] = await Promise.all([
        db.getGuildConfig(guildId, `${prefix}_as_embed`),
        db.getGuildConfig(guildId, `${prefix}_thumbnail`),
    ]);
    return {
        asEmbed: coerceBool(asEmbedRaw, true),
        thumbnail: coerceBool(thumbRaw, true),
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
    title?: string;
    description: string;
    color: number;
    fields?: APIEmbedField[];
    footer?: { text: string; iconURL?: string };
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
    if (opts.footer) embed.setFooter(opts.footer);
    if (opts.timestamp) embed.setTimestamp();
    withOptionalThumbnail(embed, opts.thumbnailUrl, opts.thumbnail);

    return channel.send({ embeds: [embed] });
}
