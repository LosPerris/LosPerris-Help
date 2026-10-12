import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder, User, Guild, GuildMember, TextChannel, VoiceChannel } from 'discord.js';
import config from '../../config/config';
import { Colors } from '../colors';
import { t } from '../i18n';
import type { TicketArchive } from './ticketInfo';
import { resolveTicketWelcomeText } from '../customMessages';
import { resolveStyle, withOptionalThumbnail } from '../embedStyle';

export interface TicketRatingContext {
    channelId: string;
    channelName: string;
    subject: string;
    claimedById: string | null;
    logChannelId: string | null;
}

function buildRatingCustomId(rating: number, ctx: TicketRatingContext, guildId: string) {
    const lcId = ctx.logChannelId || 'none';
    const staffId = ctx.claimedById || 'none';
    return `ticket_rate_${rating}_${guildId}_${lcId}_${ctx.channelId}_${staffId}`;
}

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
        const [text, { style, imageUrl }] = await Promise.all([
            resolveTicketWelcomeText(guild.id, {
                user: user.toString(),
                asunto,
                descripcion,
                guild: guild.name,
            }),
            // The footer is the ticket status that claiming rewrites, so it isn't customizable.
            resolveStyle(guild.id, 'ticket_welcome', { keepFooter: true }),
        ]);

        const embeds: EmbedBuilder[] = [];
        let content: string | undefined;
        if (style.asEmbed) {
            const embed = new EmbedBuilder()
                .setDescription(text.description.slice(0, 4096) || '\u200b')
                .setColor(ticketConfig.color_embed || Colors.TICKET)
                .setTimestamp()
                .setFooter({ text: await t(guild.id, 'tickets.footerPending'), iconURL: guild.iconURL() || undefined });
            if (text.title.trim()) embed.setTitle(text.title.trim().slice(0, 256));
            withOptionalThumbnail(embed, guild.iconURL({ forceStatic: false }), style.thumbnail);
            if (imageUrl) embed.setImage(imageUrl);
            embeds.push(embed);
        } else {
            const lines = [text.title.trim() ? `**${text.title.trim()}**` : '', text.description.trim()].filter(Boolean);
            content = lines.join('\n');
        }

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId('ticket_claim').setLabel(await t(guild.id, 'tickets.btnClaim')).setEmoji('🙋‍♂️').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ticket_invite').setLabel(await t(guild.id, 'tickets.btnInvite')).setEmoji('➕').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_voice').setLabel(await t(guild.id, 'tickets.btnVoice')).setEmoji('🔊').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ticket_close').setLabel(await t(guild.id, 'tickets.btnClose')).setEmoji('🔒').setStyle(ButtonStyle.Danger)
        );

        return { content, embeds, components: [row] };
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
            new ButtonBuilder().setCustomId(`ticket_invite_approve_${targetUser.id}_${inviter.id}`).setLabel(await t(inviter.guild.id, 'tickets.btnApprove')).setEmoji('✅').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`ticket_invite_reject_${targetUser.id}_${inviter.id}`).setLabel(await t(inviter.guild.id, 'tickets.btnReject')).setEmoji('❌').setStyle(ButtonStyle.Danger)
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

    getLogEmbed: async (channel: TextChannel, ticketOwner: GuildMember | null, member: GuildMember, selectedReason: string, openTime: number, closeTime: number, guild: Guild, claimedBy: GuildMember | null = null) => {
        const isOwnerClosing = ticketOwner !== null && member.id === ticketOwner.id;
        const closedByLabel = isOwnerClosing
            ? await t(guild.id, 'tickets.closedByOwner')
            : await t(guild.id, 'tickets.closedByStaff');

        const fields = [
            { name: await t(guild.id, 'tickets.owner'), value: ticketOwner ? `${ticketOwner.user.tag}\n(${ticketOwner.id})` : await t(guild.id, 'tickets.unknown'), inline: true },
            { name: closedByLabel, value: `${member.user.tag}\n(${member.id})`, inline: true },
        ];

        if (claimedBy) {
            fields.push({ name: await t(guild.id, 'tickets.attendedBy'), value: `${claimedBy.user.tag}\n(${claimedBy.id})`, inline: true });
        } else {
            fields.push({ name: await t(guild.id, 'tickets.attendedBy'), value: await t(guild.id, 'tickets.notClaimed'), inline: true });
        }

        fields.push(
            { name: await t(guild.id, 'tickets.closeReason'), value: `\`${selectedReason}\``, inline: false },
            { name: await t(guild.id, 'tickets.openDate'), value: `<t:${Math.floor(openTime / 1000)}:F>`, inline: true },
            { name: await t(guild.id, 'tickets.closeDate'), value: `<t:${Math.floor(closeTime / 1000)}:F>`, inline: true }
        );

        return new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.logTitle'))
            .addFields(fields)
            .setThumbnail(guild.iconURL({ forceStatic: false }))
            .setColor(Colors.ERROR)
            .setFooter({ text: `LosPerris - Ticket ID: ${channel.id}` })
            .setTimestamp();
    },

    getTranscriptComponents: async (guildId: string, url: string) => {
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setLabel(await t(guildId, 'tickets.btnTranscript')).setEmoji('📄').setStyle(ButtonStyle.Link).setURL(url),
            new ButtonBuilder().setLabel(await t(guildId, 'tickets.btnDownload')).setEmoji('⬇️').setStyle(ButtonStyle.Link).setURL(`${url}/download`)
        );
        return [row];
    },

    getRatingMenu: async (guild: Guild, ctx: TicketRatingContext) => {
        const gId = guild.id;
        const staffMention = ctx.claimedById ? `<@${ctx.claimedById}>` : await t(guild.id, 'tickets.notClaimed');

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(buildRatingCustomId(1, ctx, gId)).setLabel('⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(buildRatingCustomId(2, ctx, gId)).setLabel('⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(buildRatingCustomId(3, ctx, gId)).setLabel('⭐⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(buildRatingCustomId(4, ctx, gId)).setLabel('⭐⭐⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(buildRatingCustomId(5, ctx, gId)).setLabel('⭐⭐⭐⭐⭐').setStyle(ButtonStyle.Secondary)
        );

        const embed = new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.rateTitle'))
            .setDescription(await t(guild.id, 'tickets.rateDesc', { guild: guild.name }))
            .addFields(
                { name: await t(guild.id, 'tickets.rateTicketSubject'), value: ctx.subject, inline: false },
                { name: await t(guild.id, 'tickets.rateTicketId'), value: `\`${ctx.channelId}\``, inline: true },
                { name: await t(guild.id, 'tickets.rateTicketStaff'), value: staffMention, inline: true }
            )
            .setColor(Colors.GENERAL);
        
        return { embeds: [embed], components: [row] };
    },

    getRatingReceivedEmbed: async (guildId: string, rating: number) => {
        return createSuccessEmbed(await t(guildId, 'tickets.rateSuccess', { rating }));
    },

    getRatingLogEmbed: async (guild: Guild, user: User, rating: number, ctx: TicketRatingContext) => {
        const staffValue = ctx.claimedById
            ? `<@${ctx.claimedById}>`
            : await t(guild.id, 'tickets.notClaimed');

        return new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.rateLogTitle'))
            .setDescription(await t(guild.id, 'tickets.rateLogDesc', { user: user.tag, rating }))
            .addFields(
                { name: await t(guild.id, 'tickets.rateTicketSubject'), value: ctx.subject, inline: false },
                { name: await t(guild.id, 'tickets.rateTicketId'), value: `\`${ctx.channelId}\``, inline: true },
                { name: await t(guild.id, 'tickets.rateTicketChannel'), value: `\`${ctx.channelName}\``, inline: true },
                { name: await t(guild.id, 'tickets.rateTicketStaff'), value: staffValue, inline: true },
                { name: await t(guild.id, 'tickets.rateTicketOwner'), value: `${user.tag}\n(${user.id})`, inline: true }
            )
            .setColor(Colors.GENERAL)
            .setFooter({ text: `LosPerris - Ticket ID: ${ctx.channelId}` })
            .setTimestamp();
    },

    getTicketInfoEmbed: async (guild: Guild, info: TicketArchive) => {
        const isOpen = info.status === 'open';
        const statusLabel = isOpen
            ? await t(guild.id, 'tickets.infoStatusOpen')
            : await t(guild.id, 'tickets.infoStatusClosed');

        const ownerLine = `<@${info.ownerId}> (\`${info.ownerId}\`)`;
        const staffLine = info.claimedById
            ? `<@${info.claimedById}> (\`${info.claimedById}\`)`
            : await t(guild.id, 'tickets.notClaimed');

        let closedByLine = await t(guild.id, 'tickets.infoNotClosed');
        if (info.closedById) {
            const label = info.closedByIsOwner
                ? await t(guild.id, 'tickets.closedByOwner')
                : await t(guild.id, 'tickets.closedByStaff');
            closedByLine = `${label}\n<@${info.closedById}> (\`${info.closedById}\`)`;
        }

        const ratingLine = info.rating
            ? await t(guild.id, 'tickets.infoRating', { rating: info.rating })
            : await t(guild.id, 'tickets.infoNoRating');

        const embed = new EmbedBuilder()
            .setTitle(await t(guild.id, 'tickets.infoTitle'))
            .setDescription(await t(guild.id, 'tickets.infoDesc', { id: info.channelId }))
            .setColor(isOpen ? Colors.WARNING : Colors.ERROR)
            .addFields(
                { name: await t(guild.id, 'tickets.infoStatus'), value: statusLabel, inline: true },
                { name: await t(guild.id, 'tickets.rateTicketSubject'), value: info.subject, inline: true },
                { name: await t(guild.id, 'tickets.rateTicketChannel'), value: `\`${info.channelName}\``, inline: true },
                { name: await t(guild.id, 'tickets.owner'), value: ownerLine, inline: false },
                { name: await t(guild.id, 'tickets.attendedBy'), value: staffLine, inline: false },
                { name: await t(guild.id, 'tickets.infoClosedBy'), value: closedByLine, inline: false }
            );

        if (info.closeReason) {
            embed.addFields({ name: await t(guild.id, 'tickets.closeReason'), value: `\`${info.closeReason}\``, inline: false });
        }

        embed.addFields(
            { name: await t(guild.id, 'tickets.openDate'), value: `<t:${Math.floor(info.openTime / 1000)}:F>`, inline: true },
            { name: await t(guild.id, 'tickets.closeDate'), value: info.closeTime ? `<t:${Math.floor(info.closeTime / 1000)}:F>` : '—', inline: true },
            { name: await t(guild.id, 'tickets.infoRatingLabel'), value: ratingLine, inline: true }
        );

        return embed
            .setThumbnail(guild.iconURL({ forceStatic: false }))
            .setFooter({ text: `LosPerris - Ticket ID: ${info.channelId}` })
            .setTimestamp();
    }
};

export default ticketUI;
