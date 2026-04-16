const {
    ChannelType,
    PermissionFlagsBits,
    ComponentType,
    MessageFlags,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js'); // UI builders moved to ticketUI, but some needed for logic or quick rows
const db = require('../../config/database');
const config = require('../../config/config');
const axios = require('axios');
const UI = require('./ticketUI');

/**
 * Creates a new ticket channel
 */
async function createTicket(interaction, ticketConfig) {
    const { guild, user } = interaction;
    const categoryName = `Ticket de ${user.username}`;
    const channelName = `🎫┃ticket-${user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

    let category = guild.channels.cache.find(c => c.name === categoryName && c.type === ChannelType.GuildCategory);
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

    const overwrites = [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles] },
        { id: ticketConfig.rol_staff1, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
    ];
    if (ticketConfig.rol_staff2) overwrites.push({ id: ticketConfig.rol_staff2, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] });

    let channel;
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

    // Guardamos la config con prefijo 'ticket_chan_' para canales de tickets activos
    await db.setGuildConfig(guild.id, `ticket_chan_${channel.id}`, JSON.stringify(ticketConfig));
    await db.createTicket(user.id, guild.id, channel.id);

    const replyMsg = UI.getTicketCreatedReply(channel, ticketConfig, user);
    await interaction.reply(replyMsg);
}

/**
 * Handles claiming a ticket
 */
async function claimTicket(interaction, ticketConfig) {
    const { member, channel, guild } = interaction;
    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);

    if (!member.roles.cache.hasAny(...staffRoles)) {
        return interaction.reply({
            embeds: [UI.createErrorEmbed('No tienes permisos de Staff para reclamar este ticket.')],
            flags: MessageFlags.Ephemeral
        });
    }

    // Use UI Module
    const claimedEmbed = UI.getTicketClaimedChannel(member, guild);
    await channel.send({ embeds: [claimedEmbed] });

    try {
        const message = interaction.message;
        const row = ActionRowBuilder.from(message.components[0]);
        
        // 1. Convert Claim Button into Attended
        row.components[0]
            .setLabel('✅ Atendido')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true);
            
        // 2. Add Pause Button dynamically after claiming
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
                const dmEmbed = UI.getTicketClaimedDM(guild, member);
                await ticketOwner.send({ embeds: [dmEmbed] }).catch(() => { });
            }
        }
    } catch (error) { }
}

/**
 * Handles voice channel creation
 */
async function createVoiceChannel(interaction, ticketConfig) {
    const { member, guild, channel } = interaction;
    const category = channel.parent;

    if (!category) return interaction.reply({ embeds: [UI.createErrorEmbed('No se encontró la categoría del ticket.')], flags: MessageFlags.Ephemeral });

    const ticketData = await db.getTicketByChannel(channel.id);
    const ticketOwnerId = ticketData ? ticketData.user_id : null;
    let ownerName = member.user.username;
    if (ticketOwnerId) {
        const ownerMember = await guild.members.fetch(ticketOwnerId).catch(() => null);
        if (ownerMember) ownerName = ownerMember.user.username;
    }

    const voiceName = `🔊┃${ownerName}`;
    const existing = category.children.cache.find(c => c.name === voiceName && c.type === ChannelType.GuildVoice);
    if (existing) return interaction.reply({ embeds: [UI.createErrorEmbed(`Ya existe un canal de voz activo: ${existing}`)], flags: MessageFlags.Ephemeral });

    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = member.roles.cache.hasAny(...staffRoles);
    const isOwner = ticketOwnerId === member.id;

    if (isStaff) {
        await _createVoiceInternal(interaction, guild, category, ticketOwnerId || member.id, ticketConfig);
    } else if (isOwner) {
        // Use UI Module
        const approvalView = UI.getVoiceApprovalRequest(member);
        return interaction.reply({
            embeds: approvalView.embeds,
            components: approvalView.components
        });
    } else {
        return interaction.reply({ embeds: [UI.createErrorEmbed('No tienes permiso para solicitar esto.')], flags: MessageFlags.Ephemeral });
    }
}

async function _createVoiceInternal(interaction, guild, category, targetUserId, ticketConfig) {
    const targetMember = await guild.members.fetch(targetUserId).catch(() => null);
    const voiceName = targetMember ? `🔊┃${targetMember.user.username}` : `🔊┃ticket-voz`;

    const overwrites = [
        { id: guild.id, deny: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] },
        { id: ticketConfig.rol_staff1, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] }
    ];
    if (targetMember) overwrites.push({ id: targetMember.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] });
    if (ticketConfig.rol_staff2) overwrites.push({ id: ticketConfig.rol_staff2, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] });

    let voiceChannel;
    try {
        voiceChannel = await guild.channels.create({
            name: voiceName, type: ChannelType.GuildVoice, parent: category.id, permissionOverwrites: overwrites
        });
    } catch (e) {
        if (interaction.isRepliable()) await interaction.followUp({ embeds: [UI.createErrorEmbed('Hubo un error al crear el canal de voz.')], flags: MessageFlags.Ephemeral });
        return;
    }

    // Logic: Close Button
    const closeRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ticket_voice_close_${voiceChannel.id}`).setLabel('Finalizar Voz').setEmoji('🔇').setStyle(ButtonStyle.Danger)
    );

    // UI: Rules Embed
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

