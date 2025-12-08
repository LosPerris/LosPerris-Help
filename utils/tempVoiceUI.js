const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags } = require('discord.js');
const db = require('../config/database');

const config = require('../config/config');

// Colors
const COLOR = config.COLOR_THEME || '#0099ff';

module.exports = {
    // Send the control panel to the new voice channel
    async sendPanel(channel, member) {
        const embed = new EmbedBuilder()
            .setTitle(`🔊 Panel de Control: ${channel.name}`)
            .setDescription(`Hola ${member}, aquí puedes gestionar tu canal de voz temporal.\nSolo **tú** (el dueño) puedes usar estos controles.`)
            .setColor(COLOR)
            .addFields(
                { name: '🔒 Bloquear/Desbloquear', value: 'Evita que entren nuevos usuarios.', inline: true },
                { name: '👥 Límite', value: 'Cambia el límite de usuarios.', inline: true },
                { name: '✏️ Renombrar', value: 'Cambia el nombre del canal.', inline: true }
            );

        const row = new ActionRowBuilder().addComponents(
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
    },

    // Handle Interactions
    async handleInteraction(interaction) {
        const { customId, member, channel } = interaction;

        // Check Permissions (Simple Check: Must be the admin of this channel essentially)
        // Since we gave ManageChannels permission to the creator, we check for that.
        if (!channel.permissionsFor(member).has(PermissionFlagsBits.ManageChannels)) {
            return interaction.reply({
                content: '❌ No eres el dueño de esta sala temporal.',
                flags: MessageFlags.Ephemeral
            });
        }

        if (customId === 'tempvoice_lock') {
            // Toggle Connect Permission for @everyone
            const isLocked = channel.permissionsFor(interaction.guild.id).has(PermissionFlagsBits.Connect);

            await channel.permissionOverwrites.edit(interaction.guild.id, {
                Connect: !isLocked
            });

            const status = !isLocked ? '🔓 Desbloqueada' : '🔒 Bloqueada';
            return interaction.reply({
                content: `Sala ${status}.`,
                flags: MessageFlags.Ephemeral
            });
        }

        if (customId === 'tempvoice_limit') {
            // Show Modal for Limit
            const modal = new ModalBuilder()
                .setCustomId('tempvoice_modal_limit')
                .setTitle('Límite de Usuarios');

            const input = new TextInputBuilder()
                .setCustomId('limit_input')
                .setLabel('Número (0 = Ilimitado)')
                .setStyle(TextInputStyle.Short)
                .setMaxLength(2)
                .setRequired(true);

            modal.addComponents(new ActionRowBuilder().addComponents(input));
            return interaction.showModal(modal);
        }

        if (customId === 'tempvoice_rename') {
            // Show Modal for Rename
            const modal = new ModalBuilder()
                .setCustomId('tempvoice_modal_rename')
                .setTitle('Renombrar Sala');

            const input = new TextInputBuilder()
                .setCustomId('name_input')
                .setLabel('Nuevo Nombre')
                .setStyle(TextInputStyle.Short)
                .setMaxLength(30)
                .setRequired(true);

            modal.addComponents(new ActionRowBuilder().addComponents(input));
            return interaction.showModal(modal);
        }

        if (customId === 'tempvoice_close') {
            await interaction.reply({ content: '🗑️ Eliminando canal...', flags: MessageFlags.Ephemeral });
            return channel.delete();
        }
    },

    // Handle Modals
    async handleModal(interaction) {
        if (interaction.customId === 'tempvoice_modal_limit') {
            const limit = parseInt(interaction.fields.getTextInputValue('limit_input'));

            if (isNaN(limit) || limit < 0 || limit > 99) {
                return interaction.reply({ content: '❌ Número inválido.', flags: MessageFlags.Ephemeral });
            }

            await interaction.channel.setUserLimit(limit);
            return interaction.reply({ content: `✅ Límite establecido a: ${limit === 0 ? 'Ilimitado' : limit}`, flags: MessageFlags.Ephemeral });
        }

        if (interaction.customId === 'tempvoice_modal_rename') {
            const newName = interaction.fields.getTextInputValue('name_input');
            await interaction.channel.setName(newName);
            return interaction.reply({ content: `✅ Nombre cambiado a: ${newName}`, flags: MessageFlags.Ephemeral });
        }
    }
};
