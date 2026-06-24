import {
    ChannelType,
    PermissionFlagsBits,
    ComponentType,
    MessageFlags,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ButtonInteraction,
    Client,
    Guild,
    CategoryChannel,
    TextChannel,
    VoiceChannel,
    Message,
    ActionRow,
    MessageActionRowComponentBuilder
} from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';
import axios from 'axios';
import UI from './ticketUI';

/**
 * Creates a new ticket channel
 */
export async function createTicket(interaction: any, ticketConfig: any) {
    const { guild, user } = interaction;
    const categoryName = `Ticket de ${user.username}`;
    const channelName = `🎫┃ticket-${user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

    let category = guild.channels.cache.find((c: any) => c.name === categoryName && c.type === ChannelType.GuildCategory);
    if (!category) {
        try {
            category = await guild.channels.create({ name: categoryName, type: ChannelType.GuildCategory });
        } catch (e) {
            console.error('Error constructing category:', e);
            return interaction.reply({
                embeds: [UI.createErrorEmbed('No se pudo crear la categoría. Revisa mis permisos.')],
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
        return interaction.reply({
            embeds: [UI.createErrorEmbed('No se pudo crear el canal de ticket.')],
            flags: MessageFlags.Ephemeral
        });
    }

    const welcomeMsg = UI.getTicketWelcome(user, guild, ticketConfig);
    await channel.send({ content: `${user} || <@&${ticketConfig.rol_staff1}>`, embeds: welcomeMsg.embeds, components: welcomeMsg.components });

    await db.setGuildConfig(guild.id, `ticket_chan_${channel.id}`, JSON.stringify(ticketConfig));
    await db.createTicket(user.id, guild.id, channel.id);

    const replyMsg = UI.getTicketCreatedReply(channel, ticketConfig, user);
    await interaction.reply(replyMsg);
}

/**
 * Handles claiming a ticket
 */
export async function claimTicket(interaction: ButtonInteraction, ticketConfig: any) {
    const { member, channel, guild } = interaction;
    if (!member || !channel || !guild) return;

    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const guildMember = member as any;

    if (!guildMember.roles.cache.hasAny(...staffRoles)) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed('No tienes permisos de Staff para reclamar este ticket.')],
            flags: MessageFlags.Ephemeral
        });
    }

    const claimedEmbed = UI.getTicketClaimedChannel(guildMember, guild);
    await (channel as TextChannel).send({ embeds: [claimedEmbed] });

    try {
        const message = interaction.message as Message;
        const oldRow = message.components[0] as any;
        const row = ActionRowBuilder.from(oldRow) as ActionRowBuilder<MessageActionRowComponentBuilder>;
        
        const claimBtn = row.components[0] as any;
        claimBtn.setLabel('✅ Atendido').setStyle(ButtonStyle.Secondary).setDisabled(true);
            
        row.addComponents(
             new ButtonBuilder()
                .setCustomId('ticket_pause')
                .setLabel('Pausar')
                .setEmoji('⏸️')
                .setStyle(ButtonStyle.Secondary)
        );

        await message.edit({ components: [row] });
    } catch (e) {
        console.error("Error editing ticket components on claim:", e);
    }

    await interaction.reply({
        embeds: [UI.createSuccessEmbed('Has reclamado este ticket correctamente.')],
        flags: MessageFlags.Ephemeral
    });

    try {
        const ticketData = await db.getTicketByChannel(channel.id);
        if (ticketData) {
            const ticketOwner = await guild.members.fetch(ticketData.user_id).catch(() => null);
            if (ticketOwner) {
                const dmEmbed = UI.getTicketClaimedDM(guild, guildMember);
                await ticketOwner.send({ embeds: [dmEmbed] }).catch(() => { });
            }
        }
    } catch (error) { }
}

/**
 * Handles voice channel creation
 */
export async function createVoiceChannel(interaction: ButtonInteraction, ticketConfig: any) {
    const { member, guild, channel } = interaction;
    if (!member || !guild || !channel) return;

    const textChannel = channel as TextChannel;
    const category = textChannel.parent;

    if (!category) return interaction.reply({ embeds: [UI.createErrorEmbed('No se encontró la categoría del ticket.')], flags: MessageFlags.Ephemeral });

    const ticketData = await db.getTicketByChannel(channel.id);
    const ticketOwnerId = ticketData ? ticketData.user_id : null;
    let ownerName = interaction.user.username;
    
    if (ticketOwnerId) {
        const ownerMember = await guild.members.fetch(ticketOwnerId).catch(() => null);
        if (ownerMember) ownerName = ownerMember.user.username;
    }

    const voiceName = `🔊┃${ownerName}`;
    const existing = category.children.cache.find(c => c.name === voiceName && c.type === ChannelType.GuildVoice);
    if (existing) return interaction.reply({ embeds: [UI.createErrorEmbed(`Ya existe un canal de voz activo: ${existing}`)], flags: MessageFlags.Ephemeral });

    const guildMember = member as any;
    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = guildMember.roles.cache.hasAny(...staffRoles);
    const isOwner = ticketOwnerId === member.user.id;

    if (isStaff) {
        await _createVoiceInternal(interaction, guild, category, ticketOwnerId || member.user.id, ticketConfig);
    } else if (isOwner) {
        const approvalView = UI.getVoiceApprovalRequest(guildMember);
        return interaction.reply({
            embeds: approvalView.embeds,
            components: approvalView.components as any
        });
    } else {
        return interaction.reply({ embeds: [UI.createErrorEmbed('No tienes permiso para solicitar esto.')], flags: MessageFlags.Ephemeral });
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
        if (interaction.isRepliable()) await interaction.followUp({ embeds: [UI.createErrorEmbed('Hubo un error al crear el canal de voz.')], flags: MessageFlags.Ephemeral });
        return;
    }

    const closeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`ticket_voice_close_${voiceChannel.id}`).setLabel('Finalizar Voz').setEmoji('🔇').setStyle(ButtonStyle.Danger)
    );

    const rulesEmbed = UI.getVoiceChannelRules(guild, ticketConfig);

    await voiceChannel.send({ content: `${targetMember || ''}`, embeds: [rulesEmbed], components: [closeRow] });

    if (interaction.isRepliable()) {
        try {
            const msg = { embeds: [UI.createSuccessEmbed(`✅ Canal de voz habilitado: ${voiceChannel}`)], flags: MessageFlags.Ephemeral };
            if (interaction.deferred || interaction.replied) await interaction.followUp(msg);
            else await interaction.reply(msg);
        } catch (e) { }
    }

    if (targetMember) {
        await targetMember.send({
            embeds: [UI.getVoiceSuccessDM(guild, voiceChannel)]
        }).catch(() => { });
    }
}

export async function approveVoiceChannel(interaction: ButtonInteraction, ticketConfig: any) {
    const targetUserId = interaction.customId.split('_').pop() as string;
    await (interaction.message as Message).edit({ components: [] });
    await interaction.reply({ embeds: [UI.createSuccessEmbed(`✅ Solicitud de voz aprobada por ${interaction.user}.`)] });

    const channel = interaction.channel as TextChannel;
    const category = channel?.parent;
    if (category && interaction.guild) await _createVoiceInternal(interaction, interaction.guild, category, targetUserId, ticketConfig);
}

export async function rejectVoiceChannel(interaction: ButtonInteraction) {
    const targetUserId = interaction.customId.split('_').pop() as string;
    await interaction.update({ embeds: [UI.createErrorEmbed(`❌ Solicitud de voz denegada por ${interaction.user}.`)], components: [] });

    try {
        const targetMember = await interaction.guild?.members.fetch(targetUserId).catch(() => null);
        if (targetMember && interaction.guild) await targetMember.send({ embeds: [UI.createErrorEmbed(`❌ Tu solicitud de canal de voz en **${interaction.guild.name}** no fue aprobada.`)] });
    } catch { }
}

export async function closeVoiceChannel(interaction: ButtonInteraction) {
    const voiceChannelId = interaction.customId.replace('ticket_voice_close_', '');
    const voiceChannel = interaction.guild?.channels.cache.get(voiceChannelId) as VoiceChannel;
    if (!voiceChannel) return interaction.reply({ embeds: [UI.createErrorEmbed('El canal ya no existe o fue borrado.')], flags: MessageFlags.Ephemeral });
    await voiceChannel.delete().catch(() => { });
}

export async function togglePauseTicket(interaction: ButtonInteraction, ticketConfig: any) {
    const { channel, guild, member } = interaction;
    if (!channel || !guild || !member) return;

    const guildMember = member as any;
    const textChannel = channel as TextChannel;

    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = guildMember.roles.cache.hasAny(...staffRoles);

    if (!isStaff) return interaction.reply({ embeds: [UI.createErrorEmbed('No tienes permiso para pausar este ticket.')], flags: MessageFlags.Ephemeral });

    const ticketData = await db.getTicketByChannel(channel.id);
    if (!ticketData) return interaction.reply({ embeds: [UI.createErrorEmbed('Error interno: Ticket no encontrado en DB.')], flags: MessageFlags.Ephemeral });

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

        const oldRow = message.components[0] as ActionRow<any>;
        oldRow.components.forEach(comp => {
            const btn = ButtonBuilder.from(comp) as any;
            if (btn.data.custom_id === 'ticket_pause' || btn.data.custom_id === 'ticket_resume') {
                if (currentlyCanSend) { // De Activo a Pausado
                    btn.setCustomId('ticket_resume').setLabel('Reanudar').setEmoji('▶️').setStyle(ButtonStyle.Success);
                } else { // De Pausado a Activo
                    btn.setCustomId('ticket_pause').setLabel('Pausar').setEmoji('⏸️').setStyle(ButtonStyle.Secondary);
                }
            }
            newRow.addComponents(btn);
        });

        await interaction.update({ components: [newRow] });

        const embed = currentlyCanSend ? UI.getPauseNotification(guildMember) : UI.getResumeNotification(guildMember);
        await textChannel.send({ embeds: [embed] });

    } catch (e) {
        console.error("Error pausing ticket:", e);
        if (!interaction.replied && !interaction.deferred) {
             return interaction.reply({ content: '❌ Error modificando permisos o botones.', flags: MessageFlags.Ephemeral });
        }
    }
}

export async function closeTicket(interaction: ButtonInteraction, ticketConfig: any) {
    const { member, channel, guild } = interaction;
    if (!member || !channel || !guild) return;

    const guildMember = member as any;
    const textChannel = channel as TextChannel;

    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = guildMember.roles.cache.hasAny(...staffRoles);

    const reasons = isStaff
        ? ['Problema resuelto', 'Usuario no respondió', 'Ticket no válido/Troll']
        : ['Problema resuelto', 'No fui atendido', 'Ya no ocupo ayuda'];

    const reasonMenu = UI.getCloseReasonMenu(ticketConfig, reasons);

    const reasonMsg = await interaction.reply({
        embeds: reasonMenu.embeds,
        components: reasonMenu.components as any,
        flags: MessageFlags.Ephemeral,
        withResponse: true
    });

    const collector = reasonMsg.resource?.message?.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 60000,
        filter: i => i.customId.startsWith('close_reason_')
    });

    if (!collector) return;

    collector.on('collect', async (i: any) => {
        if (i.replied || i.deferred) return;
        collector.stop();

        const reasonIndex = parseInt(i.customId.split('_').pop() || '0');
        const selectedReason = reasons[reasonIndex] || 'Razón General';

        const confirmView = UI.getCloseConfirmation(selectedReason);

        try {
            await i.update({
                embeds: confirmView.embeds,
                components: confirmView.components as any
            });
        } catch (e) { return; }

        const confirmCollector = reasonMsg.resource?.message?.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 30000,
            filter: btn => btn.customId.startsWith('confirm_')
        });

        if (!confirmCollector) return;

        confirmCollector.on('collect', async (btn: any) => {
            if (btn.replied || btn.deferred) return;
            confirmCollector.stop();

            await btn.update({ embeds: [UI.createSuccessEmbed('🔒 Cerrando ticket y generando transcripción...')], components: [] });

            const bubble = UI.getCloseNotificationBubble(selectedReason);
            await textChannel.send({ embeds: [bubble] });

            const category = textChannel.parent;
            if (category) {
                const ticketData = await db.getTicketByChannel(textChannel.id);
                if (ticketData) {
                    const owner = await guild.members.fetch(ticketData.user_id).catch(() => null);
                    let voiceName = owner ? `🔊┃${owner.user.username}` : `🔊┃ticket-voz`;
                    const voicePart = category.children.cache.find((c: any) => c.name === voiceName && c.type === ChannelType.GuildVoice);
                    if (voicePart) await voicePart.delete().catch(() => { });
                }
            }

            let transcriptUrl: string | null = null;
            if (ticketConfig.canal_logs && config.API_COOKIE) {
                try {
                    const response = await axios.post(`https://api.cookie-api.com/api/transcript?channel_id=${textChannel.id}`, {
                        bot_token: config.TOKEN
                    }, { headers: { 'Authorization': config.API_COOKIE } });
                    if (response.data && response.data.url) transcriptUrl = response.data.url;
                } catch (err: any) { console.error('Transcript API Error:', err.message); }
            }

            const ticketData = await db.getTicketByChannel(textChannel.id);
            const ticketOwner = ticketData ? await guild.members.fetch(ticketData.user_id).catch(() => null) : null;
            const openTime = textChannel.createdTimestamp;
            const closeTime = Date.now();

            const logEmbed = UI.getLogEmbed(textChannel, ticketOwner, guildMember, selectedReason, openTime, closeTime, guild);
            let comps: any[] = [];
            if (transcriptUrl) {
                comps = UI.getTranscriptComponents(transcriptUrl);
            }

            if (ticketConfig.canal_logs) {
                const logChannel = guild.channels.cache.get(ticketConfig.canal_logs) as TextChannel;
                if (logChannel) await logChannel.send({ embeds: [logEmbed], components: comps }).catch(() => { });
            }

            if (ticketOwner) {
                await ticketOwner.send({
                    content: `👋 Hola **${ticketOwner.user.username}**, tu ticket en **${guild.name}** ha finalizado.`,
                    embeds: [logEmbed],
                    components: comps
                }).catch(() => { });
            }

            if (ticketData) await db.closeTicket(ticketData.ticket_id);

            setTimeout(async () => {
                await textChannel.delete().catch(() => { });
                
                await db.deleteGuildConfig(guild.id, `ticket_chan_${textChannel.id}`);
                await db.deleteGuildConfig(guild.id, `ticket_config_${textChannel.id}`);

                if (category && category.children.cache.size === 0) await category.delete().catch(() => { });
            }, 15000);
        });
    });
}

