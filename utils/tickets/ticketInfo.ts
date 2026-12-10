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
    transcriptUrl?: string | null;
}

export async function isGuildTicketStaff(member: GuildMember, guildId: string): Promise<boolean> {
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;

    try {
        const panels = [
            ...(await db.getGuildConfigsByPrefix(guildId, 'ticket_panel_')),
            ...(await db.getGuildConfigsByPrefix(guildId, 'ticket_config_')),
        ];
        const roleIds = new Set<string>();
        for (const panel of panels) {
            const raw = panel.config_value;
            const data =
                typeof raw === 'string' ? (JSON.parse(raw) as Record<string, unknown>) : (raw as Record<string, unknown>);
            if (!data || typeof data !== 'object') continue;
            if (typeof data.rol_staff1 === 'string') roleIds.add(data.rol_staff1);
            if (typeof data.rol_staff2 === 'string') roleIds.add(data.rol_staff2);
        }
        if (roleIds.size === 0) return false;
        return member.roles.cache.hasAny(...roleIds);
    } catch {
        return false;
    }
}

export async function saveTicketArchive(guildId: string, archive: TicketArchive) {
    await db.saveTicketArchive(guildId, archive);
}

export async function updateTicketArchiveRating(guildId: string, channelId: string, rating: number) {
    await db.updateTicketArchiveRating(guildId, channelId, rating);
}

export async function getTicketDetails(guild: Guild, channelId: string): Promise<TicketArchive | null> {
    // Primero, buscar en el historial (tickets cerrados)
    const archive = await db.getTicketArchive(guild.id, channelId);
    if (archive) {
        return archive as TicketArchive;
    }

    // Si no está en el historial, podría ser un ticket activo
    const ticketData = await db.getTicketByChannel(channelId);
    if (!ticketData || ticketData.guild_id !== guild.id) return null;

    const subject = await db.getGuildConfig(guild.id, `ticket_subject_${channelId}`);
    const claimedById = await db.getGuildConfig(guild.id, `ticket_claimed_${channelId}`);
    const channel = guild.channels.cache.get(channelId);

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
        rating: null,
        status: 'open'
    };
}
