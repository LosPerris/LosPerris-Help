import { ChannelType, MessageFlags, PermissionFlagsBits } from 'discord.js';
import UI from '../../utils/tickets/ticketUI';
import { claimTicket, closeTicket, getTicketConfig } from '../../utils/tickets/ticketSystem';
import { t } from '../../utils/i18n';
import db from '../../config/database';

async function ticketOf(interaction: any) {
    const channel = interaction.channel;
    const guild = interaction.guild;
    if (!channel || !guild || channel.type !== ChannelType.GuildText) return null;
    const config = await getTicketConfig(guild.id, channel.id);
    if (!config) return null;
    return { channel, guild, config };
}

async function deny(interaction: any, key: string) {
    return interaction.reply({
        embeds: [UI.createErrorEmbed(await t(interaction.guild.id, key))],
        flags: MessageFlags.Ephemeral,
    });
}

function isStaff(member: any, config: any) {
    const roles = [config.rol_staff1, config.rol_staff2].filter(Boolean);
    return Boolean(member?.roles?.cache?.hasAny?.(...roles));
}

export async function executeClose(interaction: any) {
    const ticket = await ticketOf(interaction);
    if (!ticket) return deny(interaction, 'tickets.errNotTicketChannel');
    await closeTicket(interaction, ticket.config);
}

export async function executeClaim(interaction: any) {
    const ticket = await ticketOf(interaction);
    if (!ticket) return deny(interaction, 'tickets.errNotTicketChannel');
    await claimTicket(interaction, ticket.config);
}

export async function executeAdd(interaction: any) {
    const ticket = await ticketOf(interaction);
    if (!ticket) return deny(interaction, 'tickets.errNotTicketChannel');
    if (!isStaff(interaction.member, ticket.config)) return deny(interaction, 'tickets.errNotStaff');

    const target = interaction.options.getUser('usuario', true);
    if (target.id === interaction.user.id) return deny(interaction, 'tickets.errInviteSelf');

    const ticketData = await db.getTicketByChannel(ticket.channel.id).catch(() => null);
    if (ticketData && target.id === ticketData.user_id) return deny(interaction, 'tickets.errInviteOwner');

    await ticket.channel.permissionOverwrites.edit(target.id, {
        ViewChannel: true,
        SendMessages: true,
        AttachFiles: true,
    });

    await interaction.reply({
        embeds: [UI.createSuccessEmbed(await t(ticket.guild.id, 'tickets.userAdded', { user: target.toString() }))],
        flags: MessageFlags.Ephemeral,
    });
    await ticket.channel.send({
        embeds: [UI.createSuccessEmbed(await t(ticket.guild.id, 'tickets.userAddedMsg', {
            target: target.toString(),
            user: interaction.user.toString(),
        }))],
    });
}

export async function executeRemove(interaction: any) {
    const ticket = await ticketOf(interaction);
    if (!ticket) return deny(interaction, 'tickets.errNotTicketChannel');
    if (!isStaff(interaction.member, ticket.config)) return deny(interaction, 'tickets.errNotStaff');

    const target = interaction.options.getUser('usuario', true);
    const ticketData = await db.getTicketByChannel(ticket.channel.id).catch(() => null);
    if (ticketData && target.id === ticketData.user_id) return deny(interaction, 'tickets.errInviteOwner');

    await ticket.channel.permissionOverwrites.delete(target.id).catch(() => null);

    await interaction.reply({
        embeds: [UI.createSuccessEmbed(await t(ticket.guild.id, 'tickets.userRemoved', { user: target.toString() }))],
        flags: MessageFlags.Ephemeral,
    });
    await ticket.channel.send({
        embeds: [UI.createSuccessEmbed(await t(ticket.guild.id, 'tickets.userRemovedMsg', {
            target: target.toString(),
            user: interaction.user.toString(),
        }))],
    });
}

export async function executeForceClose(interaction: any) {
    const ticket = await ticketOf(interaction);
    if (!ticket) return deny(interaction, 'tickets.errNotTicketChannel');
    if (!isStaff(interaction.member, ticket.config) && !needsManageChannels(interaction)) {
        return deny(interaction, 'tickets.errNotStaff');
    }

    await interaction.reply({
        embeds: [UI.createSuccessEmbed(await t(ticket.guild.id, 'tickets.forceClosing'))],
        flags: MessageFlags.Ephemeral,
    });

    const ticketData = await db.getTicketByChannel(ticket.channel.id).catch(() => null);
    if (ticketData) await db.closeTicket(ticketData.ticket_id);

    const channelId = ticket.channel.id;
    const guildId = ticket.guild.id;
    const category = ticket.channel.parent;

    await ticket.channel.send({
        embeds: [UI.createInfoEmbed(await t(guildId, 'tickets.forceClosed'))],
    }).catch(() => null);

    setTimeout(async () => {
        await ticket.channel.delete().catch((e: unknown) => console.error('Error deleting force-closed ticket:', e));
        await db.deleteGuildConfig(guildId, `ticket_chan_${channelId}`);
        await db.deleteGuildConfig(guildId, `ticket_claimed_${channelId}`);
        await db.deleteGuildConfig(guildId, `ticket_subject_${channelId}`);
        await db.deleteGuildConfig(guildId, `ticket_paused_${channelId}`);
        if (category) {
            const fresh = await ticket.guild.channels.fetch(category.id).catch(() => null);
            if (fresh && 'children' in fresh && fresh.children.cache.size === 0) {
                await fresh.delete().catch(() => null);
            }
        }
    }, 4000);
}

export function needsManageChannels(interaction: any) {
    return interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels);
}