async function getTicketConfig(guildId: string, id: string) {
    let configStr = await db.getGuildConfig(guildId, `ticket_chan_${id}`);
    if (!configStr) configStr = await db.getGuildConfig(guildId, `ticket_panel_${id}`);
    if (!configStr) configStr = await db.getGuildConfig(guildId, `ticket_config_${id}`);

    if (!configStr) return null;
    try {
        return JSON.parse(configStr);
    } catch (e) {
        return null;
    }
}

export async function handleInteraction(interaction: any) {
    const { customId, guild, channel } = interaction;
    if (!guild || !channel) return;

    if (customId === 'ticket_create_btn') {
        const config = await getTicketConfig(guild.id, interaction.message.id);
        if (!config) return interaction.reply({ content: '❌ Error: Configuración no encontrada.', flags: MessageFlags.Ephemeral });
        await createTicket(interaction, config);
    }
    else if (customId === 'ticket_claim') {
        const config = await getTicketConfig(guild.id, channel.id);
        if (config) await claimTicket(interaction, config);
        else await interaction.reply({ content: '❌ Error de configuración.', flags: MessageFlags.Ephemeral });
    }
    else if (customId === 'ticket_voice') {
        const config = await getTicketConfig(guild.id, channel.id);
        if (config) await createVoiceChannel(interaction, config);
    }
    else if (customId.startsWith('ticket_voice_approve_')) {
        const config = await getTicketConfig(guild.id, channel.id);
        if (config) await approveVoiceChannel(interaction, config);
    }
    else if (customId.startsWith('ticket_voice_reject_')) {
        await rejectVoiceChannel(interaction);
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
