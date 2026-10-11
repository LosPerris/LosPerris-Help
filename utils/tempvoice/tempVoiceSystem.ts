import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, VoiceChannel, GuildMember, ModalSubmitInteraction, MessageActionRowComponentBuilder, ModalActionRowComponentBuilder, UserSelectMenuBuilder, ColorResolvable } from 'discord.js';
import config from '../../config/config';
import { t } from '../i18n';

// Colores
const COLOR = config.COLOR_THEME || '#0099ff';

// Rastreador de límite de solicitudes para renombres (Discord permite 2 cada 10 min)
const renameCooldowns = new Map<string, number[]>();

export const sendPanel = async (channel: VoiceChannel, member: GuildMember) => {
    const guildId = channel.guild.id || 'es';

    const embed = new EmbedBuilder()
        .setTitle(await t(guildId, 'tempvoice.panelTitle', { channel: channel.name }))
        .setDescription(await t(guildId, 'tempvoice.panelDesc', { member: member.toString() }))
        .setColor(COLOR as ColorResolvable)
        .addFields(
            { name: await t(guildId, 'tempvoice.lockName'), value: await t(guildId, 'tempvoice.lockDesc'), inline: true },
            { name: await t(guildId, 'tempvoice.hideName'), value: await t(guildId, 'tempvoice.hideDesc'), inline: true },
            { name: await t(guildId, 'tempvoice.limitName'), value: await t(guildId, 'tempvoice.limitDesc'), inline: true },
            { name: await t(guildId, 'tempvoice.renameName'), value: await t(guildId, 'tempvoice.renameDesc'), inline: true },
            { name: await t(guildId, 'tempvoice.kickName'), value: await t(guildId, 'tempvoice.kickDesc'), inline: true },
            { name: await t(guildId, 'tempvoice.claimName'), value: await t(guildId, 'tempvoice.claimDesc'), inline: true }
        );

    const row1 = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
        new ButtonBuilder().setCustomId('tempvoice_lock').setLabel(await t(guildId, 'tempvoice.btnLock')).setEmoji('🔒').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tempvoice_hide').setLabel(await t(guildId, 'tempvoice.btnHide')).setEmoji('👁️').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tempvoice_limit').setLabel(await t(guildId, 'tempvoice.btnLimit')).setEmoji('👥').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tempvoice_rename').setLabel(await t(guildId, 'tempvoice.btnRename')).setEmoji('✏️').setStyle(ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
        new ButtonBuilder().setCustomId('tempvoice_kick').setLabel(await t(guildId, 'tempvoice.btnKick')).setEmoji('👢').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('tempvoice_claim').setLabel(await t(guildId, 'tempvoice.btnClaim')).setEmoji('👑').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('tempvoice_close').setLabel(await t(guildId, 'tempvoice.btnClose')).setEmoji('❌').setStyle(ButtonStyle.Danger)
    );

    await channel.send({ content: `${member}`, embeds: [embed], components: [row1, row2] });
};

