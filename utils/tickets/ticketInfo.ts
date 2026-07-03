import { Guild, GuildMember, PermissionFlagsBits } from 'discord.js';
import db from '../../config/database';
import { t } from '../i18n';

export interface TicketArchive {
    channelId: string;
    channelName: string;
    subject: string;
    ownerId: string;
    claimedById: string | null;
    closedById: string | null;
    closedByIsOwner: boolean;
    closeReason: string | null;
    openTime: number;
    closeTime: number | null;
    rating: number | null;
    status: 'open' | 'closed';
}

export async function isGuildTicketStaff(member: GuildMember, guildId: string): Promise<boolean> {
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;

    try {
        const panels = await db.getGuildConfigsByPrefix(guildId, 'ticket_panel_');
        const roleIds = new Set<string>();
        for (const panel of panels) {
            const data = JSON.parse(panel.config_value);
            if (data.rol_staff1) roleIds.add(data.rol_staff1);
            if (data.rol_staff2) roleIds.add(data.rol_staff2);
        }
        if (roleIds.size === 0) return false;
        return member.roles.cache.hasAny(...roleIds);
    } catch {
        return false;
    }
}

export async function saveTicketArchive(guildId: string, archive: TicketArchive) {
    await db.setGuildConfig(guildId, `ticket_archive_${archive.channelId}`, JSON.stringify(archive));
}

export async function updateTicketArchiveRating(guildId: string, channelId: string, rating: number) {
    const raw = await db.getGuildConfig(guildId, `ticket_archive_${channelId}`);
    if (!raw) return;
    try {
        const archive = JSON.parse(raw) as TicketArchive;
        archive.rating = rating;
        await db.setGuildConfig(guildId, `ticket_archive_${channelId}`, JSON.stringify(archive));
    } catch { /* ignore */ }
}

export async function getTicketDetails(guild: Guild, channelId: string): Promise<TicketArchive | null> {
    const archiveRaw = await db.getGuildConfig(guild.id, `ticket_archive_${channelId}`);
    if (archiveRaw) {
        try {
            return JSON.parse(archiveRaw) as TicketArchive;
        } catch { /* fallback below */ }
    }

    const ticketData = await db.getTicketByChannel(channelId);
    if (!ticketData || ticketData.guild_id !== guild.id) return null;

    const subject = await db.getGuildConfig(guild.id, `ticket_subject_${channelId}`);
    const claimedById = await db.getGuildConfig(guild.id, `ticket_claimed_${channelId}`);
    const ratedRaw = await db.getGuildConfig(guild.id, `ticket_rated_${channelId}`);
    const channel = guild.channels.cache.get(channelId);
    const isOpen = !ticketData.closed_at;

    if (isOpen) {
        return {
            channelId,
            channelName: channel?.name ?? channelId,
            subject: subject || channel?.name || await t(guild.id, 'tickets.unknown'),
            ownerId: ticketData.user_id,
            claimedById: claimedById || null,
            closedById: null,
            closedByIsOwner: false,
            closeReason: null,
            openTime: ticketData.created_at,
            closeTime: null,
            rating: ratedRaw ? parseInt(ratedRaw) : null,
            status: 'open'
        };
    }

    const ratingCtxRaw = await db.getGuildConfig(guild.id, `ticket_rating_${channelId}`);
    let legacySubject = subject || await t(guild.id, 'tickets.unknown');
    if (ratingCtxRaw) {
        try {
            const ctx = JSON.parse(ratingCtxRaw);
            if (ctx.subject) legacySubject = ctx.subject;
        } catch { /* ignore */ }
    }

    return {
        channelId,
        channelName: channel?.name ?? channelId,
        subject: legacySubject,
        ownerId: ticketData.user_id,
        claimedById: claimedById || null,
        closedById: null,
        closedByIsOwner: false,
        closeReason: null,
        openTime: ticketData.created_at,
        closeTime: ticketData.closed_at,
        rating: ratedRaw ? parseInt(ratedRaw) : null,
        status: 'closed'
    };
}
