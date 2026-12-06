import { AttachmentBuilder, TextChannel, Message } from 'discord.js';
import {
    createTranscript,
    ExportReturnType,
    generateFromMessages,
} from 'discord-html-transcripts-v2';
import { config } from '../../config/config';
import db from '../../config/database';
import supabaseConfig from '../../supabase/configSupabase';

const BUCKET = 'ticket-transcripts';
const MAX_MESSAGES = 5000;
const PAGE_SIZE = 100;
/** Máximo de transcripts HTML guardados por servidor (los más viejos se borran). */
export const MAX_TRANSCRIPTS_PER_GUILD = 10;

export type TranscriptResult = {
    url: string | null;
    txtAttachment: AttachmentBuilder | null;
    messageCount: number;
    participantCount: number;
};

export type TranscriptOptions = {
    /** Pie del HTML (`footerText` de la librería). */
    footer: string;
    /** Incrusta imágenes como data-URL (archivo más grande, no depende del CDN). */
    saveImages: boolean;
};

const DEFAULT_OPTIONS: TranscriptOptions = {
    footer: 'LosPerris Help · {number} mensaje{s}',
    saveImages: false,
};

function coerceBool(raw: unknown, fallback: boolean): boolean {
    if (raw === null || raw === undefined || raw === '') return fallback;
    if (typeof raw === 'boolean') return raw;
    if (raw === 'true' || raw === 1 || raw === '1') return true;
    if (raw === 'false' || raw === 0 || raw === '0') return false;
    return fallback;
}

export async function loadTranscriptOptions(guildId: string): Promise<TranscriptOptions> {
    const [footerRaw, saveImagesRaw] = await Promise.all([
        db.getGuildConfig(guildId, 'transcript_footer'),
        db.getGuildConfig(guildId, 'transcript_save_images'),
    ]);

    const footer =
        typeof footerRaw === 'string' && footerRaw.trim()
            ? footerRaw.trim().slice(0, 200)
            : DEFAULT_OPTIONS.footer;

    return {
        footer,
        saveImages: coerceBool(saveImagesRaw, DEFAULT_OPTIONS.saveImages),
    };
}