export const handleInteraction = async (interaction: any) => {
    const { customId, member, channel } = interaction;

    if (!channel || !member || !interaction.guild) return;

    const voiceChannel = channel as VoiceChannel;
    const guildMember = member as GuildMember;
    const guildId = interaction.guildId || 'es';

    // --- LÓGICA DE RECLAMO (CLAIM) ---
    if (customId === 'tempvoice_claim') {
        const ownerOverwrites = voiceChannel.permissionOverwrites.cache.find(
            ow => ow.type === 1 && ow.allow.has(PermissionFlagsBits.ManageChannels)
        );

        if (ownerOverwrites) {
            const currentOwnerId = ownerOverwrites.id;
            const currentOwnerInVoice = voiceChannel.members.has(currentOwnerId);
            
            if (currentOwnerInVoice) {
                return interaction.reply({ content: await t(guildId, 'tempvoice.errOwnerPresent'), flags: MessageFlags.Ephemeral });
            }
            if (currentOwnerId === guildMember.id) {
                return interaction.reply({ content: await t(guildId, 'tempvoice.errAlreadyOwner'), flags: MessageFlags.Ephemeral });
            }
            
            // Quitar permisos al dueño anterior
            await voiceChannel.permissionOverwrites.delete(currentOwnerId).catch(() => null);
        }

        // Dar permisos al nuevo dueño
        await voiceChannel.permissionOverwrites.edit(guildMember.id, {
            ManageChannels: true,
            MoveMembers: true,
            Connect: true
        });

        return interaction.reply({ content: await t(guildId, 'tempvoice.successClaim'), flags: MessageFlags.Ephemeral });
    }

    // --- VERIFICACIÓN DE DUEÑO ---
    if (!voiceChannel.permissionsFor(guildMember).has(PermissionFlagsBits.ManageChannels)) {
        return interaction.reply({
            content: await t(guildId, 'tempvoice.errNotOwner'),
            flags: MessageFlags.Ephemeral
        });
    }

    if (customId === 'tempvoice_hide') {
        const isHidden = !voiceChannel.permissionsFor(interaction.guild.id)?.has(PermissionFlagsBits.ViewChannel);

        await voiceChannel.permissionOverwrites.edit(interaction.guild.id, {
            ViewChannel: isHidden // Si estaba oculto, ahora se ve (true), si se veía, ahora se oculta (false)
        });

        return interaction.reply({
            content: isHidden ? await t(guildId, 'tempvoice.hideVisible') : await t(guildId, 'tempvoice.hideSecret'),
            flags: MessageFlags.Ephemeral
        });
    }

    if (customId === 'tempvoice_kick') {
        const userSelect = new UserSelectMenuBuilder()
            .setCustomId('tempvoice_kick_select')
            .setPlaceholder(await t(guildId, 'tempvoice.kickPlaceholder'))
            .setMaxValues(1);
        const row = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(userSelect as any);
        return interaction.reply({ content: await t(guildId, 'tempvoice.kickSelectMsg'), components: [row as any], flags: MessageFlags.Ephemeral });
    }

    if (customId === 'tempvoice_kick_select') {
        const targetUserId = interaction.values[0];
        if (targetUserId === guildMember.id) {
            return interaction.reply({ content: await t(guildId, 'tempvoice.errKickSelf'), flags: MessageFlags.Ephemeral });
        }

        const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
        
        // Denegar conexión
        await voiceChannel.permissionOverwrites.edit(targetUserId, { Connect: false });

        if (targetMember && targetMember.voice.channelId === voiceChannel.id) {
            await targetMember.voice.disconnect(await t(guildId, 'tempvoice.kickDisconnectReason'));
            return interaction.update({ content: await t(guildId, 'tempvoice.successKickOut', { user: targetMember.user.tag }), components: [] });
        }
        return interaction.update({ content: await t(guildId, 'tempvoice.successKickBlock', { user: targetUserId }), components: [] });
    }

    if (customId === 'tempvoice_lock') {
        const isLocked = voiceChannel.permissionsFor(interaction.guild.id)?.has(PermissionFlagsBits.Connect);

        await voiceChannel.permissionOverwrites.edit(interaction.guild.id, {
            Connect: !isLocked
        });

        const status = !isLocked ? await t(guildId, 'tempvoice.unlocked') : await t(guildId, 'tempvoice.locked');
        return interaction.reply({
            content: await t(guildId, 'tempvoice.lockStatusMsg', { status }),
            flags: MessageFlags.Ephemeral
        });
    }

    if (customId === 'tempvoice_limit') {
        const modal = new ModalBuilder()
            .setCustomId('tempvoice_modal_limit')
            .setTitle(await t(guildId, 'tempvoice.modalLimitTitle'));

        const input = new TextInputBuilder()
            .setCustomId('limit_input')
            .setLabel(await t(guildId, 'tempvoice.modalLimitLabel'))
            .setStyle(TextInputStyle.Short)
            .setMaxLength(2)
            .setRequired(true);

        const row = new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(input);
        modal.addComponents(row);
        return interaction.showModal(modal);
    }

    if (customId === 'tempvoice_rename') {
        const modal = new ModalBuilder()
            .setCustomId('tempvoice_modal_rename')
            .setTitle(await t(guildId, 'tempvoice.modalRenameTitle'));

        const input = new TextInputBuilder()
            .setCustomId('name_input')
            .setLabel(await t(guildId, 'tempvoice.modalRenameLabel'))
            .setStyle(TextInputStyle.Short)
            .setMaxLength(30)
            .setRequired(true);

        const row = new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(input);
        modal.addComponents(row);
        return interaction.showModal(modal);
    }

    if (customId === 'tempvoice_close') {
        await interaction.reply({ content: await t(guildId, 'tempvoice.deletingChannel'), flags: MessageFlags.Ephemeral });
        return voiceChannel.delete();
    }
};

export const handleModal = async (interaction: ModalSubmitInteraction) => {
    const voiceChannel = interaction.channel as VoiceChannel;
    if (!voiceChannel) return;
    const guildId = interaction.guildId || 'es';

    if (interaction.customId === 'tempvoice_modal_limit') {
        const limitStr = interaction.fields.getTextInputValue('limit_input');
        const limit = parseInt(limitStr);

        if (isNaN(limit) || limit < 0 || limit > 99) {
            return interaction.reply({ content: await t(guildId, 'tempvoice.errInvalidLimit'), flags: MessageFlags.Ephemeral });
        }

        await voiceChannel.setUserLimit(limit);
        const limitText = limit === 0 ? await t(guildId, 'tempvoice.unlimited') : limit;
        return interaction.reply({ content: await t(guildId, 'tempvoice.successLimit', { limit: limitText }), flags: MessageFlags.Ephemeral });
    }

    if (interaction.customId === 'tempvoice_modal_rename') {
        const channelId = voiceChannel.id;
        const now = Date.now();
        const tenMinutes = 10 * 60 * 1000;

        let timestamps = renameCooldowns.get(channelId) || [];
        timestamps = timestamps.filter(t => now - t < tenMinutes);

        if (timestamps.length >= 2) {
            const waitTime = Math.ceil((tenMinutes - (now - timestamps[0])) / 1000 / 60);
            return interaction.reply({ 
                content: await t(guildId, 'tempvoice.errRateLimitWait', { time: waitTime }), 
                flags: MessageFlags.Ephemeral 
            });
        }

        const newName = interaction.fields.getTextInputValue('name_input');
        
        try {
            await voiceChannel.setName(newName);
            timestamps.push(now);
            renameCooldowns.set(channelId, timestamps);
            setTimeout(() => {
                const remaining = (renameCooldowns.get(channelId) || []).filter(t => Date.now() - t < tenMinutes);
                if (remaining.length) renameCooldowns.set(channelId, remaining);
                else renameCooldowns.delete(channelId);
            }, tenMinutes).unref();
            return interaction.reply({ content: await t(guildId, 'tempvoice.successRename', { name: newName }), flags: MessageFlags.Ephemeral });
        } catch (error) {
            console.error('Error renaming channel:', error);
            return interaction.reply({ content: await t(guildId, 'tempvoice.errRenameGlobal'), flags: MessageFlags.Ephemeral });
        }
    }
};

export default { sendPanel, handleInteraction, handleModal };
