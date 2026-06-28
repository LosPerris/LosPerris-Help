import { 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    EmbedBuilder, 
    ModalBuilder, 
    TextInputBuilder, 
    TextInputStyle,
    MessageFlags,
    ChannelSelectMenuBuilder,
    ChannelType
} from 'discord.js';
import config from '../../config/config';

// Guarda el estado del embed que está construyendo cada usuario
const activeBuilders = new Map<string, any>();

function getBuilderState(userId: string) {
    if (!activeBuilders.has(userId)) {
        activeBuilders.set(userId, {
            title: null,
            description: null,
            color: config.COLOR_GENERAL,
            image: null,
            thumbnail: null,
            footer_text: null,
            footer_icon: null
        });
    }
    return activeBuilders.get(userId);
}

function replaceVariables(text: string | null, interaction: any): string | null {
    if (!text) return text;
    return text
        .replace(/{server_name}/g, interaction.guild?.name || '')
        .replace(/{server_icon}/g, interaction.guild?.iconURL({ extension: 'png', size: 1024 }) || '')
        .replace(/{user_name}/g, interaction.user.username)
        .replace(/{user_mention}/g, `<@${interaction.user.id}>`)
        .replace(/{user_avatar}/g, interaction.user.displayAvatarURL({ extension: 'png', size: 1024 }) || '');
}

function buildPreviewEmbed(state: any, interaction: any) {
    const embed = new EmbedBuilder()
        .setColor(state.color || config.COLOR_GENERAL);

    const title = replaceVariables(state.title, interaction);
    const desc = replaceVariables(state.description, interaction);
    const img = replaceVariables(state.image, interaction);
    const thumb = replaceVariables(state.thumbnail, interaction);
    const footerText = replaceVariables(state.footer_text, interaction);
    const footerIcon = replaceVariables(state.footer_icon, interaction);

    if (title) embed.setTitle(title);
    if (desc) embed.setDescription(desc);
    if (img) embed.setImage(img);
    if (thumb) embed.setThumbnail(thumb);
    if (footerText) embed.setFooter({ text: footerText, iconURL: footerIcon || undefined });
    
    // Si el embed está completamente vacío, Discord lanzará error al enviarlo, así que ponemos un placeholder
    if (!title && !desc && !img && !thumb && !footerText) {
        embed.setDescription('*El embed está vacío. Usa los botones abajo para agregar contenido.*');
    }

    return embed;
}

function getBuilderComponents() {
    const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('embed_builder_text').setLabel('✏️ Título/Texto').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_color').setLabel('🎨 Color').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_images').setLabel('🖼️ Imágenes').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_footer').setLabel('🦶 Footer').setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('embed_builder_send').setLabel('✅ Finalizar y Enviar').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('embed_builder_cancel').setLabel('❌ Cancelar').setStyle(ButtonStyle.Danger)
    );

    return [row1, row2];
}

async function startBuilder(interaction: any) {
    // Reset state if exists
    activeBuilders.delete(interaction.user.id);
    
    const state = getBuilderState(interaction.user.id);
    const embed = buildPreviewEmbed(state, interaction);
    
    await interaction.reply({
        content: '🛠️ **Panel de Construcción de Embed**\nUsa los botones para editar la vista previa en tiempo real.\n\n💡 **Variables Mágicas:**\n- `{server_name}` : Nombre del Servidor\n- `{server_icon}` : Logo del Servidor (URL)\n- `{user_name}` : Tu Nombre\n- `{user_avatar}` : Tu Avatar (URL)\n- `{user_mention}` : Te menciona (@usuario)',
        embeds: [embed],
        components: getBuilderComponents(),
        flags: MessageFlags.Ephemeral
    });
}