/** Pagina el historial del canal (hasta MAX_MESSAGES). */
export async function fetchChannelMessages(channel: TextChannel): Promise<Message[]> {
    const all: Message[] = [];
    let before: string | undefined;

    while (all.length < MAX_MESSAGES) {
        const batch = await channel.messages.fetch({ limit: PAGE_SIZE, ...(before ? { before } : {}) });
        if (batch.size === 0) break;
        const arr = Array.from(batch.values());
        all.push(...arr);
        before = arr[arr.length - 1]?.id;
        if (batch.size < PAGE_SIZE) break;
    }

    return all.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

export function buildTranscriptTxt(channelName: string, messages: Message[]): string {
    let out = `=== TRANSCRIPCIÓN: ${channelName} ===\n\n`;
    for (const m of messages) {
        if (!m.author) continue;
        const time = new Date(m.createdTimestamp).toISOString();
        out += `[${time}] ${m.author.tag}: ${m.content || ''}\n`;
        if (m.attachments.size > 0) {
            out += `[Adjuntos: ${m.attachments.map((a) => a.url).join(', ')}]\n`;
        }
    }
    return out;
}

/** URL interna de Storage (origen del HTML). */
function storageObjectUrl(path: string): string {
    const base = supabaseConfig.url.replace(/\/$/, '');
    return `${base}/storage/v1/object/public/${BUCKET}/${path}`;
}

/**
 * URL pública del botón "Ver transcript".
 * https://helpbot.losperris.dev/transcripts/{guildId}/{channelId}
 */
export function publicTranscriptUrl(guildId: string, channelId: string): string {
    return `${config.DASHBOARD_URL}/transcripts/${guildId}/${channelId}`;
}

/** Sube HTML a Storage e inserta fila en public.transcripts. */
export async function uploadTranscript(opts: {
    guildId: string;
    channelId: string;
    channelName: string;
    title: string;
    html: string;
    messageCount: number;
    participantCount: number;
}): Promise<string | null> {
    const path = `${opts.guildId}/${opts.channelId}.html`;
    const body = Buffer.from(opts.html, 'utf-8');

    const { error: upErr } = await db.supabase.storage.from(BUCKET).upload(path, body, {
        contentType: 'text/html; charset=utf-8',
        upsert: true,
        cacheControl: '3600',
    });

    if (upErr) {
        console.error('Transcript upload error:', upErr.message);
        return null;
    }

    // Comprobar que el objeto quedó accesible (el botón apunta al proxy del dashboard)
    const origin = storageObjectUrl(path);
    try {
        const head = await fetch(origin, { method: 'HEAD' });
        if (!head.ok) {
            console.error('Transcript storage HEAD failed:', head.status, origin);
        }
    } catch (e) {
        console.error('Transcript storage check error:', e);
    }

    const url = publicTranscriptUrl(opts.guildId, opts.channelId);

    await db.saveTranscriptRecord({
        guildId: opts.guildId,
        channelId: opts.channelId,
        channelName: opts.channelName,
        fullPath: path,
        url,
        messageCount: opts.messageCount,
        participantCount: opts.participantCount,
        title: opts.title.slice(0, 200),
    });

    return url;
}

/**
 * Genera HTML completo (discord-html-transcripts-v2) + TXT, sube a Supabase Storage.
 */
export async function generateTicketTranscript(
    channel: TextChannel,
    opts: { guildName: string; subject?: string | null; options?: Partial<TranscriptOptions> }
): Promise<TranscriptResult> {
    const style = { ...(await loadTranscriptOptions(channel.guild.id)), ...(opts.options || {}) };
    const messages = await fetchChannelMessages(channel);
    const participants = new Set(messages.map((m) => m.author?.id).filter(Boolean));

    const html = await generateFromMessages(messages, channel, {
        returnType: ExportReturnType.String,
        poweredBy: false,
        saveImages: style.saveImages,
        favicon: 'guild',
        footerText: style.footer.includes('{number}')
            ? style.footer
            : `${style.footer} · {number} mensaje{s}`,
        filename: `transcript-${channel.id}.html`,
    });

    const txt = buildTranscriptTxt(channel.name, messages);

    const url = await uploadTranscript({
        guildId: channel.guild.id,
        channelId: channel.id,
        channelName: channel.name,
        title: opts.subject || channel.name,
        html,
        messageCount: messages.length,
        participantCount: participants.size,
    });

    const safeName = channel.name.replace(/[^\w.-]+/g, '_').slice(0, 40);
    const txtAttachment = new AttachmentBuilder(Buffer.from(txt, 'utf-8'), {
        name: `transcript_${safeName || channel.id}.txt`,
    });

    return {
        url,
        txtAttachment,
        messageCount: messages.length,
        participantCount: participants.size,
    };
}

/** Alternativa: deja que la lib pagine sola (mismo límite). */
export async function createChannelTranscriptHtml(
    channel: TextChannel,
    options?: Partial<TranscriptOptions>
): Promise<string> {
    const style = { ...(await loadTranscriptOptions(channel.guild.id)), ...(options || {}) };
    return createTranscript(channel, {
        limit: MAX_MESSAGES,
        returnType: ExportReturnType.String,
        poweredBy: false,
        saveImages: style.saveImages,
        favicon: 'guild',
        footerText: style.footer.includes('{number}')
            ? style.footer
            : `${style.footer} · {number} mensaje{s}`,
    });
}

/** Flags de panel con defaults (compatible con paneles viejos). */
export function transcriptFlags(config: Record<string, unknown> | null | undefined) {
    const c = config || {};
    return {
        enabled: c.transcript_enabled !== false,
        toLogs: c.transcript_to_logs !== false,
        dmOwner: c.transcript_dm_owner !== false,
    };
}
