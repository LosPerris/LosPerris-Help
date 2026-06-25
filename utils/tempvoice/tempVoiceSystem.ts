import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, VoiceChannel, GuildMember, ButtonInteraction, ModalSubmitInteraction, MessageActionRowComponentBuilder, ModalActionRowComponentBuilder, UserSelectMenuBuilder } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

// Colores
const COLOR = config.COLOR_THEME || '#0099ff';

// Rastreador de límite de solicitudes para renombres (Discord permite 2 cada 10 min)
const renameCooldowns = new Map<string, number[]>();

export const sendPanel = async (channel: VoiceChannel, member: GuildMember) => {
    const embed = new EmbedBuilder()
        .setTitle(`🔊 Panel de Control: ${channel.name}`)
        .setDescription(`Hola ${member}, aquí puedes gestionar tu canal de voz temporal.\nSolo **tú** (el dueño) puedes usar estos controles. Si te retiras, otro usuario puede reclamar la sala.`)
        .setColor(COLOR as any)
        .addFields(
            { name: '🔒 Bloquear', value: 'Evita nuevas entradas.', inline: true },
            { name: '👁️ Ocultar', value: 'Vuelve la sala secreta.', inline: true },
            { name: '👥 Límite', value: 'Límite de usuarios.', inline: true },
            { name: '✏️ Renombrar', value: 'Cambia el nombre.', inline: true },
            { name: '👢 Expulsar', value: 'Saca a un usuario.', inline: true },
            { name: '👑 Reclamar', value: 'Toma el control si no hay dueño.', inline: true }
        );

    const row1 = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
        new ButtonBuilder().setCustomId('tempvoice_lock').setLabel('Bloquear').setEmoji('🔒').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tempvoice_hide').setLabel('Ocultar').setEmoji('👁️').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tempvoice_limit').setLabel('Límite').setEmoji('👥').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tempvoice_rename').setLabel('Nombre').setEmoji('✏️').setStyle(ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
        new ButtonBuilder().setCustomId('tempvoice_kick').setLabel('Expulsar').setEmoji('👢').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('tempvoice_claim').setLabel('Reclamar').setEmoji('👑').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('tempvoice_close').setLabel('Cerrar').setEmoji('❌').setStyle(ButtonStyle.Danger)
    );

    await channel.send({ content: `${member}`, embeds: [embed], components: [row1, row2] });
};

