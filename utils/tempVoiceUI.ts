import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, VoiceChannel, GuildMember, ButtonInteraction, ModalSubmitInteraction, MessageActionRowComponentBuilder, ModalActionRowComponentBuilder } from 'discord.js';
import db from '../config/database';
import config from '../config/config';

// Colors
const COLOR = config.COLOR_THEME || '#0099ff';

export const sendPanel = async (channel: VoiceChannel, member: GuildMember) => {
    const embed = new EmbedBuilder()
        .setTitle(`🔊 Panel de Control: ${channel.name}`)
        .setDescription(`Hola ${member}, aquí puedes gestionar tu canal de voz temporal.\nSolo **tú** (el dueño) puedes usar estos controles.`)
        .setColor(COLOR as any)
        .addFields(
            { name: '🔒 Bloquear/Desbloquear', value: 'Evita que entren nuevos usuarios.', inline: true },
            { name: '👥 Límite', value: 'Cambia el límite de usuarios.', inline: true },
            { name: '✏️ Renombrar', value: 'Cambia el nombre del canal.', inline: true }
        );

    const row = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
        new ButtonBuilder()
            .setCustomId('tempvoice_lock')
            .setLabel('Bloquear')
            .setEmoji('🔒')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('tempvoice_limit')
            .setLabel('Límite')
            .setEmoji('👥')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('tempvoice_rename')
            .setLabel('Nombre')
            .setEmoji('✏️')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('tempvoice_close')
            .setLabel('Cerrar')
            .setEmoji('❌')
            .setStyle(ButtonStyle.Danger)
    );

    await channel.send({ content: `${member}`, embeds: [embed], components: [row] });
};

export const handleInteraction = async (interaction: ButtonInteraction) => {
    const { customId, member, channel } = interaction;

    if (!channel || !member || !interaction.guild) return;

    const voiceChannel = channel as VoiceChannel;
    const guildMember = member as GuildMember;

    if (!voiceChannel.permissionsFor(guildMember).has(PermissionFlagsBits.ManageChannels)) {
        return interaction.reply({
            content: '❌ No eres el dueño de esta sala temporal.',
            flags: MessageFlags.Ephemeral
        });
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
        const newName = interaction.fields.getTextInputValue('name_input');
        await voiceChannel.setName(newName);
        return interaction.reply({ content: `✅ Nombre cambiado a: ${newName}`, flags: MessageFlags.Ephemeral });
    }
};

export default { sendPanel, handleInteraction, handleModal };
