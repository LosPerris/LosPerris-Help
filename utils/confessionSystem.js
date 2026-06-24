const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, EmbedBuilder, MessageFlags, AttachmentBuilder } = require('discord.js');
const db = require('../config/database');
const path = require('path');

module.exports = {
    /**
     * Creates and shows the confession modal to the user
     * @param {import('discord.js').ChatInputCommandInteraction} interaction 
     * @param {boolean} isAnonymous 
     */
    async showConfessionModal(interaction, isAnonymous) {
        const modalId = isAnonymous ? 'confesion_modal_anon' : 'confesion_modal_public';
        const title = isAnonymous ? 'Enviar Confesión Anónima' : 'Enviar Confesión Pública';

        const modal = new ModalBuilder()
            .setCustomId(modalId)
            .setTitle(title);

        const confessionInput = new TextInputBuilder()
            .setCustomId('confession_text')
            .setLabel('¿Qué quieres confesar?')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Escribe tu confesión aquí. Te puedes explayar todo lo que quieras...')
            .setRequired(true)
            .setMaxLength(4000); // Discord Embed description limit is 4096

        const actionRow = new ActionRowBuilder().addComponents(confessionInput);
        modal.addComponents(actionRow);

        await interaction.showModal(modal);
    },

    /**
     * Handles the modal submission
     * @param {import('discord.js').ModalSubmitInteraction} interaction 
     */
    async handleModal(interaction) {
        // Defer reply so we can query DB without timeout
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const isAnonymous = interaction.customId === 'confesion_modal_anon';
        const confessionText = interaction.fields.getTextInputValue('confession_text');
        const guildId = interaction.guildId;

        // Get configured channel from DB
        const channelId = await db.getGuildConfig(guildId, 'confessions_channel');

        if (!channelId) {
            return interaction.editReply({
                content: '❌ **Error**: El canal de confesiones no ha sido configurado en este servidor. Pide a un administrador que use `/setconfesiones`.'
            });
        }

        const confessionChannel = interaction.guild.channels.cache.get(channelId);
        if (!confessionChannel) {
            return interaction.editReply({
                content: '❌ **Error**: El canal configurado para confesiones ya no existe o el bot no tiene acceso a él.'
            });
        }

        // Build Embed
        const embed = new EmbedBuilder()
            .setDescription(`*«${confessionText}»*`)
            .setTimestamp()
            .setFooter({ 
                text: `Confesiones de ${interaction.guild.name}`, 
                iconURL: interaction.guild.iconURL({ dynamic: true }) 
            });

        if (isAnonymous) {
            embed.setColor('#E74C3C') // Color rojo vibrante
                 .setAuthor({ name: '🕵️ Confesión Anónima' })
                 .setThumbnail('https://cdn.discordapp.com/embed/avatars/0.png'); // Avatar de discord por defecto
        } else {
            embed.setColor('#9B59B6') // Púrpura elegante
                 .setAuthor({ 
                     name: `🗣️ Confesión de ${interaction.user.displayName || interaction.user.username}`, 
                     iconURL: interaction.user.displayAvatarURL({ dynamic: true }) 
                 })
                 .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 512 }));
        }

        try {
            await confessionChannel.send({ embeds: [embed] });
            
            // Guardar en el historial
            await db.addConfessionHistory(guildId, interaction.user.id, confessionText, isAnonymous);

            await interaction.editReply({
                content: '✅ ¡Tu confesión ha sido enviada con éxito al canal!'
            });
        } catch (error) {
            console.error('Error enviando confesion:', error);
            await interaction.editReply({
                content: '❌ Hubo un error al intentar enviar tu confesión al canal.'
            });
        }
    }
};
