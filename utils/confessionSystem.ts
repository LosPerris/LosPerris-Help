import { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, EmbedBuilder, MessageFlags, ChatInputCommandInteraction, ModalSubmitInteraction, TextChannel, ModalActionRowComponentBuilder } from 'discord.js';
import db from '../config/database';

export const showConfessionModal = async (interaction: ChatInputCommandInteraction, isAnonymous: boolean) => {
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

    const actionRow = new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(confessionInput);
    modal.addComponents(actionRow);

    await interaction.showModal(modal);
};

export const handleModal = async (interaction: ModalSubmitInteraction) => {
    // Defer reply so we can query DB without timeout
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const isAnonymous = interaction.customId === 'confesion_modal_anon';
    const confessionText = interaction.fields.getTextInputValue('confession_text');
    const guildId = interaction.guildId;

    if (!guildId || !interaction.guild) {
        return interaction.editReply({ content: '❌ Este comando solo puede usarse en un servidor.' });
    }

    // Get configured channel from DB
    const channelId = await db.getGuildConfig(guildId, 'confessions_channel');

    if (!channelId) {
        return interaction.editReply({
            content: '❌ **Error**: El canal de confesiones no ha sido configurado en este servidor. Pide a un administrador que use `/setconfesiones`.'
        });
    }

    const confessionChannel = interaction.guild.channels.cache.get(channelId) as TextChannel;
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
            iconURL: interaction.guild.iconURL({ forceStatic: false }) || undefined
        });

    if (isAnonymous) {
        embed.setColor('#E74C3C') // Color rojo vibrante
             .setAuthor({ name: '🕵️ Confesión Anónima' })
             .setThumbnail('https://cdn.discordapp.com/embed/avatars/0.png'); // Avatar de discord por defecto
    } else {
        embed.setColor('#9B59B6') // Púrpura elegante
             .setAuthor({ 
                 name: `🗣️ Confesión de ${interaction.user.displayName || interaction.user.username}`, 
                 iconURL: interaction.user.displayAvatarURL({ forceStatic: false }) 
             })
             .setThumbnail(interaction.user.displayAvatarURL({ forceStatic: false, size: 512 }));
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
};

export default { showConfessionModal, handleModal };
