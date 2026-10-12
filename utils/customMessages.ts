import db from '../config/database';
import { t } from './i18n';
import { Colors } from './colors';

export function applyTemplate(template: string, vars: Record<string, string | number>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
        vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : `{{${key}}}`
    );
}

/** Hex `#RRGGBB` / `RRGGBB` → Discord color int. Vacío = fallback. */
export async function resolveEmbedColor(guildId: string, colorKey: string, fallback: number): Promise<number> {
    const raw = await db.getGuildConfig(guildId, colorKey);
    if (typeof raw !== 'string') return fallback;
    const hex = raw.trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return fallback;
    return parseInt(hex, 16);
}

export const EMBED_COLOR_DEFAULTS = {
    warn_color: Colors.WARNING,
    ban_color: Colors.ERROR,
    ban_dm_color: Colors.ERROR,
    kick_color: Colors.WARNING,
    kick_dm_color: Colors.ERROR,
    timeout_color: Colors.WARNING,
    timeout_dm_color: Colors.WARNING,
    unwarn_color: Colors.SUCCESS,
    unwarn_dm_color: Colors.SUCCESS,
    unban_color: Colors.SUCCESS,
    auto_ban_dm_color: Colors.ERROR,
    auto_ban_public_color: Colors.ERROR,
    verification_color: Colors.SUCCESS,
    ticket_claimed_color: Colors.WARNING,
    ticket_claimed_dm_color: Colors.WARNING,
    ticket_paused_color: Colors.INFO,
    ticket_resumed_color: Colors.SUCCESS,
    ticket_closing_color: Colors.ERROR,
} as const;

async function resolvePair(
    guildId: string,
    titleKey: string,
    descKey: string,
    defaultTitlePath: string,
    defaultDescPath: string,
    vars: Record<string, string | number>,
    descPlaceholderVars?: Record<string, string>
) {
    const customTitle = await db.getGuildConfig(guildId, titleKey);
    const customDesc = await db.getGuildConfig(guildId, descKey);

    const title =
        typeof customTitle === 'string' && customTitle.trim()
            ? applyTemplate(customTitle.trim(), vars)
            : await t(guildId, defaultTitlePath, vars);

    let descTemplate: string;
    if (typeof customDesc === 'string' && customDesc.trim()) {
        descTemplate = customDesc.trim();
    } else {
        const placeholders = descPlaceholderVars || Object.fromEntries(Object.keys(vars).map((k) => [k, `{{${k}}}`]));
        descTemplate = await t(guildId, defaultDescPath, placeholders);
    }

    return {
        title: typeof title === 'string' ? title : String(title),
        description: applyTemplate(descTemplate, vars),
    };
}

export async function resolveWarnEmbedText(guildId: string, userMention: string) {
    return resolvePair(guildId, 'warn_title', 'warn_desc', 'commands.warn.issuedTitle', 'commands.warn.issuedDesc', {
        user: userMention,
    });
}

export async function resolveBanPublicText(guildId: string, vars: { user: string; reason: string }) {
    return resolvePair(guildId, 'ban_title', 'ban_desc', 'commands.ban.successTitle', 'commands.ban.successDesc', vars);
}

export async function resolveBanDmText(guildId: string, vars: { guild: string; reason: string }) {
    return resolvePair(guildId, 'ban_dm_title', 'ban_dm_desc', 'commands.ban.dmTitle', 'commands.ban.dmDesc', vars);
}

export async function resolveKickPublicText(guildId: string, vars: { user: string; reason: string }) {
    return resolvePair(guildId, 'kick_title', 'kick_desc', 'commands.kick.successTitle', 'commands.kick.successDesc', vars);
}

export async function resolveKickDmText(guildId: string, vars: { guild: string; reason: string }) {
    return resolvePair(guildId, 'kick_dm_title', 'kick_dm_desc', 'commands.kick.dmTitle', 'commands.kick.dmDesc', vars);
}

export async function resolveTimeoutPublicText(
    guildId: string,
    vars: { user: string; reason: string; duration: string }
) {
    return resolvePair(
        guildId,
        'timeout_title',
        'timeout_desc',
        'commands.timeout.successTitle',
        'commands.timeout.successDesc',
        vars
    );
}

