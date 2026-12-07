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

    const member = interaction.member;
    const roles = [ticket.config.rol_staff1, ticket.config.rol_staff2].filter(Boolean);
    if (!member?.roles?.cache?.hasAny?.(...roles)) {
        return deny(interaction, 'tickets.errNotStaff');
    }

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

export function needsManageChannels(interaction: any) {
    return interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels);
}