async function approveVoiceChannel(interaction, ticketConfig) {
    const targetUserId = interaction.customId.split('_').pop();
    await interaction.message.edit({ components: [] });
    await interaction.reply({ embeds: [UI.createSuccessEmbed(`✅ Solicitud de voz aprobada por ${interaction.user}.`)] });

    const category = interaction.channel.parent;
    if (category) await _createVoiceInternal(interaction, interaction.guild, category, targetUserId, ticketConfig);
}

async function rejectVoiceChannel(interaction) {
    const targetUserId = interaction.customId.split('_').pop();
    await interaction.update({ embeds: [UI.createErrorEmbed(`❌ Solicitud de voz denegada por ${interaction.user}.`)], components: [] });

    try {
        const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
        if (targetMember) await targetMember.send({ embeds: [UI.createErrorEmbed(`❌ Tu solicitud de canal de voz en **${interaction.guild.name}** no fue aprobada.`)] });
    } catch { }
}

async function closeVoiceChannel(interaction) {
    const voiceChannelId = interaction.customId.replace('ticket_voice_close_', '');
    const voiceChannel = interaction.guild.channels.cache.get(voiceChannelId);
    if (!voiceChannel) return interaction.reply({ embeds: [UI.createErrorEmbed('El canal ya no existe o fue borrado.')], flags: MessageFlags.Ephemeral });
    await voiceChannel.delete().catch(() => { });
}

/**
 * Handles toggling channel permissions to pause/unpause ticket chatting
 */
async function togglePauseTicket(interaction, ticketConfig) {
    const { channel, guild, member } = interaction;
    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = member.roles.cache.hasAny(...staffRoles);

    if (!isStaff) return interaction.reply({ embeds: [UI.createErrorEmbed('No tienes permiso para pausar este ticket.')], flags: MessageFlags.Ephemeral });

    const ticketData = await db.getTicketByChannel(channel.id);
    if (!ticketData) return interaction.reply({ embeds: [UI.createErrorEmbed('Error interno: Ticket no encontrado en DB.')], flags: MessageFlags.Ephemeral });

    const ownerId = ticketData.user_id;

    // Obtener los permisos del canal actual para saber en qué estado estamos
    let currentlyCanSend = true; // asume verdadero
    const overwrites = channel.permissionOverwrites.cache.get(ownerId);
    if (overwrites) {
        if (overwrites.deny.has(PermissionFlagsBits.SendMessages)) currentlyCanSend = false;
    }

    try {
        // Bloquear o Desbloquear en Discord
        await channel.permissionOverwrites.edit(ownerId, { SendMessages: !currentlyCanSend });
        
        // Reconstruir la fila de botones de manera ultra-segura (evita errores JSON de Discord API)
        const message = interaction.message;
        const newRow = new ActionRowBuilder();

        message.components[0].components.forEach(comp => {
            const btn = ButtonBuilder.from(comp);
            if (btn.data.custom_id === 'ticket_pause' || btn.data.custom_id === 'ticket_resume') {
                if (currentlyCanSend) { // De Activo a Pausado
                    btn.setCustomId('ticket_resume').setLabel('Reanudar').setEmoji('▶️').setStyle(ButtonStyle.Success);
                } else { // De Pausado a Activo
                    btn.setCustomId('ticket_pause').setLabel('Pausar').setEmoji('⏸️').setStyle(ButtonStyle.Secondary);
                }
            }
            newRow.addComponents(btn);
        });

        // Actualizar el mensaje usando el objeto Interaction (es más estable que message.edit)
        await interaction.update({ components: [newRow] });

        // Enviar la notificación al canal
        const embed = currentlyCanSend ? UI.getPauseNotification(member) : UI.getResumeNotification(member);
        await channel.send({ embeds: [embed] });

    } catch (e) {
        console.error("Error pausing ticket:", e);
        if (!interaction.replied && !interaction.deferred) {
             return interaction.reply({ content: '❌ Error modificando permisos o botones.', flags: MessageFlags.Ephemeral });
        }
    }
}

/**
 * Handles ticket closing flow
 */
