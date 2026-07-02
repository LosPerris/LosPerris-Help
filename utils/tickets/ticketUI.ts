import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder, User, Guild, GuildMember, TextChannel, VoiceChannel } from 'discord.js';
import config from '../../config/config';
import { Colors } from '../colors';
import { t } from '../i18n';

/**
 * UTILITY FUNCTIONS FOR EMBEDS
 */
export const createErrorEmbed = (msg: string) => new EmbedBuilder().setColor(Colors.ERROR).setDescription(`❌ **Error:** ${msg}`);
export const createSuccessEmbed = (msg: string) => new EmbedBuilder().setColor(Colors.SUCCESS).setDescription(`✅ ${msg}`);
export const createInfoEmbed = (msg: string, color: any = config.COLOR_THEME) => new EmbedBuilder().setColor(color).setDescription(msg);

/**
 * COMPONENT FACTORIES
 */
export const ticketUI = {
    createErrorEmbed,
    createSuccessEmbed,
    createInfoEmbed,

    getTicketWelcome: async (user: User, guild: Guild, ticketConfig: any, asunto: string, descripcion: string) => {
        const embed = new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.welcomeTitle', { asunto }))
            .setDescription(await t(guild.id, 'tickets.welcomeDesc', { user: user.toString(), descripcion }))
            .setColor(ticketConfig.color_embed || config.COLOR_THEME)
            .setThumbnail(guild.iconURL({ forceStatic: false }))
            .setTimestamp()
            .setFooter({ text: await t(guild.id, 'tickets.footerClaimed', { user: user.username }), iconURL: user.displayAvatarURL() });

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId('ticket_claim').setLabel(await t(guild.id, 'tickets.btnClaim')).setEmoji('🙋‍♂️').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ticket_invite').setLabel(await t(guild.id, 'tickets.btnInvite')).setEmoji('➕').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_voice').setLabel(await t(guild.id, 'tickets.btnVoice')).setEmoji('🔊').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ticket_close').setLabel(await t(guild.id, 'tickets.btnClose')).setEmoji('🔒').setStyle(ButtonStyle.Danger)
        );

        return { embeds: [embed], components: [row] };
    },

    getTicketCreatedReply: async (channel: TextChannel, ticketConfig: any, user: User) => {
        return {
            embeds: [
                new EmbedBuilder()
                    .setTitle(await t(channel.guild.id, 'tickets.createdTitle'))
                    .setDescription(await t(channel.guild.id, 'tickets.createdDesc', { channel: channel.toString() }))
                    .setColor(ticketConfig.color_embed || config.COLOR_THEME)
            ],
            flags: 64 // MessageFlags.Ephemeral
        };
    },

    getInviteMenu: async (guildId: string) => {
        const userSelect = new UserSelectMenuBuilder()
            .setCustomId('ticket_invite_select')
            .setPlaceholder(await t(guildId, 'tickets.inviteSelect'))
            .setMaxValues(1);
        const row = new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(userSelect);
        return { content: await t(guildId, 'tickets.inviteContent'), components: [row] };
    },

    getInviteApprovalRequest: async (inviter: GuildMember, targetUser: User) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`ticket_invite_approve_${targetUser.id}`).setLabel(await t(inviter.guild.id, 'tickets.btnApprove')).setEmoji('✅').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`ticket_invite_reject_${targetUser.id}`).setLabel(await t(inviter.guild.id, 'tickets.btnReject')).setEmoji('❌').setStyle(ButtonStyle.Danger)
        );

        const embed = createInfoEmbed(await t(inviter.guild.id, 'tickets.inviteStaffReq', { inviter: inviter.toString(), target: targetUser.toString() }));
        return { embeds: [embed], components: [row] };
    },

    getTicketClaimedChannel: async (member: GuildMember, guild: Guild) => {
        return new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.claimedTitle'))
            .setDescription(await t(guild.id, 'tickets.claimedDesc', { member: member.toString() }))
            .addFields({ name: await t(guild.id, 'tickets.status'), value: await t(guild.id, 'tickets.statusInProcess'), inline: true })
            .setColor(Colors.WARNING)
            .setThumbnail(member.user.displayAvatarURL({ forceStatic: false }))
            .setTimestamp()
            .setFooter({ text: await t(guild.id, 'tickets.footerClaimed', { user: member.user.username }), iconURL: member.user.displayAvatarURL() });
    },

    getTicketClaimedDM: async (guild: Guild, member: GuildMember) => {
        return new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.dmClaimedTitle'))
            .setDescription(await t(guild.id, 'tickets.dmClaimedDesc', { guild: guild.name }))
            .addFields(
                { name: await t(guild.id, 'tickets.staffInCharge'), value: `${member.user.tag}\n(${member})`, inline: false },
                { name: await t(guild.id, 'tickets.instructions'), value: await t(guild.id, 'tickets.instructionsDesc'), inline: false }
            )
            .setColor(Colors.WARNING)
            .setThumbnail(member.user.displayAvatarURL({ forceStatic: false }))
            .setTimestamp();
    },

    getPauseNotification: async (staffMember: GuildMember) => {
        return new EmbedBuilder()
            .setTitle(await t(staffMember.guild.id, 'tickets.pauseTitle'))
            .setDescription(await t(staffMember.guild.id, 'tickets.pauseDesc', { staff: staffMember.toString() }))
            .setColor(Colors.INFO);
    },

    getResumeNotification: async (staffMember: GuildMember) => {
        return new EmbedBuilder()
            .setTitle(await t(staffMember.guild.id, 'tickets.resumeTitle'))
            .setDescription(await t(staffMember.guild.id, 'tickets.resumeDesc', { staff: staffMember.toString() }))
            .setColor(Colors.SUCCESS);
    },

    getVoiceApprovalRequest: async (member: GuildMember) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`ticket_voice_approve_${member.id}`).setLabel(await t(member.guild.id, 'tickets.btnApprove')).setEmoji('✅').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`ticket_voice_reject_${member.id}`).setLabel(await t(member.guild.id, 'tickets.btnReject')).setEmoji('❌').setStyle(ButtonStyle.Danger)
        );

        const embed = createInfoEmbed(await t(member.guild.id, 'tickets.voiceStaffReq', { member: member.toString() }));
        return { embeds: [embed], components: [row] };
    },

    getVoiceChannelRules: async (guild: Guild, ticketConfig: any) => {
        const embed = new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.voiceRulesTitle'))
            .setDescription(await t(guild.id, 'tickets.voiceRulesDesc'))
            .setColor(ticketConfig.color_embed || config.COLOR_THEME)
            .setThumbnail(guild.iconURL({ forceStatic: false }))
            .setFooter({ text: await t(guild.id, 'tickets.voiceFooter'), iconURL: guild.iconURL() || undefined });

        return embed;
    },

    getVoiceSuccessDM: async (guild: Guild, voiceChannel: VoiceChannel) => {
        return createSuccessEmbed(await t(guild.id, 'tickets.voiceEnabled', { channel: voiceChannel.toString() }));
    },

    getCloseReasonMenu: async (guildId: string, ticketConfig: any, reasons: string[]) => {
        const buttons = await Promise.all(reasons.map(async (r, i) =>
            new ButtonBuilder().setCustomId(`close_reason_${i}`).setLabel(r).setStyle(ButtonStyle.Secondary)
        ));
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'tickets.closeReasonTitle'))
            .setDescription(await t(guildId, 'tickets.closeReasonDesc'))
            .setColor(ticketConfig.color_embed || config.COLOR_THEME);

        return { embeds: [embed], components: [row] };
    },

    getCloseConfirmation: async (guildId: string, selectedReason: string) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId('confirm_yes').setLabel(await t(guildId, 'tickets.btnConfirmClose')).setEmoji('🔒').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('confirm_no').setLabel(await t(guildId, 'tickets.btnCancel')).setEmoji('↩️').setStyle(ButtonStyle.Secondary)
        );

        const embed = new EmbedBuilder()
            .setDescription(await t(guildId, 'tickets.closeConfirmDesc', { reason: selectedReason }))
            .setColor(Colors.WARNING);

        return { embeds: [embed], components: [row] };
    },

    getCloseNotificationBubble: async (guildId: string, selectedReason: string) => {
        return new EmbedBuilder()
            .setTitle(await t(guildId, 'tickets.closeBubbleTitle'))
            .setDescription(await t(guildId, 'tickets.closeBubbleDesc', { reason: selectedReason }))
            .setColor(Colors.ERROR)
            .setTimestamp();
    },

    getLogEmbed: async (channel: TextChannel, ticketOwner: GuildMember | null, member: GuildMember, selectedReason: string, openTime: number, closeTime: number, guild: Guild) => {
        return new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.logTitle'))
            .addFields(
                { name: await t(guild.id, 'tickets.owner'), value: ticketOwner ? `${ticketOwner.user.tag}\n(${ticketOwner.id})` : 'Desconocido', inline: true },
                { name: await t(guild.id, 'tickets.closedBy'), value: `${member.user.tag}\n(${member.id})`, inline: true },
                { name: await t(guild.id, 'tickets.closeReason'), value: `\`${selectedReason}\``, inline: false },
                { name: await t(guild.id, 'tickets.openDate'), value: `<t:${Math.floor(openTime / 1000)}:F>`, inline: true },
                { name: await t(guild.id, 'tickets.closeDate'), value: `<t:${Math.floor(closeTime / 1000)}:F>`, inline: true }
            )
            .setThumbnail(guild.iconURL({ forceStatic: false }))
            .setColor(Colors.ERROR)
            .setFooter({ text: `LosPerris - ID: ${channel.id}` })
            .setTimestamp();
    },

    getTranscriptComponents: async (guildId: string, url: string) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setLabel(await t(guildId, 'tickets.btnTranscript')).setEmoji('📄').setStyle(ButtonStyle.Link).setURL(url),
            new ButtonBuilder().setLabel(await t(guildId, 'tickets.btnDownload')).setEmoji('⬇️').setStyle(ButtonStyle.Link).setURL(`${url}/download`)
        );
        return [row];
    },

    getRatingMenu: async (guild: Guild, logChannelId: string | null) => {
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
            .setTitle(await t(guild.id, 'tickets.rateTitle'))
            .setDescription(await t(guild.id, 'tickets.rateDesc', { guild: guild.name }))
            .setColor(Colors.GENERAL);
        
        return { embeds: [embed], components: [row] };
    },

    getRatingReceivedEmbed: async (guildId: string, rating: number) => {
        return createSuccessEmbed(await t(guildId, 'tickets.rateSuccess', { rating }));
    },

    getRatingLogEmbed: async (guild: Guild, user: User, rating: number) => {
        return new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.rateLogTitle'))
            .setDescription(await t(guild.id, 'tickets.rateLogDesc', { user: user.tag, rating }))
            .setColor(Colors.GENERAL)
            .setTimestamp();
    }
};

export default ticketUI;
