import {
    ChannelType,
    PermissionFlagsBits,
    ComponentType,
    MessageFlags,
  ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    ButtonInteraction,
    Client,
    Guild,
    CategoryChannel,
    TextChannel,
    VoiceChannel,
    Message,
    ActionRow,
    MessageActionRowComponentBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ModalActionRowComponentBuilder
} from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';
import UI, { TicketRatingContext } from './ticketUI';
import { saveTicketArchive, updateTicketArchiveRating } from './ticketInfo';
import { generateTicketTranscript, transcriptFlags } from './transcriptSystem';
import { t } from '../i18n';

async function getTicketSubject(textChannel: TextChannel, client: Client): Promise<string> {
    try {
        const stored = await db.getGuildConfig(textChannel.guild.id, `ticket_subject_${textChannel.id}`);
        if (stored) return stored;
    } catch { /* fallback below */ }

    try {
        const msgs = await textChannel.messages.fetch({ limit: 15 });
        const welcome = msgs.find(m => m.author.id === client.user?.id && m.embeds[0]?.title);
        if (welcome?.embeds[0]?.title) {
            const match = welcome.embeds[0].title.match(/Ticket:\s*(.+)/i);
            if (match?.[1]) return match[1].trim();
        }
    } catch (e) {
        console.error('Error fetching ticket subject:', e);
    }
    return textChannel.name;
}

function parseRatingCustomId(customId: string) {
    const parts = customId.split('_');
    return {
        rating: parseInt(parts[2]),
        guildId: parts[3],
        logChannelId: parts[4],
        channelId: parts[5] || null,
        claimedById: parts[6] && parts[6] !== 'none' ? parts[6] : null
    };
}

function parseInviteActionCustomId(customId: string, action: 'approve' | 'reject') {
    const prefix = action === 'approve' ? 'ticket_invite_approve_' : 'ticket_invite_reject_';
    const rest = customId.replace(prefix, '');
    const [targetUserId, inviterId] = rest.split('_');
    return { targetUserId, inviterId: inviterId || null };
}

