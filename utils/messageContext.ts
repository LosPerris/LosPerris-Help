import type { Guild } from 'discord.js';
import type { IconUrlVars } from './embedStyle';

/**
 * Contexto de variables por tipo de mensaje.
 * - `vars`: texto (nombres, menciones, ids) → título, descripción, footer, autor.
 * - `icons`: URLs `{{icon_*}}` → imagen, miniatura, icono de autor, icono de footer.
 * El catálogo del dashboard (`src/lib/messageVars.ts`) debe listar exactamente estas claves.
 */
export type MessageContext = {
    vars: Record<string, string | number>;
    icons: IconUrlVars;
};

type PersonLike = {
    id: string;
    toString(): string;
    displayAvatarURL?: (o?: any) => string;
    user?: { tag?: string; username?: string; displayAvatarURL?: (o?: any) => string } | null;
    tag?: string;
    username?: string;
    displayName?: string;
};

function personTag(p: PersonLike): string {
    return p.user?.tag || p.tag || p.user?.username || p.username || p.id;
}

function personName(p: PersonLike): string {
    return p.displayName || p.user?.username || p.username || personTag(p);
}

function personAvatar(p: PersonLike): string | null {
    try {
        return p.displayAvatarURL?.({ size: 256 }) || p.user?.displayAvatarURL?.({ size: 256 }) || null;
    } catch {
        return null;
    }
}

function serverPart(guild: Guild | { name: string; id: string; iconURL?: (o?: any) => string | null }): MessageContext {
    return {
        vars: { guild: guild.name, guild_id: guild.id },
        icons: { icon_server: guild.iconURL?.({ size: 256 }) || null },
    };
}

function personPart(prefix: string, p: PersonLike | null | undefined, fallbackId?: string): MessageContext {
    if (!p) {
        if (!fallbackId) return { vars: {}, icons: {} };
        return {
            vars: {
                [prefix]: `<@${fallbackId}>`,
                [`${prefix}_name`]: fallbackId,
                [`${prefix}_tag`]: fallbackId,
                [`${prefix}_id`]: fallbackId,
            },
            icons: { [`icon_${prefix}`]: null },
        };
    }
    return {
        vars: {
            [prefix]: p.toString(),
            [`${prefix}_name`]: personName(p),
            [`${prefix}_tag`]: personTag(p),
            [`${prefix}_id`]: p.id,
        },
        icons: { [`icon_${prefix}`]: personAvatar(p) },
    };
}

function merge(...parts: MessageContext[]): MessageContext {
    const out: MessageContext = { vars: {}, icons: {} };
    for (const part of parts) {
        Object.assign(out.vars, part.vars);
        Object.assign(out.icons, part.icons);
    }
    return out;
}

/** ban / kick / timeout / warn / unwarn / unban / auto-ban (público y DM). */
export function moderationContext(opts: {
    guild: Guild;
    target?: PersonLike | null;
    targetId?: string;
    moderator: PersonLike;
    extra?: Record<string, string | number>;
}): MessageContext {
    const target = personPart('user', opts.target, opts.targetId);
    const mod = personPart('moderator', opts.moderator);
    const ctx = merge(serverPart(opts.guild), target, mod);
    // Compat: {{moderator}} siempre fue el tag (texto), {{mod}} igual; mención en {{moderator_mention}}
    ctx.vars.moderator_mention = String(mod.vars.moderator);
    ctx.vars.moderator = String(mod.vars.moderator_tag);
    ctx.vars.mod = String(mod.vars.moderator_tag);
    ctx.vars.userId = String(target.vars.user_id ?? opts.targetId ?? '');
    ctx.icons.icon_mod = ctx.icons.icon_moderator ?? null;
    Object.assign(ctx.vars, opts.extra || {});
    return ctx;
}

/** Avisos de tickets: bienvenida, reclamado (canal/DM), pausado, reanudado, cierre. */
export function ticketContext(opts: {
    guild: Guild;
    owner?: PersonLike | null;
    ownerId?: string | null;
    staff?: PersonLike | null;
    ticketConfig?: { rol_staff1?: string | null; rol_staff2?: string | null } | null;
    channel?: { id: string; name?: string; toString(): string } | null;
    extra?: Record<string, string | number>;
}): MessageContext {
    const owner = personPart('user', opts.owner, opts.ownerId || undefined);
    const staff = personPart('staff', opts.staff);
    const ctx = merge(serverPart(opts.guild), owner, staff);
    if (opts.staff) {
        ctx.vars.claimer = ctx.vars.staff;
        ctx.vars.claimer_name = ctx.vars.staff_name;
        ctx.vars.member = ctx.vars.staff; // legacy
        ctx.icons.icon_claimer = ctx.icons.icon_staff ?? null;
    }
    const roleId = opts.ticketConfig?.rol_staff1 || opts.ticketConfig?.rol_staff2 || null;
    if (roleId) {
        const role = opts.guild.roles?.cache?.get(roleId);
        ctx.vars.staff_role = `<@&${roleId}>`;
        ctx.vars.staff_role_name = role?.name || roleId;
        ctx.icons.icon_staff_role = role?.iconURL?.({ size: 256 }) || null;
    }
    if (opts.channel) {
        ctx.vars.channel = opts.channel.toString();
        ctx.vars.ticket = opts.channel.name || opts.channel.toString();
        ctx.vars.ticket_id = opts.channel.id;
    }
    Object.assign(ctx.vars, opts.extra || {});
    return ctx;
}

/** Panel de verificación: se publica una vez, así que solo hay datos del servidor. */
export function verificationContext(guild: Guild): MessageContext {
    return serverPart(guild);
}