async function closeTicket(interaction, ticketConfig) {
    const { member, channel, guild } = interaction;
    const staffRoles = [ticketConfig.rol_staff1, ticketConfig.rol_staff2].filter(Boolean);
    const isStaff = member.roles.cache.hasAny(...staffRoles);

    const reasons = isStaff
        ? ['Problema resuelto', 'Usuario no respondió', 'Ticket no válido/Troll']
        : ['Problema resuelto', 'No fui atendido', 'Ya no ocupo ayuda'];

    // UI Module
    const reasonMenu = UI.getCloseReasonMenu(ticketConfig, reasons);

    const reasonMsg = await interaction.reply({
        embeds: reasonMenu.embeds,
        components: reasonMenu.components,
        flags: MessageFlags.Ephemeral,
        withResponse: true
    });

    const collector = reasonMsg.resource.message.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 60000,
        filter: i => i.customId.startsWith('close_reason_')
    });

    collector.on('collect', async i => {
        if (i.replied || i.deferred) return;
        collector.stop();

        const reasonIndex = parseInt(i.customId.split('_').pop());
        const selectedReason = reasons[reasonIndex] || 'Razón General';

        // UI Module
        const confirmView = UI.getCloseConfirmation(selectedReason);

        try {
            await i.update({
                embeds: confirmView.embeds,
                components: confirmView.components
            });
        } catch (e) { return; }

        const confirmCollector = reasonMsg.resource.message.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 30000,
            filter: btn => btn.customId.startsWith('confirm_')
        });

        confirmCollector.on('collect', async btn => {
            if (btn.replied || btn.deferred) return;
            confirmCollector.stop();

            // Confirmed
            await btn.update({ embeds: [UI.createSuccessEmbed('🔒 Cerrando ticket y generando transcripción...')], components: [] });

            // Notify in channel
            const bubble = UI.getCloseNotificationBubble(selectedReason);
            await channel.send({ embeds: [bubble] });

            // Clean voice
            const category = channel.parent;
            if (category) {
                const ticketData = await db.getTicketByChannel(channel.id);
                if (ticketData) {
                    const owner = await guild.members.fetch(ticketData.user_id).catch(() => null);
                    let voiceName = owner ? `🔊┃${owner.user.username}` : `🔊┃ticket-voz`;
                    const voicePart = category.children.cache.find(c => c.name === voiceName && c.type === ChannelType.GuildVoice);
                    if (voicePart) await voicePart.delete().catch(() => { });
                }
            }

            // Transcript
            let transcriptUrl = null;
            if (ticketConfig.canal_logs && config.API_COOKIE) {
                try {
                    const response = await axios.post(`https://api.cookie-api.com/api/transcript?channel_id=${channel.id}`, {
                        bot_token: config.TOKEN
                    }, { headers: { 'Authorization': config.API_COOKIE } });
                    if (response.data && response.data.url) transcriptUrl = response.data.url;
                } catch (err) { console.error('Transcript API Error:', err.message); }
            }

            // Embed for Logs/DM
            const ticketData = await db.getTicketByChannel(channel.id);
            const ticketOwner = ticketData ? await guild.members.fetch(ticketData.user_id).catch(() => null) : null;
            const openTime = Math.floor(channel.createdTimestamp / 1000);
            const closeTime = Math.floor(Date.now() / 1000);

            // UI Module
            const logEmbed = UI.getLogEmbed(channel, ticketOwner, member, selectedReason, openTime, closeTime, guild);
            let comps = [];
            if (transcriptUrl) {
                comps = UI.getTranscriptComponents(transcriptUrl);
            }

            if (ticketConfig.canal_logs) {
                const logChannel = guild.channels.cache.get(ticketConfig.canal_logs);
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
                await channel.delete().catch(() => { });
                
                // Limpieza de DB (intentar con todos los prefijos posibles para seguridad)
                await db.deleteGuildConfig(guild.id, `ticket_chan_${channel.id}`);
                await db.deleteGuildConfig(guild.id, `ticket_config_${channel.id}`); // Legacy

                if (category && category.children.cache.size === 0) await category.delete().catch(() => { });
            }, 15000);
        });
    });
}

/**
 * Robustly retrieves ticket configuration checking multiple possible prefixes
 */
async function getTicketConfig(guildId, id) {
    // 1. Try new 'ticket_chan_' (direct channel config)
    let configStr = await db.getGuildConfig(guildId, `ticket_chan_${id}`);
    
    // 2. Try new 'ticket_panel_' (panel message config)
    if (!configStr) configStr = await db.getGuildConfig(guildId, `ticket_panel_${id}`);
    
    // 3. Fallback to old 'ticket_config_' (heritage)
    if (!configStr) configStr = await db.getGuildConfig(guildId, `ticket_config_${id}`);

    if (!configStr) return null;
    try {
        return JSON.parse(configStr);
    } catch (e) {
        return null;
    }
}

async function handleInteraction(interaction) {
    const { customId, guild, channel } = interaction;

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

module.exports = { createTicket, claimTicket, createVoiceChannel, closeVoiceChannel, togglePauseTicket, closeTicket, approveVoiceChannel, rejectVoiceChannel, handleInteraction };