function getStaffRoles(ticketConfig: any) {
    return [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
}

function memberIsStaff(guildMember: any, ticketConfig: any) {
    const roles = getStaffRoles(ticketConfig);
    return roles.length > 0 && guildMember.roles.cache.hasAny(...roles);
}

async function deleteCategoryVoiceChannels(category: CategoryChannel) {
    const voiceChannels = category.children.cache.filter(c => c.type === ChannelType.GuildVoice);
    for (const vc of voiceChannels.values()) {
        await vc.delete().catch((e) => console.error('Error deleting voice channel:', e));
    }
}

/**
 * Creates a new ticket channel
 */
export async function createTicket(interaction: any, ticketConfig: any, asunto: string, descripcion: string) {
    const { guild, user } = interaction;

    const existingTicket = await db.getOpenTicketByUser(user.id, guild.id);
    if (existingTicket) {
        const existingChannel = guild.channels.cache.get(existingTicket.channel_id) as TextChannel | undefined;
        if (existingChannel) {
            return interaction.reply({
                embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errAlreadyOpen', { channel: existingChannel.toString() }))],
                flags: MessageFlags.Ephemeral
            });
        }
        await db.closeTicket(existingTicket.ticket_id);
    }

    const categoryName = `Ticket de ${user.username}`;
    const channelName = `🎫┃ticket-${user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

    let category = guild.channels.cache.find((c: any) => c.name === categoryName && c.type === ChannelType.GuildCategory);
    if (!category) {
        try {
            category = await guild.channels.create({ name: categoryName, type: ChannelType.GuildCategory });
        } catch (e) {
            console.error('Error constructing category:', e);
            return interaction.reply({
                embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errorCategory'))],
                flags: MessageFlags.Ephemeral
            });
        }
    }

    const overwrites: any[] = [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles] },
        { id: ticketConfig.rol_staff1, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
    ];
    if (ticketConfig.rol_staff2) overwrites.push({ id: ticketConfig.rol_staff2, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] });

    let channel: TextChannel;
    try {
        channel = await guild.channels.create({
            name: channelName, parent: category.id, type: ChannelType.GuildText, permissionOverwrites: overwrites
        });
    } catch (e) {
        console.error('Error creating ticket channel:', e);
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errorChannel'))],
            flags: MessageFlags.Ephemeral
        });
    }

    const welcomeMsg = await UI.getTicketWelcome(user, guild, ticketConfig, asunto, descripcion, channel);
    const pings = `${user} || <@&${ticketConfig.rol_staff1}>`;
    await channel.send({
        content: (welcomeMsg.content ? `${pings}\n\n${welcomeMsg.content}` : pings).slice(0, 2000),
        embeds: welcomeMsg.embeds,
        components: welcomeMsg.components,
        // Solo avisa al autor y al rol de staff; el asunto/descripción del usuario no puede mencionar a nadie más.
        allowedMentions: { users: [user.id], roles: [ticketConfig.rol_staff1].filter(Boolean) },
    });

    await db.setGuildConfig(guild.id, `ticket_chan_${channel.id}`, JSON.stringify(ticketConfig));
    await db.setGuildConfig(guild.id, `ticket_subject_${channel.id}`, asunto);
    await db.createTicket(user.id, guild.id, channel.id);

    const replyMsg = await UI.getTicketCreatedReply(channel, ticketConfig, user);
    await interaction.reply(replyMsg);
}

/**
 * Handles claiming a ticket
 */
export async function claimTicket(interaction: any, ticketConfig: any) {
    const { member, channel, guild } = interaction;
    if (!member || !channel || !guild) return;

    const staffRoles = getStaffRoles(ticketConfig);
    const guildMember = member as any;

    if (!memberIsStaff(guildMember, ticketConfig)) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errNotStaff'))],
            flags: MessageFlags.Ephemeral
        });
    }

    const existingClaim = await db.getGuildConfig(guild.id, `ticket_claimed_${channel.id}`);
    if (existingClaim) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errAlreadyClaimed'))],
            flags: MessageFlags.Ephemeral
        });
    }

    const textChannel = channel as TextChannel;
    let sourceMessage: Message | null = (interaction as ButtonInteraction).message ?? null;
    if (!sourceMessage) {
        const recent = await textChannel.messages.fetch({ limit: 30 }).catch(() => null);
        sourceMessage = recent?.find((m) =>
            m.components.some((row) =>
                row.type === ComponentType.ActionRow &&
                row.components.some((c) => 'customId' in c && c.customId === 'ticket_claim')
            )
        ) ?? null;
    }

    const welcomeRow = sourceMessage?.components[0] as ActionRow<any> | undefined;
    const claimBtn = welcomeRow?.components[0] as any;
    if (claimBtn?.disabled) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errAlreadyClaimed'))],
            flags: MessageFlags.Ephemeral
        });
    }

    await db.setGuildConfig(guild.id, `ticket_claimed_${channel.id}`, guildMember.user.id);

    if (sourceMessage) {
        try {
            const message = sourceMessage;
            const oldRow = message.components[0] as ActionRow<any>;
            const row = new ActionRowBuilder<MessageActionRowComponentBuilder>();

            const btnAttendedLabel = await t(guild.id, 'tickets.btnAttended');
            const btnPauseLabel = await t(guild.id, 'tickets.btnPause');

            oldRow.components.forEach((comp, idx) => {
                const btn = ButtonBuilder.from(comp) as any;
                if (idx === 0) {
                    btn.setLabel(btnAttendedLabel).setStyle(ButtonStyle.Secondary).setDisabled(true);
                }
                row.addComponents(btn);
            });

            row.addComponents(
                new ButtonBuilder()
                    .setCustomId('ticket_pause')
                    .setLabel(btnPauseLabel)
                    .setEmoji('⏸️')
                    .setStyle(ButtonStyle.Secondary)
            );

            const updatedEmbed = message.embeds[0]
                ? EmbedBuilder.from(message.embeds[0]).setFooter({
                    text: await t(guild.id, 'tickets.footerClaimed', { user: guildMember.user.username }),
                    iconURL: guildMember.user.displayAvatarURL()
                })
                : undefined;

            await message.edit({
                embeds: updatedEmbed ? [updatedEmbed] : message.embeds,
                components: [row]
            });
        } catch (e) {
            console.error('Error editing ticket components on claim:', e);
            await db.deleteGuildConfig(guild.id, `ticket_claimed_${channel.id}`);
            return interaction.reply({
                embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errClaimFailed'))],
                flags: MessageFlags.Ephemeral
            });
        }
    }

    const claimTicketData = await db.getTicketByChannel(channel.id).catch(() => null);
    const claimCtx = { ownerId: claimTicketData?.user_id ?? null, ticketConfig, channel: textChannel };
    await textChannel.send(await UI.getTicketClaimedChannel(guildMember, guild, claimCtx));

    await interaction.reply({
        embeds: [UI.createSuccessEmbed(await t(guild.id, 'tickets.claimSuccess'))],
        flags: MessageFlags.Ephemeral
    });

    try {
        if (claimTicketData) {
            const ticketOwner = await guild.members.fetch(claimTicketData.user_id).catch(() => null);
            if (ticketOwner) {
                const dm = await UI.getTicketClaimedDM(guild, guildMember, {
                    owner: ticketOwner,
                    ticketConfig,
                    channel: textChannel,
                });
                await ticketOwner.send(dm).catch((e: unknown) => console.error('Error sending claim DM:', e));
            }
        }
    } catch (error) {
        console.error('Error fetching ticket data for claim DM:', error);
    }
}

/**
 * Handles voice channel creation
 */
export async function createVoiceChannel(interaction: ButtonInteraction, ticketConfig: any) {
    const { member, guild, channel } = interaction;
    if (!member || !guild || !channel) return;

    const textChannel = channel as TextChannel;
    const category = textChannel.parent;

    if (!category) return interaction.reply({ embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errCategoryNotFound'))], flags: MessageFlags.Ephemeral });

    const ticketData = await db.getTicketByChannel(channel.id);
    const ticketOwnerId = ticketData ? ticketData.user_id : null;
    let ownerName = interaction.user.username;
    
    if (ticketOwnerId) {
        const ownerMember = await guild.members.fetch(ticketOwnerId).catch(() => null);
        if (ownerMember) ownerName = ownerMember.user.username;
    }

    const voiceName = `🔊┃${ownerName}`;
    const existing = category.children.cache.find(c => c.name === voiceName && c.type === ChannelType.GuildVoice);
    if (existing) return interaction.reply({ embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errVoiceActive', { channel: existing.toString() }))], flags: MessageFlags.Ephemeral });

    const guildMember = member as any;
    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = guildMember.roles.cache.hasAny(...staffRoles);
    const isOwner = ticketOwnerId === member.user.id;

    if (isStaff) {
        await _createVoiceInternal(interaction, guild, category, ticketOwnerId || member.user.id, ticketConfig);
    } else if (isOwner) {
        const approvalView = await UI.getVoiceApprovalRequest(guildMember);
        return interaction.reply({
            embeds: approvalView.embeds,
            components: approvalView.components as any
        });
    } else {
        return interaction.reply({ embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errNoPermReq'))], flags: MessageFlags.Ephemeral });
    }
}

async function _createVoiceInternal(interaction: any, guild: Guild, category: CategoryChannel, targetUserId: string, ticketConfig: any) {
    const targetMember = await guild.members.fetch(targetUserId).catch(() => null);
    const voiceName = targetMember ? `🔊┃${targetMember.user.username}` : `🔊┃ticket-voz`;

    const overwrites: any[] = [
        { id: guild.id, deny: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] },
        { id: ticketConfig.rol_staff1, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] }
    ];
    if (targetMember) overwrites.push({ id: targetMember.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] });
    if (ticketConfig.rol_staff2) overwrites.push({ id: ticketConfig.rol_staff2, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] });

    let voiceChannel: VoiceChannel;
    try {
        voiceChannel = await guild.channels.create({
            name: voiceName, type: ChannelType.GuildVoice, parent: category.id, permissionOverwrites: overwrites
        });
    } catch (e) {
        console.error('Error creating voice channel:', e);
        if (interaction.isRepliable()) await interaction.followUp({ embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errVoiceCreate'))], flags: MessageFlags.Ephemeral });
        return;
    }

    const btnEndVoice = await t(guild.id, 'tickets.btnEndVoice');
    const closeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`ticket_voice_close_${voiceChannel.id}`).setLabel(btnEndVoice).setEmoji('🔇').setStyle(ButtonStyle.Danger)
    );

    const rulesEmbed = await UI.getVoiceChannelRules(guild, ticketConfig);

    await voiceChannel.send({ content: `${targetMember || ''}`, embeds: [rulesEmbed], components: [closeRow] });

    if (interaction.isRepliable()) {
        try {
            const msg = { embeds: [UI.createSuccessEmbed(await t(guild.id, 'tickets.voiceHabilitado', { channel: voiceChannel.toString() }))], flags: MessageFlags.Ephemeral };
            if (interaction.deferred) await interaction.editReply(msg);
            else if (interaction.replied) await interaction.followUp(msg);
            else await interaction.reply(msg);
        } catch (e) {
            console.error('Error sending voice channel confirmation:', e);
        }
    }

    if (targetMember) {
        await targetMember.send({
            embeds: [await UI.getVoiceSuccessDM(guild, voiceChannel)]
        }).catch((e) => console.error('Error sending voice DM to target:', e));
    }
}

export async function approveVoiceChannel(interaction: ButtonInteraction, ticketConfig: any) {
    const { guild, member, channel } = interaction;
    if (!guild || !member || !channel) return;

    const guildMember = member as any;
    if (!memberIsStaff(guildMember, ticketConfig)) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errStaffApprove'))],
            flags: MessageFlags.Ephemeral
        });
    }

    const targetUserId = interaction.customId.split('_').pop() as string;
    const textChannel = channel as TextChannel;
    const category = textChannel.parent;

    if (!category) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errCategoryNotFound'))],
            flags: MessageFlags.Ephemeral
        });
    }

    await (interaction.message as Message).edit({ components: [] });
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    await _createVoiceInternal(interaction, guild, category, targetUserId, ticketConfig);
}

export async function rejectVoiceChannel(interaction: ButtonInteraction, ticketConfig: any) {
    const { guild, member } = interaction;
    if (!guild || !member) return;

    const guildMember = member as any;
    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    if (!guildMember.roles.cache.hasAny(...staffRoles)) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errStaffReject'))],
            flags: MessageFlags.Ephemeral
        });
    }

    const targetUserId = interaction.customId.split('_').pop() as string;
    await interaction.update({ embeds: [UI.createErrorEmbed(await t(interaction.guild!.id, 'tickets.voiceDeniedBy', { user: interaction.user.toString() }))], components: [] });

    try {
        const targetMember = await interaction.guild?.members.fetch(targetUserId).catch(() => null);
        if (targetMember && interaction.guild) {
            await targetMember.send({ embeds: [UI.createErrorEmbed(await t(interaction.guild.id, 'tickets.voiceDmDenied', { guild: interaction.guild.name }))] }).catch((e: any) => console.error('Error sending rejection DM:', e));
        }
    } catch (error) {
        console.error('Error rejecting voice channel:', error);
    }
}

export async function closeVoiceChannel(interaction: ButtonInteraction) {
    const { guild, member, channel } = interaction;
    if (!guild || !member || !channel) return;

    const voiceChannelId = interaction.customId.replace('ticket_voice_close_', '');
    const voiceChannel = guild.channels.cache.get(voiceChannelId) as VoiceChannel;
    if (!voiceChannel) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errVoiceGone'))],
            flags: MessageFlags.Ephemeral
        });
    }

    const category = voiceChannel.parent;
    const textChannel = category?.children.cache.find(
        (c) => c.type === ChannelType.GuildText && c.name.includes('ticket')
    ) as TextChannel | undefined;

    if (textChannel) {
        const configStr = await db.getGuildConfig(guild.id, `ticket_chan_${textChannel.id}`);
        const ticketConfig = configStr ? JSON.parse(configStr) : null;
        const ticketData = await db.getTicketByChannel(textChannel.id);
        const guildMember = member as any;
        const staffRoles = ticketConfig ? [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean) : [];
        const isStaff = staffRoles.length > 0 && guildMember.roles.cache.hasAny(...staffRoles);
        const isOwner = ticketData?.user_id === member.user.id;

        if (!isStaff && !isOwner) {
            return interaction.reply({
                embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errVoiceClosePerm'))],
                flags: MessageFlags.Ephemeral
            });
        }
    }

    await voiceChannel.delete().catch((e) => console.error('Error deleting voice channel:', e));
    await interaction.reply({
        embeds: [UI.createSuccessEmbed(await t(guild.id, 'tickets.voiceClosed'))],
        flags: MessageFlags.Ephemeral
    });
}

export async function togglePauseTicket(interaction: ButtonInteraction, ticketConfig: any) {
    const { channel, guild, member } = interaction;
    if (!channel || !guild || !member) return;

    const guildMember = member as any;
    const textChannel = channel as TextChannel;

    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = guildMember.roles.cache.hasAny(...staffRoles);

    if (!isStaff) return interaction.reply({ embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errPausePerm'))], flags: MessageFlags.Ephemeral });

    const ticketData = await db.getTicketByChannel(channel.id);
    if (!ticketData) return interaction.reply({ embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errInternalDb'))], flags: MessageFlags.Ephemeral });

    const ownerId = ticketData.user_id;

    let currentlyCanSend = true; 
    const overwrites = textChannel.permissionOverwrites.cache.get(ownerId);
    if (overwrites) {
        if (overwrites.deny.has(PermissionFlagsBits.SendMessages)) currentlyCanSend = false;
    }

    try {
        await textChannel.permissionOverwrites.edit(ownerId, { SendMessages: !currentlyCanSend });
        
        const message = interaction.message as Message;
        const newRow = new ActionRowBuilder<MessageActionRowComponentBuilder>();

        const btnResumeLabel = await t(guild.id, 'tickets.btnResume');
        const btnPauseLabel = await t(guild.id, 'tickets.btnPause');

        const oldRow = message.components[0] as ActionRow<any>;
        oldRow.components.forEach(comp => {
            const btn = ButtonBuilder.from(comp) as any;
            if (btn.data.custom_id === 'ticket_pause' || btn.data.custom_id === 'ticket_resume') {
                if (currentlyCanSend) { // De Activo a Pausado
                    btn.setCustomId('ticket_resume').setLabel(btnResumeLabel).setEmoji('▶️').setStyle(ButtonStyle.Success);
                } else { // De Pausado a Activo
                    btn.setCustomId('ticket_pause').setLabel(btnPauseLabel).setEmoji('⏸️').setStyle(ButtonStyle.Secondary);
                }
            }
            newRow.addComponents(btn);
        });

        await interaction.update({ components: [newRow] });

        if (currentlyCanSend) {
            await db.setGuildConfig(guild.id, `ticket_paused_${textChannel.id}`, guildMember.user.id);
        } else {
            await db.deleteGuildConfig(guild.id, `ticket_paused_${textChannel.id}`);
        }

        const noticeCtx = { ownerId, ticketConfig, channel: textChannel };
        const notice = currentlyCanSend
            ? await UI.getPauseNotification(guildMember, noticeCtx)
            : await UI.getResumeNotification(guildMember, noticeCtx);
        await textChannel.send(notice);

    } catch (e) {
        console.error("Error pausing ticket:", e);
        if (!interaction.replied && !interaction.deferred) {
             return interaction.reply({ content: await t(guild.id, 'tickets.errModPerms'), flags: MessageFlags.Ephemeral });
        }
    }
}

export async function closeTicket(interaction: any, ticketConfig: any) {
    const { member, channel, guild } = interaction;
    if (!member || !channel || !guild) return;

    const guildMember = member as any;
    const textChannel = channel as TextChannel;

    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = guildMember.roles.cache.hasAny(...staffRoles);

    const ticketData = await db.getTicketByChannel(channel.id);
    const isOwner = ticketData?.user_id === member.user.id;

    if (!isStaff && !isOwner) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errNoPermClose'))],
            flags: MessageFlags.Ephemeral
        });
    }

    const reasons = isStaff
        ? [await t(guild.id, 'tickets.reasonResuelto'), await t(guild.id, 'tickets.reasonNoResp'), await t(guild.id, 'tickets.reasonTroll')]
        : [await t(guild.id, 'tickets.reasonResuelto'), await t(guild.id, 'tickets.reasonNoAttended'), await t(guild.id, 'tickets.reasonNoHelp')];

    const reasonMenu = await UI.getCloseReasonMenu(guild.id, ticketConfig, reasons);

    const reasonMsg = await interaction.reply({
        embeds: reasonMenu.embeds,
        components: reasonMenu.components as any,
        flags: MessageFlags.Ephemeral,
        withResponse: true
    });

    const collector = reasonMsg.resource?.message?.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 60000,
        filter: (i: { user: { id: string }; customId: string }) => i.user.id === interaction.user.id && i.customId.startsWith('close_reason_')
    });

    if (!collector) return;

    collector.on('collect', async (i: any) => {
        if (i.replied || i.deferred) return;
        collector.stop();

        const reasonIndex = parseInt(i.customId.split('_').pop() || '0');
        const selectedReason = reasons[reasonIndex] || await t(guild.id, 'tickets.reasonGeneral');

        const confirmView = await UI.getCloseConfirmation(guild.id, selectedReason);

        try {
            await i.update({
                embeds: confirmView.embeds,
                components: confirmView.components as any
            });
        } catch (e) {
            console.error('Error updating close confirmation:', e);
            return;
        }

        const confirmCollector = reasonMsg.resource?.message?.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 30000,
            filter: (btn: { user: { id: string }; customId: string }) => btn.user.id === interaction.user.id && btn.customId.startsWith('confirm_')
        });

        if (!confirmCollector) return;

        confirmCollector.on('collect', async (btn: any) => {
            if (btn.replied || btn.deferred) return;
            confirmCollector.stop();

            if (btn.customId === 'confirm_no') {
                await btn.update({
                    embeds: [UI.createInfoEmbed(await t(guild.id, 'tickets.closeCancelled'))],
                    components: []
                });
                return;
            }

            await btn.update({ embeds: [UI.createSuccessEmbed(await t(guild.id, 'tickets.closingTranscript'))], components: [] });

            const bubbleTicket = await db.getTicketByChannel(textChannel.id).catch(() => null);
            await textChannel.send(await UI.getCloseNotificationBubble(guild, selectedReason, guildMember, {
                ownerId: bubbleTicket?.user_id ?? null,
                ticketConfig,
                channel: textChannel,
            }));

            const category = textChannel.parent;
            if (category) {
                await deleteCategoryVoiceChannels(category);
            }

            const ticketData = bubbleTicket; // misma fila que el aviso de cierre: sin segunda consulta
            const ticketOwner = ticketData ? await guild.members.fetch(ticketData.user_id).catch(() => null) : null;
            const openTime = textChannel.createdTimestamp;
            const closeTime = Date.now();

            const closerMember = btn.member as any;
            const claimedById = await db.getGuildConfig(guild.id, `ticket_claimed_${textChannel.id}`);
            const claimedBy = claimedById ? await guild.members.fetch(claimedById).catch(() => null) : null;
            const ticketSubject = await getTicketSubject(textChannel, interaction.client);

            const flags = transcriptFlags(ticketConfig);
            let transcriptUrl: string | null = null;
            let transcriptComps: any[] = [];

            if (flags.enabled) {
                try {
                    const generated = await generateTicketTranscript(textChannel, {
                        guildName: guild.name,
                        subject: ticketSubject,
                    });
                    transcriptUrl = generated.url;
                    if (transcriptUrl) {
                        transcriptComps = await UI.getTranscriptComponents(guild.id, transcriptUrl);
                    }
                } catch (err: any) {
                    console.error('Transcript generate error:', err?.message || err);
                }
            }

            const logEmbed = await UI.getLogEmbed(textChannel, ticketOwner, closerMember, selectedReason, openTime, closeTime, guild, claimedBy);

            if (ticketConfig.canal_logs && flags.toLogs) {
                const logChannel = guild.channels.cache.get(ticketConfig.canal_logs) as TextChannel;
                if (logChannel) {
                    await logChannel
                        .send({
                            embeds: [logEmbed],
                            components: transcriptComps,
                        })
                        .catch((e) => console.error('Error sending log to channel:', e));
                }
            } else if (ticketConfig.canal_logs && !flags.toLogs) {
                // Logs de cierre sin transcript
                const logChannel = guild.channels.cache.get(ticketConfig.canal_logs) as TextChannel;
                if (logChannel) {
                    await logChannel
                        .send({ embeds: [logEmbed] })
                        .catch((e) => console.error('Error sending log to channel:', e));
                }
            }

            if (ticketData && ticketOwner) {
                await saveTicketArchive(guild.id, {
                    channelId: textChannel.id,
                    channelName: textChannel.name,
                    subject: ticketSubject,
                    ownerId: ticketOwner.user.id,
                    claimedById: claimedById || null,
                    closedById: closerMember.user.id,
                    closedByIsOwner: ticketOwner.id === closerMember.id,
                    closeReason: selectedReason,
                    openTime,
                    closeTime,
                    rating: null,
                    status: 'closed',
                    transcriptUrl,
                });
            }

            if (ticketOwner) {
                const dmPayload: any = {
                    content: await t(guild.id, 'tickets.dmClosed', {
                        user: ticketOwner.user.username,
                        guild: guild.name,
                    }),
                    embeds: [logEmbed],
                };
                if (flags.dmOwner && flags.enabled) {
                    dmPayload.components = transcriptComps;
                }
                const dmMessage = await ticketOwner.send(dmPayload).catch((e: unknown) => console.error('Error sending close DM:', e));

                if (dmMessage && ticketConfig.pedir_valoracion) {
                    const ratingCtx: TicketRatingContext = {
                        channelId: textChannel.id,
                        channelName: textChannel.name,
                        subject: ticketSubject,
                        claimedById: claimedById || null,
                        logChannelId: ticketConfig.canal_logs
                    };
                    const ratingUI = await UI.getRatingMenu(guild, ratingCtx);
                    await ticketOwner.send({
                        embeds: ratingUI.embeds,
                        components: ratingUI.components as any
                    }).catch((e: unknown) => console.error('Error sending rating menu:', e));
                }
            }

            if (ticketData) await db.closeTicket(ticketData.ticket_id);

            setTimeout(async () => {
                await textChannel.delete().catch((e) => console.error('Error deleting ticket channel:', e));
                
                await db.deleteGuildConfig(guild.id, `ticket_chan_${textChannel.id}`);
                await db.deleteGuildConfig(guild.id, `ticket_config_${textChannel.id}`);
                await db.deleteGuildConfig(guild.id, `ticket_claimed_${textChannel.id}`);
                await db.deleteGuildConfig(guild.id, `ticket_subject_${textChannel.id}`);
                await db.deleteGuildConfig(guild.id, `ticket_paused_${textChannel.id}`);

                if (category) {
                    const freshCategory = await guild.channels.fetch(category.id).catch(() => null) as CategoryChannel | null;
                    if (freshCategory && freshCategory.children.cache.size === 0) {
                        await freshCategory.delete().catch((e) => console.error('Error deleting empty category:', e));
                    }
                }
            }, 15000);
        });
    });
}

export async function getTicketConfig(guildId: string, id: string) {
    let raw = await db.getGuildConfig(guildId, `ticket_chan_${id}`);
    if (!raw) raw = await db.getGuildConfig(guildId, `ticket_panel_${id}`);
    if (!raw) raw = await db.getGuildConfig(guildId, `ticket_config_${id}`);

    if (raw == null || raw === '') return null;
    if (typeof raw === 'object') return raw;
    if (typeof raw !== 'string') return null;
    try {
        return JSON.parse(raw);
    } catch (e) {
        console.error('Error parsing ticket config JSON:', e);
        return null;
    }
}

export async function handleInteraction(interaction: any) {
    const { customId, guild, channel } = interaction;

    if (customId.startsWith('ticket_rate_')) {
        const { rating, guildId, logChannelId, channelId, claimedById } = parseRatingCustomId(customId);

        if (!channelId) {
            return interaction.update({
                embeds: [UI.createErrorEmbed(await t(guildId, 'tickets.errRatingExpired'))],
                components: []
            });
        }

        const archive = await db.getTicketArchive(guildId, channelId);

        if (!archive) {
             return interaction.update({
                 embeds: [UI.createErrorEmbed(await t(guildId, 'tickets.errRatingExpired'))],
                 components: []
             });
        }

        if (archive.rating !== null) {
            return interaction.update({
                embeds: [UI.createErrorEmbed(await t(guildId, 'tickets.errAlreadyRated'))],
                components: []
            });
        }

        if (archive.ownerId && archive.ownerId !== interaction.user.id) {
            return interaction.update({
                embeds: [UI.createErrorEmbed(await t(guildId, 'tickets.errNotTicketOwner'))],
                components: []
            });
        }
        
        await interaction.update({ embeds: [await UI.getRatingReceivedEmbed(guildId, rating)], components: [] });
        await db.updateTicketArchiveRating(guildId, channelId, rating);

        if (logChannelId && logChannelId !== 'none') {
            try {
                const targetGuild = await interaction.client.guilds.fetch(guildId);
                const logChannel = targetGuild.channels.cache.get(logChannelId);
                if (logChannel) {
                    const ratingCtx: TicketRatingContext = {
                        channelId: channelId,
                        channelName: archive.channelName,
                        subject: archive.subject,
                        claimedById: archive.claimedById,
                        logChannelId
                    };

                    await logChannel.send({ embeds: [await UI.getRatingLogEmbed(targetGuild, interaction.user, rating, ratingCtx)] });
                }
            } catch(e) {
                console.error('Error sending rating log:', e);
            }
        }
        return;
    }

    if (!guild || !channel) return;

    if (customId === 'ticket_create_btn') {
        const config = await getTicketConfig(guild.id, interaction.message.id);
        if (!config) return interaction.reply({ content: await t(guild.id, 'tickets.errConfigNotFound'), flags: MessageFlags.Ephemeral });
        
        const modalTitle = await t(guild.id, 'tickets.modalTitle');
        const modal = new ModalBuilder()
            .setCustomId(`ticket_modal_${interaction.message.id}`)
            .setTitle(modalTitle.substring(0, 45));

        const asuntoInput = new TextInputBuilder()
            .setCustomId('ticket_asunto')
            .setLabel(await t(guild.id, 'tickets.modalSubject'))
            .setStyle(TextInputStyle.Short)
            .setMaxLength(100)
            .setRequired(true);

        const descInput = new TextInputBuilder()
            .setCustomId('ticket_desc')
            .setLabel(await t(guild.id, 'tickets.modalDesc'))
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(1000)
            .setRequired(true);

        const row1 = new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(asuntoInput);
        const row2 = new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(descInput);
        
        modal.addComponents(row1, row2);
        await interaction.showModal(modal);
    }
    else if (customId.startsWith('ticket_modal_')) {
        const panelMsgId = customId.replace('ticket_modal_', '');
        const config = await getTicketConfig(guild.id, panelMsgId);
        if (!config) return interaction.reply({ content: await t(guild.id, 'tickets.errConfig'), flags: MessageFlags.Ephemeral });
        
        const asunto = interaction.fields.getTextInputValue('ticket_asunto');
        const desc = interaction.fields.getTextInputValue('ticket_desc');

        await createTicket(interaction, config, asunto, desc);
    }
    else if (customId === 'ticket_claim') {
        const config = await getTicketConfig(guild.id, channel.id);
        if (config) await claimTicket(interaction, config);
        else await interaction.reply({ content: await t(guild.id, 'tickets.errConfig'), flags: MessageFlags.Ephemeral });
    }
    else if (customId === 'ticket_invite') {
        const config = await getTicketConfig(guild.id, channel.id);
        if (!config) return;

        const ticketData = await db.getTicketByChannel(channel.id);
        const isOwner = ticketData?.user_id === interaction.user.id;
        const guildMember = interaction.member as any;
        const staffRoles = [config.rol_staff1, config.rol_staff2].filter(Boolean);
        const isStaff = guildMember.roles.cache.hasAny(...staffRoles);

        if (!isStaff && !isOwner) {
            return interaction.reply({
                embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errNoPermInvite'))],
                flags: MessageFlags.Ephemeral
            });
        }

        const menu = await UI.getInviteMenu(guild.id);
        await interaction.reply({ content: menu.content, components: menu.components as any, flags: MessageFlags.Ephemeral });
    }
    else if (customId === 'ticket_invite_select') {
        const targetUserId = interaction.values[0];
        const targetMember = await guild.members.fetch(targetUserId).catch(() => null);
        if (!targetMember) return interaction.reply({ content: await t(guild.id, 'tickets.userNotFound'), flags: MessageFlags.Ephemeral });
        
        const config = await getTicketConfig(guild.id, channel.id);
        if (!config) return interaction.reply({ content: await t(guild.id, 'tickets.errConfig'), flags: MessageFlags.Ephemeral });

        const ticketData = await db.getTicketByChannel(channel.id);
        const isOwner = ticketData?.user_id === interaction.user.id;
        
        const guildMember = interaction.member as any;
        const isStaff = memberIsStaff(guildMember, config);

        if (targetUserId === interaction.user.id) {
            return interaction.update({
                content: await t(guild.id, 'tickets.errInviteSelf'),
                components: []
            });
        }

        if (ticketData && targetUserId === ticketData.user_id) {
            return interaction.update({
                content: await t(guild.id, 'tickets.errInviteOwner'),
                components: []
            });
        }

        if (isStaff) {
            await (channel as TextChannel).permissionOverwrites.edit(targetUserId, {
                ViewChannel: true,
                SendMessages: true,
                AttachFiles: true
            });
            await interaction.update({ content: await t(guild.id, 'tickets.userAdded', { user: targetMember.toString() }), components: [] });
            await channel.send({ embeds: [UI.createSuccessEmbed(await t(guild.id, 'tickets.userAddedMsg', { target: targetMember.toString(), user: interaction.user.toString() }))] });
        } else if (isOwner) {
            await interaction.update({ content: await t(guild.id, 'tickets.inviteSent', { user: targetMember.toString() }), components: [] });
            const approvalView = await UI.getInviteApprovalRequest(guildMember, targetMember.user);
            await channel.send({ embeds: approvalView.embeds, components: approvalView.components as any });
        } else {
            await interaction.update({ content: await t(guild.id, 'tickets.errNoPermInvite'), components: [] });
        }
    }
    else if (customId.startsWith('ticket_invite_approve_')) {
        const { targetUserId } = parseInviteActionCustomId(customId, 'approve');
        
        const config = await getTicketConfig(guild.id, channel.id);
        const guildMember = interaction.member as any;
        const isStaff = config ? memberIsStaff(guildMember, config) : false;

        if (!isStaff) return interaction.reply({ content: await t(guild.id, 'tickets.errStaffApprove'), flags: MessageFlags.Ephemeral });

        await (channel as TextChannel).permissionOverwrites.edit(targetUserId, {
            ViewChannel: true,
            SendMessages: true,
            AttachFiles: true
        });

        await interaction.update({ embeds: [UI.createSuccessEmbed(await t(guild.id, 'tickets.inviteApproved', { target: targetUserId }))], components: [] });
    }
    else if (customId.startsWith('ticket_invite_reject_')) {
        const { targetUserId, inviterId } = parseInviteActionCustomId(customId, 'reject');
        const config = await getTicketConfig(guild.id, channel.id);
        const guildMember = interaction.member as any;
        const isStaff = config ? memberIsStaff(guildMember, config) : false;

        if (!isStaff) return interaction.reply({ content: await t(guild.id, 'tickets.errStaffReject'), flags: MessageFlags.Ephemeral });

        await interaction.update({ embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.inviteRejected', { user: interaction.user.toString() }))], components: [] });

        if (inviterId) {
            const inviter = await guild.members.fetch(inviterId).catch(() => null);
            if (inviter) {
                await inviter.send({
                    embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.inviteRejectedDm', { target: `<@${targetUserId}>`, staff: interaction.user.toString() }))]
                }).catch(() => {});
            }
        }
    }
    else if (customId === 'ticket_voice') {
        const config = await getTicketConfig(guild.id, channel.id);
        if (!config) return;

        const ticketData = await db.getTicketByChannel(channel.id);
        const isOwner = ticketData?.user_id === interaction.user.id;
        const guildMember = interaction.member as any;
        const isStaff = memberIsStaff(guildMember, config);

        if (!isStaff && !isOwner) {
            return interaction.reply({
                embeds: [UI.createErrorEmbed(await t(guild.id, 'tickets.errNoPermReq'))],
                flags: MessageFlags.Ephemeral
            });
        }

        await createVoiceChannel(interaction, config);
    }
    else if (customId.startsWith('ticket_voice_approve_')) {
        const config = await getTicketConfig(guild.id, channel.id);
        if (config) await approveVoiceChannel(interaction, config);
    }
    else if (customId.startsWith('ticket_voice_reject_')) {
        const config = await getTicketConfig(guild.id, channel.id);
        if (config) await rejectVoiceChannel(interaction, config);
    }
    else if (customId.startsWith('ticket_voice_close_')) {
        await closeVoiceChannel(interaction);
    }
    else if (customId === 'ticket_pause' || customId === 'ticket_resume') {
        const config = await getTicketConfig(guild.id, channel.id);
        if (config) await togglePauseTicket(interaction, config);
    }
    else if (customId === 'ticket_close') {
        const config = await getTicketConfig(guild.id, channel.id);
        if (config) await closeTicket(interaction, config);
    }
}

export default { createTicket, claimTicket, createVoiceChannel, closeVoiceChannel, togglePauseTicket, closeTicket, approveVoiceChannel, rejectVoiceChannel, handleInteraction };
