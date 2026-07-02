import { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, EmbedBuilder, MessageFlags, ChatInputCommandInteraction, ModalSubmitInteraction, TextChannel, ModalActionRowComponentBuilder } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../colors';
import { t } from '../i18n';

export const showConfessionModal = async (interaction: ChatInputCommandInteraction, isAnonymous: boolean) => {
    const modalId = isAnonymous ? 'confesion_modal_anon' : 'confesion_modal_public';
    
    // Fallback to Spanish if no guild (should be handled before, but typing says string is needed)
    const guildId = interaction.guildId || 'es';
    
    const title = isAnonymous ? await t(guildId, 'confessions.modalAnonTitle') : await t(guildId, 'confessions.modalPublicTitle');

    const modal = new ModalBuilder()
        .setCustomId(modalId)
        .setTitle(title.substring(0, 45));

    const confessionInput = new TextInputBuilder()
        .setCustomId('confession_text')
        .setLabel(await t(guildId, 'confessions.modalInputLabel'))
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder(await t(guildId, 'confessions.modalInputPlaceholder'))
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
        const errorEmbed = new EmbedBuilder()
            .setDescription(await t('es', 'common.errOnlyServer')) // default language
            .setColor(Colors.ERROR);
        return interaction.editReply({ embeds: [errorEmbed] });
    }

    // Get configured channel from DB
    const channelId = await db.getGuildConfig(guildId, 'confessions_channel');

    if (!channelId) {
        const errorEmbed = new EmbedBuilder()
            .setDescription(await t(guildId, 'confessions.errNotConfigured'))
            .setColor(Colors.ERROR);
        return interaction.editReply({ embeds: [errorEmbed] });
    }

    const confessionChannel = interaction.guild.channels.cache.get(channelId) as TextChannel;
    if (!confessionChannel) {
        const errorEmbed = new EmbedBuilder()
            .setDescription(await t(guildId, 'confessions.errChannelGone'))
            .setColor(Colors.ERROR);
        return interaction.editReply({ embeds: [errorEmbed] });
    }

    // Build Embed
    const embed = new EmbedBuilder()
        .setDescription(`*«${confessionText}»*`)
        .setTimestamp()
        .setFooter({ 
            text: await t(guildId, 'confessions.footer', { guild: interaction.guild.name }), 
            iconURL: interaction.guild.iconURL({ forceStatic: false }) || undefined
        });

    if (isAnonymous) {
        embed.setColor(Colors.ERROR) // Color rojo vibrante
             .setAuthor({ name: await t(guildId, 'confessions.anonAuthor') })
             .setThumbnail(`https://cdn.discordapp.com/embed/avatars/${Math.floor(Math.random() * 6)}.png`); // Avatar de discord aleatorio
    } else {
        embed.setColor(Colors.GENERAL) // Púrpura elegante
             .setAuthor({ 
                 name: await t(guildId, 'confessions.publicAuthor', { user: interaction.user.displayName || interaction.user.username }), 
                 iconURL: interaction.user.displayAvatarURL({ forceStatic: false }) 
             })
             .setThumbnail(interaction.user.displayAvatarURL({ forceStatic: false, size: 512 }));
    }

    try {
        await confessionChannel.send({ embeds: [embed] });
        
        // Guardar en el historial
        await db.addConfessionHistory(guildId, interaction.user.id, confessionText, isAnonymous);

        const successEmbed = new EmbedBuilder()
            .setDescription(await t(guildId, 'confessions.successSent'))
            .setColor(Colors.SUCCESS);
        
        await interaction.editReply({ embeds: [successEmbed] });
    } catch (error) {
        console.error('Error enviando confesion:', error);
        
        const errorEmbed = new EmbedBuilder()
            .setDescription(await t(guildId, 'confessions.errSend'))
            .setColor(Colors.ERROR);
            
        await interaction.editReply({ embeds: [errorEmbed] });
    }
};

export default { showConfessionModal, handleModal };