export async function resolveTimeoutDmText(
    guildId: string,
    vars: { guild: string; reason: string; duration: string }
) {
    return resolvePair(
        guildId,
        'timeout_dm_title',
        'timeout_dm_desc',
        'commands.timeout.dmTitle',
        'commands.timeout.dmDesc',
        vars
    );
}

export async function resolveUnwarnPublicText(guildId: string, vars: { user: string; count: number | string }) {
    return resolvePair(
        guildId,
        'unwarn_title',
        'unwarn_desc',
        'commands.unwarn.successTitle',
        'commands.unwarn.successDesc',
        vars
    );
}

export async function resolveUnwarnDmText(guildId: string, vars: { guild: string; count: number | string }) {
    return resolvePair(
        guildId,
        'unwarn_dm_title',
        'unwarn_dm_desc',
        'commands.unwarn.dmTitle',
        'commands.unwarn.dmDesc',
        vars
    );
}

export async function resolveUnbanPublicText(guildId: string, vars: { userId: string; reason: string }) {
    return resolvePair(guildId, 'unban_title', 'unban_desc', 'commands.unban.successTitle', 'commands.unban.successDesc', {
        ...vars,
        user: vars.userId,
    });
}

export async function resolveAutoBanDmText(guildId: string, vars: { guild: string; threshold: number | string }) {
    return resolvePair(
        guildId,
        'auto_ban_dm_title',
        'auto_ban_dm_desc',
        'commands.warn.autoBanDmTitle',
        'commands.warn.autoBanDmDesc',
        vars
    );
}

export async function resolveAutoBanPublicText(guildId: string, vars: { user: string; threshold: number | string }) {
    const custom = await db.getGuildConfig(guildId, 'auto_ban_public');
    if (typeof custom === 'string' && custom.trim()) {
        return applyTemplate(custom.trim(), vars);
    }
    return t(guildId, 'commands.warn.autoBanPublic', vars);
}

export async function resolveTicketWelcomeText(
    guildId: string,
    vars: { user: string; asunto: string; descripcion: string; guild: string }
) {
    return resolvePair(
        guildId,
        'ticket_welcome_title',
        'ticket_welcome_desc',
        'tickets.welcomeTitle',
        'tickets.welcomeDesc',
        vars
    );
}

const TICKET_NOTICE_DEFAULTS = {
    ticket_claimed: ['tickets.claimedTitle', 'tickets.claimedDesc'],
    ticket_claimed_dm: ['tickets.dmClaimedTitle', 'tickets.dmClaimedDesc'],
    ticket_paused: ['tickets.pauseTitle', 'tickets.pauseDesc'],
    ticket_resumed: ['tickets.resumeTitle', 'tickets.resumeDesc'],
    ticket_closing: ['tickets.closeBubbleTitle', 'tickets.closeBubbleDesc'],
} as const;

export type TicketNoticeKey = keyof typeof TICKET_NOTICE_DEFAULTS;

/** Textos de avisos dentro del ticket; `{prefix}_title` / `{prefix}_desc` desde el dashboard. */
export async function resolveTicketNoticeText(
    guildId: string,
    prefix: TicketNoticeKey,
    vars: Record<string, string | number>
) {
    const [titlePath, descPath] = TICKET_NOTICE_DEFAULTS[prefix];
    return resolvePair(guildId, `${prefix}_title`, `${prefix}_desc`, titlePath, descPath, vars);
}

export async function resolveVerificationPanelText(guildId: string) {
    const customTitle = await db.getGuildConfig(guildId, 'verification_title');
    const customDesc = await db.getGuildConfig(guildId, 'verification_desc');
    const title =
        typeof customTitle === 'string' && customTitle.trim()
            ? customTitle.trim()
            : await t(guildId, 'verification.titleReq');
    const description =
        typeof customDesc === 'string' && customDesc.trim()
            ? customDesc.trim()
            : await t(guildId, 'verification.descReq');
    return { title, description };
}