async function handleInteraction(interaction: any) {
    const userId = interaction.user.id;
    if (!activeBuilders.has(userId) && interaction.customId !== 'embed_builder_cancel') {
        return interaction.reply({ content: '❌ Tu sesión de constructor expiró. Usa el comando de nuevo.', flags: MessageFlags.Ephemeral });
    }

    const state = getBuilderState(userId);

    // Modals Triggers
    if (interaction.isButton()) {
        const { customId } = interaction;

        if (customId === 'embed_builder_text') {
            const modal = new ModalBuilder()
                .setCustomId('embed_builder_modal_text')
                .setTitle('✏️ Título y Descripción');

            const titleInput = new TextInputBuilder()
                .setCustomId('titleInput')
                .setLabel('Título (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setMaxLength(256);
            if (state.title) titleInput.setValue(state.title);

            const descInput = new TextInputBuilder()
                .setCustomId('descInput')
                .setLabel('Descripción')
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(false)
                .setMaxLength(4000);
            if (state.description) descInput.setValue(state.description);

            modal.addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(titleInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(descInput)
            );

            await interaction.showModal(modal);
        }
        else if (customId === 'embed_builder_color') {
            const modal = new ModalBuilder()
                .setCustomId('embed_builder_modal_color')
                .setTitle('🎨 Color del Embed');

            const colorInput = new TextInputBuilder()
                .setCustomId('colorInput')
                .setLabel('Color en HEX (Ej. #FF0000 o FF0000)')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(7);
            
            const colorHex = state.color ? state.color.toString(16).padStart(6, '0') : '3498db';
            colorInput.setValue('#' + colorHex);

            modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(colorInput));
            await interaction.showModal(modal);
        }
        else if (customId === 'embed_builder_images') {
            const modal = new ModalBuilder()
                .setCustomId('embed_builder_modal_images')
                .setTitle('🖼️ Imágenes');

            const imageInput = new TextInputBuilder()
                .setCustomId('imageInput')
                .setLabel('URL de la Imagen grande (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.image) imageInput.setValue(state.image);

            const thumbInput = new TextInputBuilder()
                .setCustomId('thumbInput')
                .setLabel('URL de la Miniatura / Thumbnail (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.thumbnail) thumbInput.setValue(state.thumbnail);

            modal.addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(imageInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(thumbInput)
            );

            await interaction.showModal(modal);
        }
        else if (customId === 'embed_builder_footer') {
            const modal = new ModalBuilder()
                .setCustomId('embed_builder_modal_footer')
                .setTitle('🦶 Footer (Pie de página)');

            const textInput = new TextInputBuilder()
                .setCustomId('textInput')
                .setLabel('Texto del Footer (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setMaxLength(2048);
            if (state.footer_text) textInput.setValue(state.footer_text);

            const iconInput = new TextInputBuilder()
                .setCustomId('iconInput')
                .setLabel('URL del Icono del Footer (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.footer_icon) iconInput.setValue(state.footer_icon);

            modal.addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(textInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(iconInput)
            );

            await interaction.showModal(modal);
        }
        else if (customId === 'embed_builder_send') {
            // Validate that embed is not completely empty
            if (!state.title && !state.description && !state.image) {
                return interaction.reply({ content: '❌ El embed no puede estar completamente vacío. Agrega al menos un título, descripción o imagen.', flags: MessageFlags.Ephemeral });
            }

            // Ask for channel
            const selectMenu = new ChannelSelectMenuBuilder()
                .setCustomId('embed_builder_select_channel')
                .setPlaceholder('Elige el canal donde publicarás el embed')
                .setChannelTypes([ChannelType.GuildText, ChannelType.GuildAnnouncement]);

            const row = new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(selectMenu);

            await interaction.update({
                content: '📢 **Casi listo.** Selecciona en qué canal quieres publicar este embed:',
                components: [row]
            });
        }
        else if (customId === 'embed_builder_cancel') {
            activeBuilders.delete(userId);
            await interaction.update({ content: '🛑 Constructor cancelado.', embeds: [], components: [] });
        }
    }

    // Handle Select Channel to send the final embed
    else if (interaction.isChannelSelectMenu() && interaction.customId === 'embed_builder_select_channel') {
        const channelId = interaction.values[0];
        const channel = await interaction.guild?.channels.fetch(channelId);
        
        if (!channel || !channel.isTextBased()) {
            return interaction.reply({ content: '❌ No se pudo encontrar el canal o no es un canal de texto.', flags: MessageFlags.Ephemeral });
        }

        const state = getBuilderState(userId);
        const finalEmbed = buildPreviewEmbed(state, interaction);

        try {
            await channel.send({ embeds: [finalEmbed] });
            activeBuilders.delete(userId);
            await interaction.update({ content: `✅ ¡Embed publicado con éxito en <#${channelId}>!`, embeds: [], components: [] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: '❌ No tengo permisos para enviar mensajes o embeds en ese canal.', flags: MessageFlags.Ephemeral });
        }
    }

    // Handle Modal Submissions
    else if (interaction.isModalSubmit()) {
        const { customId } = interaction;

        if (customId === 'embed_builder_modal_text') {
            state.title = interaction.fields.getTextInputValue('titleInput') || null;
            state.description = interaction.fields.getTextInputValue('descInput') || null;
        }
        else if (customId === 'embed_builder_modal_color') {
            let colorHex = interaction.fields.getTextInputValue('colorInput');
            if (colorHex.startsWith('#')) colorHex = colorHex.slice(1);
            
            // Validate hex
            if (/^[0-9A-F]{6}$/i.test(colorHex)) {
                state.color = parseInt(colorHex, 16);
            } else {
                return interaction.reply({ content: '❌ Color inválido. Asegúrate de usar un formato HEX correcto (ej. FF0000).', flags: MessageFlags.Ephemeral });
            }
        }
        else if (customId === 'embed_builder_modal_images') {
            const img = interaction.fields.getTextInputValue('imageInput');
            const thumb = interaction.fields.getTextInputValue('thumbInput');
            
            // Basic URL validation
            const isUrl = (s: string) => s.startsWith('http://') || s.startsWith('https://');
            
            if (img && !isUrl(img)) return interaction.reply({ content: '❌ La URL de la imagen debe empezar con http:// o https://', flags: MessageFlags.Ephemeral });
            if (thumb && !isUrl(thumb)) return interaction.reply({ content: '❌ La URL de la miniatura debe empezar con http:// o https://', flags: MessageFlags.Ephemeral });

            state.image = img || null;
            state.thumbnail = thumb || null;
        }
        else if (customId === 'embed_builder_modal_footer') {
            state.footer_text = interaction.fields.getTextInputValue('textInput') || null;
            const icon = interaction.fields.getTextInputValue('iconInput');
            
            const isUrl = (s: string) => s.startsWith('http://') || s.startsWith('https://');
            if (icon && !isUrl(icon)) return interaction.reply({ content: '❌ La URL del icono debe empezar con http:// o https://', flags: MessageFlags.Ephemeral });

            state.footer_icon = icon || null;
        }

        // Update preview
        const embed = buildPreviewEmbed(state, interaction);
        await interaction.update({
            embeds: [embed],
            components: getBuilderComponents()
        });
    }
}

export default {
    startBuilder,
    handleInteraction
};