export const handleInteraction = async (interaction: any) => {
    const { customId, member, channel } = interaction;

    if (!channel || !member || !interaction.guild) return;

    const voiceChannel = channel as VoiceChannel;
    const guildMember = member as GuildMember;

    // --- LÓGICA DE RECLAMO (CLAIM) ---
    if (customId === 'tempvoice_claim') {
        const ownerOverwrites = voiceChannel.permissionOverwrites.cache.find(
            ow => ow.type === 1 && ow.allow.has(PermissionFlagsBits.ManageChannels)
        );

        if (ownerOverwrites) {
            const currentOwnerId = ownerOverwrites.id;
            const currentOwnerInVoice = voiceChannel.members.has(currentOwnerId);
            
            if (currentOwnerInVoice) {
                return interaction.reply({ content: '❌ El dueño actual todavía está en la sala.', flags: MessageFlags.Ephemeral });
            }
            if (currentOwnerId === guildMember.id) {
                return interaction.reply({ content: '❌ Ya eres el dueño de la sala.', flags: MessageFlags.Ephemeral });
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

        return interaction.reply({ content: '👑 ¡Has reclamado la sala! Ahora eres el dueño.', flags: MessageFlags.Ephemeral });
    }

    // --- VERIFICACIÓN DE DUEÑO ---
    if (!voiceChannel.permissionsFor(guildMember).has(PermissionFlagsBits.ManageChannels)) {
        return interaction.reply({
            content: '❌ No eres el dueño de esta sala temporal.',
            flags: MessageFlags.Ephemeral
        });
    }

    if (customId === 'tempvoice_hide') {
        const isHidden = !voiceChannel.permissionsFor(interaction.guild.id)?.has(PermissionFlagsBits.ViewChannel);

        await voiceChannel.permissionOverwrites.edit(interaction.guild.id, {
            ViewChannel: isHidden // Si estaba oculto, ahora se ve (true), si se veía, ahora se oculta (false)
        });

        return interaction.reply({
            content: isHidden ? '👁️ La sala ahora es **Visible** para el servidor.' : '👻 La sala ahora es **Secreta/Invisible** para el servidor.',
            flags: MessageFlags.Ephemeral
        });
    }

    if (customId === 'tempvoice_kick') {
        const userSelect = new UserSelectMenuBuilder()
            .setCustomId('tempvoice_kick_select')
            .setPlaceholder('Selecciona al usuario que deseas expulsar...')
            .setMaxValues(1);
        const row = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(userSelect as any);
        return interaction.reply({ content: 'Selecciona al usuario para expulsarlo (no podrá volver a entrar):', components: [row as any], flags: MessageFlags.Ephemeral });
    }

    if (customId === 'tempvoice_kick_select') {
        const targetUserId = interaction.values[0];
        if (targetUserId === guildMember.id) {
            return interaction.reply({ content: '❌ No puedes expulsarte a ti mismo.', flags: MessageFlags.Ephemeral });
        }

        const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
        
        // Denegar conexión
        await voiceChannel.permissionOverwrites.edit(targetUserId, { Connect: false });

        if (targetMember && targetMember.voice.channelId === voiceChannel.id) {
            await targetMember.voice.disconnect('Expulsado de sala temporal por el dueño.');
            return interaction.update({ content: `👢 **${targetMember.user.tag}** ha sido expulsado y bloqueado de la sala.`, components: [] });
        }
        return interaction.update({ content: `✅ <@${targetUserId}> ha sido bloqueado y no podrá entrar a tu sala.`, components: [] });
    }

    if (customId === 'tempvoice_lock') {
        const isLocked = voiceChannel.permissionsFor(interaction.guild.id)?.has(PermissionFlagsBits.Connect);

        await voiceChannel.permissionOverwrites.edit(interaction.guild.id, {
            Connect: !isLocked
        });

        const status = !isLocked ? '🔓 Desbloqueada' : '🔒 Bloqueada';
        return interaction.reply({
            content: `Sala ${status}.`,
            flags: MessageFlags.Ephemeral
        });
    }

    if (customId === 'tempvoice_limit') {
        const modal = new ModalBuilder()
            .setCustomId('tempvoice_modal_limit')
            .setTitle('Límite de Usuarios');

        const input = new TextInputBuilder()
            .setCustomId('limit_input')
            .setLabel('Número (0 = Ilimitado)')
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
            .setTitle('Renombrar Sala');

        const input = new TextInputBuilder()
            .setCustomId('name_input')
            .setLabel('Nuevo Nombre')
            .setStyle(TextInputStyle.Short)
            .setMaxLength(30)
            .setRequired(true);

        const row = new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(input);
        modal.addComponents(row);
        return interaction.showModal(modal);
    }

    if (customId === 'tempvoice_close') {
        await interaction.reply({ content: '🗑️ Eliminando canal...', flags: MessageFlags.Ephemeral });
        return voiceChannel.delete();
    }
};

export const handleModal = async (interaction: ModalSubmitInteraction) => {
    const voiceChannel = interaction.channel as VoiceChannel;
    if (!voiceChannel) return;

    if (interaction.customId === 'tempvoice_modal_limit') {
        const limitStr = interaction.fields.getTextInputValue('limit_input');
        const limit = parseInt(limitStr);

        if (isNaN(limit) || limit < 0 || limit > 99) {
            return interaction.reply({ content: '❌ Número inválido.', flags: MessageFlags.Ephemeral });
        }

        await voiceChannel.setUserLimit(limit);
        return interaction.reply({ content: `✅ Límite establecido a: ${limit === 0 ? 'Ilimitado' : limit}`, flags: MessageFlags.Ephemeral });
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
                content: `🛡️ Discord solo permite 2 cambios de nombre cada 10 minutos. Por favor espera **${waitTime} minutos** antes de volver a cambiar el nombre.`, 
                flags: MessageFlags.Ephemeral 
            });
        }

        const newName = interaction.fields.getTextInputValue('name_input');
        
        try {
            await voiceChannel.setName(newName);
            timestamps.push(now);
            renameCooldowns.set(channelId, timestamps);
            return interaction.reply({ content: `✅ Nombre cambiado a: **${newName}**`, flags: MessageFlags.Ephemeral });
        } catch (error) {
            console.error('Error renaming channel:', error);
            return interaction.reply({ content: '❌ Ocurrió un error al renombrar. Puede que hayas alcanzado un Rate Limit global.', flags: MessageFlags.Ephemeral });
        }
    }
};

export default { sendPanel, handleInteraction, handleModal };
