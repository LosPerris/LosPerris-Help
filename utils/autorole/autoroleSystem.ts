import { GuildMember, PermissionFlagsBits } from 'discord.js';
import db from '../../config/database';

const pending = new Map<string, NodeJS.Timeout>();

function key(guildId: string, userId: string) {
    return `${guildId}:${userId}`;
}

function asNumber(raw: unknown, fallback: number) {
    const n = typeof raw === 'number' ? raw : parseInt(String(raw ?? ''), 10);
    return Number.isFinite(n) ? n : fallback;
}

export function cancelAutorole(guildId: string, userId: string) {
    const timer = pending.get(key(guildId, userId));
    if (!timer) return;
    clearTimeout(timer);
    pending.delete(key(guildId, userId));
}

async function giveRole(member: GuildMember, roleId: string) {
    if (member.roles.cache.has(roleId)) return;
    await member.roles.add(roleId, 'Autorol').catch(() => null);
}

export async function handleAutoroleJoin(member: GuildMember) {
    const guildId = member.guild.id;
    const enabled = await db.getGuildConfig(guildId, 'autorole_enabled');
    if (enabled !== true) return;

    const roleId = await db.getGuildConfig(guildId, 'autorole_role');
    if (typeof roleId !== 'string' || !/^\d{17,20}$/.test(roleId)) return;
    const role = member.guild.roles.cache.get(roleId);
    if (!role || role.managed || role.id === guildId || role.permissions.has(PermissionFlagsBits.Administrator)) return;

    const skipBots = (await db.getGuildConfig(guildId, 'autorole_skip_bots')) !== false;
    if (member.user.bot && skipBots) return;

    const minDays = Math.max(0, asNumber(await db.getGuildConfig(guildId, 'autorole_min_account_days'), 0));
    if (minDays > 0) {
        const ageDays = (Date.now() - member.user.createdTimestamp) / 86_400_000;
        if (ageDays < minDays) return;
    }

    const delaySec = Math.min(600, Math.max(0, asNumber(await db.getGuildConfig(guildId, 'autorole_delay_seconds'), 0)));
    cancelAutorole(guildId, member.id);

    if (delaySec === 0) {
        await giveRole(member, roleId);
        return;
    }

    const timer = setTimeout(() => {
        pending.delete(key(guildId, member.id));
        void giveRole(member, roleId);
    }, delaySec * 1000);
    timer.unref();
    pending.set(key(guildId, member.id), timer);
}
