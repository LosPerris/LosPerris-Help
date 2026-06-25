import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder, User, Guild, GuildMember, TextChannel, VoiceChannel } from 'discord.js';
import config from '../../config/config';

/**
 * UTILITY FUNCTIONS FOR EMBEDS
 */
export const createErrorEmbed = (msg: string) => new EmbedBuilder().setColor('Red').setDescription(`❌ **Error:** ${msg}`);
export const createSuccessEmbed = (msg: string) => new EmbedBuilder().setColor('Green').setDescription(`✅ ${msg}`);
export const createInfoEmbed = (msg: string, color: any = config.COLOR_THEME) => new EmbedBuilder().setColor(color).setDescription(msg);

/**
 * COMPONENT FACTORIES
 */
export const ticketUI = {
    // --- Ayudantes genéricos ---
    createErrorEmbed,
    createSuccessEmbed,
    createInfoEmbed,

    // --- Creación de Ticket ---
    getTicketWelcome: (user: User, guild: Guild, ticketConfig: any, asunto: string, descripcion: string) => {
        const embed = new EmbedBuilder()
            .setTitle(`🎫 Ticket: ${asunto}`)
            .setDescription(`¡Hola ${user}! 👋\n\nGracias por contactar con nuestro equipo. Un miembro del **Staff** te atenderá en breve.\n\n📝 **Problema detallado:**\n\`\`\`\n${descripcion}\n\`\`\``)
            .setColor(ticketConfig.color_embed || config.COLOR_THEME)
            .setThumbnail(guild.iconURL({ forceStatic: false }))
            .setTimestamp()
            .setFooter({ text: `LosPerris - Ticket de ${user.username}`, iconURL: user.displayAvatarURL() });

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId('ticket_claim').setLabel('Reclamar').setEmoji('🙋‍♂️').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ticket_invite').setLabel('Invitar').setEmoji('➕').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_voice').setLabel('Voz').setEmoji('🔊').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ticket_close').setLabel('Cerrar').setEmoji('🔒').setStyle(ButtonStyle.Danger)
        );

        return { embeds: [embed], components: [row] };
    },

    getTicketCreatedReply: (channel: TextChannel, ticketConfig: any, user: User) => {
        return {
            embeds: [
                new EmbedBuilder()
                    .setTitle('🎫 Ticket Abierto')
                    .setDescription(`Puedes ir a tu ticket aquí: ${channel}`)
                    .setColor(ticketConfig.color_embed || config.COLOR_THEME)
            ],
            flags: 64 // MessageFlags.Ephemeral
        };
    },

    getInviteMenu: () => {
        const userSelect = new UserSelectMenuBuilder()
            .setCustomId('ticket_invite_select')
            .setPlaceholder('Selecciona al usuario que deseas invitar...')
            .setMaxValues(1);
        const row = new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(userSelect);
        return { content: 'Selecciona al usuario para invitarlo al ticket:', components: [row] };
    },

    getInviteApprovalRequest: (inviter: GuildMember, targetUser: User) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`ticket_invite_approve_${targetUser.id}`).setLabel('Aprobar').setEmoji('✅').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`ticket_invite_reject_${targetUser.id}`).setLabel('Rechazar').setEmoji('❌').setStyle(ButtonStyle.Danger)
        );

        const embed = createInfoEmbed(`📢 ${inviter} quiere invitar a ${targetUser} al ticket.\n**Staff:** ¿Autorizan esta solicitud?`);
        return { embeds: [embed], components: [row] };
    },

    // --- Reclamación de Ticket ---
    getTicketClaimedChannel: (member: GuildMember, guild: Guild) => {
        return new EmbedBuilder()
            .setTitle('🙋‍♂️ ¡Ticket Reclamado!')
            .setDescription(`Este ticket será atendido personalmente por ${member}.`)
            .addFields({ name: '🛡️ Estado', value: 'En proceso de atención', inline: true })
            .setColor('Orange')
            .setThumbnail(member.user.displayAvatarURL({ forceStatic: false }))
            .setTimestamp()
            .setFooter({ text: `LosPerris - Atendido por ${member.user.username}`, iconURL: member.user.displayAvatarURL() });
    },

    getTicketClaimedDM: (guild: Guild, member: GuildMember) => {
        return new EmbedBuilder()
            .setTitle('👨‍💻 Ticket Atendido')
            .setDescription(`Tu ticket en **${guild.name}** ha sido asignado.`)
            .addFields(
                { name: '👤 Staff a cargo', value: `${member.user.tag}\n(${member})`, inline: false },
                { name: '📝 Instrucciones', value: 'Por favor espera sus indicaciones en el canal del ticket.', inline: false }
            )
            .setColor('Orange')
            .setThumbnail(member.user.displayAvatarURL({ forceStatic: false }))
            .setTimestamp();
    },

    // --- Notificaciones de Pausa / Reanudación de Ticket ---
    getPauseNotification: (staffMember: GuildMember) => {
        return new EmbedBuilder()
            .setTitle('⏸️ Ticket Pausado')
            .setDescription(`El staff ${staffMember} ha pausado temporalmente este ticket.\nEl creador del ticket no puede enviar mensajes hasta que se reanude.`)
            .setColor('Grey');
    },

    getResumeNotification: (staffMember: GuildMember) => {
        return new EmbedBuilder()
            .setTitle('▶️ Ticket Reanudado')
            .setDescription(`El staff ${staffMember} ha reanudado este ticket.\nYa puedes volver a escribir.`)
            .setColor('Green');
    },

    // --- Canales de Voz ---
    getVoiceApprovalRequest: (member: GuildMember) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`ticket_voice_approve_${member.id}`).setLabel('Aprobar').setEmoji('✅').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`ticket_voice_reject_${member.id}`).setLabel('Rechazar').setEmoji('❌').setStyle(ButtonStyle.Danger)
        );

        const embed = createInfoEmbed(`📢 ${member} ha solicitado un canal de voz.\n**Staff:** ¿Autorizan esta solicitud?`);
        return { embeds: [embed], components: [row] };
    },

    getVoiceChannelRules: (guild: Guild, ticketConfig: any) => {
        const embed = new EmbedBuilder()
            .setTitle('📢 Soporte por Voz')
            .setDescription('**Normas de convivencia:**\n1️⃣ Respeta a los miembros del Staff.\n2️⃣ Mantén la calma y sé paciente.\n3️⃣ No grites ni satures el micrófono.\n\n*El canal se borrará al cerrar el ticket.*')
            .setColor(ticketConfig.color_embed || config.COLOR_THEME)
            .setThumbnail(guild.iconURL({ forceStatic: false }))
            .setFooter({ text: 'LosPerris - Sistema de Voz', iconURL: guild.iconURL() || undefined });

        return embed;
    },

    getVoiceSuccessDM: (guild: Guild, voiceChannel: VoiceChannel) => {
        return createSuccessEmbed(`🔊 **Canal de Voz Habilitado**\nEntra aquí: ${voiceChannel}`);
    },

    // --- Sistema de Cierre ---
    getCloseReasonMenu: (ticketConfig: any, reasons: string[]) => {
        const buttons = reasons.map((r, i) =>
            new ButtonBuilder().setCustomId(`close_reason_${i}`).setLabel(r).setStyle(ButtonStyle.Secondary)
        );
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);

        const embed = new EmbedBuilder()
            .setTitle('❓ Motivo de Cierre')
            .setDescription('Selecciona la razón para cerrar este ticket.')
            .setColor(ticketConfig.color_embed || config.COLOR_THEME);

        return { embeds: [embed], components: [row] };
    },

    getCloseConfirmation: (selectedReason: string) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId('confirm_yes').setLabel('Sí, Cerrar Ticket').setEmoji('🔒').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('confirm_no').setLabel('Cancelar').setEmoji('↩️').setStyle(ButtonStyle.Secondary)
        );

        const embed = new EmbedBuilder()
            .setDescription(`🚨 **¿Estás seguro?**\nVas a cerrar el ticket por: **${selectedReason}**`)
            .setColor('Yellow');

        return { embeds: [embed], components: [row] };
    },

    getCloseNotificationBubble: (selectedReason: string) => {
        return new EmbedBuilder()
            .setTitle('🔒 Ticket Cerrado')
            .setDescription(`El ticket se cerrará en **15 segundos**.\n\n🗂️ **Motivo:** ${selectedReason}`)
            .setColor('Red')
            .setTimestamp();
    },

    getLogEmbed: (channel: TextChannel, ticketOwner: GuildMember | null, member: GuildMember, selectedReason: string, openTime: number, closeTime: number, guild: Guild) => {
        return new EmbedBuilder()
            .setTitle('📕 Registro de Ticket Cerrado')
            .addFields(
                { name: '👤 Propietario', value: ticketOwner ? `${ticketOwner.user.tag}\n(${ticketOwner.id})` : 'Desconocido', inline: true },
                { name: '🛡️ Cerrado por', value: `${member.user.tag}\n(${member.id})`, inline: true },
                { name: '📝 Razón de Cierre', value: `\`${selectedReason}\``, inline: false },
                { name: '📅 Fecha Apertura', value: `<t:${Math.floor(openTime / 1000)}:F>`, inline: true },
                { name: '🔒 Fecha Cierre', value: `<t:${Math.floor(closeTime / 1000)}:F>`, inline: true }
            )
            .setThumbnail(guild.iconURL({ forceStatic: false }))
            .setColor('Red')
            .setFooter({ text: `LosPerris - ID: ${channel.id}` })
            .setTimestamp();
    },

    getTranscriptComponents: (url: string) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setLabel('Ver Transcripción').setEmoji('📄').setStyle(ButtonStyle.Link).setURL(url),
            new ButtonBuilder().setLabel('Descargar').setEmoji('⬇️').setStyle(ButtonStyle.Link).setURL(`${url}/download`)
        );
        return [row];
    },

    // --- Sistema de Valoraciones ---
    getRatingMenu: (guild: Guild, logChannelId: string | null) => {
        const gId = guild.id;
        const lcId = logChannelId || 'none';

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`ticket_rate_1_${gId}_${lcId}`).setLabel('⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`ticket_rate_2_${gId}_${lcId}`).setLabel('⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`ticket_rate_3_${gId}_${lcId}`).setLabel('⭐⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`ticket_rate_4_${gId}_${lcId}`).setLabel('⭐⭐⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`ticket_rate_5_${gId}_${lcId}`).setLabel('⭐⭐⭐⭐⭐').setStyle(ButtonStyle.Secondary)
        );

        const embed = new EmbedBuilder()
            .setTitle('🌟 ¡Tu opinión nos importa!')
            .setDescription(`Tu ticket en **${guild.name}** ha finalizado.\nPor favor, califica la atención recibida por nuestro Staff.`)
            .setColor('Purple');
        
        return { embeds: [embed], components: [row] };
    },

    getRatingReceivedEmbed: (rating: number) => {
        return createSuccessEmbed(`¡Gracias por tu valoración de **${rating} estrellas**!`);
    },

    getRatingLogEmbed: (guild: Guild, user: User, rating: number, logMsgId?: string) => {
        return new EmbedBuilder()
            .setTitle('🌟 Nueva Valoración de Ticket')
            .setDescription(`El usuario **${user.tag}** ha calificado el soporte con **${rating} / 5 estrellas**.`)
            .setColor('Purple')
            .setTimestamp();
    }
};

export default ticketUI;
