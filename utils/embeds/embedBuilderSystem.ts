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
            url: null,
            description: null,
            color: config.COLOR_GENERAL,
            image: null,
            thumbnail: null,
            author_name: null,
            author_icon: null,
            author_url: null,
            footer_text: null,
            footer_icon: null,
            timestamp: false,
            fields: []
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
    
    if (state.url) {
        const url = replaceVariables(state.url, interaction);
        if (url) embed.setURL(url);
    }
    
    if (state.author_name) {
        const aName = replaceVariables(state.author_name, interaction);
        const aIcon = replaceVariables(state.author_icon, interaction);
        const aUrl = replaceVariables(state.author_url, interaction);
        if (aName) embed.setAuthor({ name: aName, iconURL: aIcon || undefined, url: aUrl || undefined });
    }

    if (state.timestamp) embed.setTimestamp();

    if (state.fields && state.fields.length > 0) {
        for (const field of state.fields) {
            embed.addFields({
                name: replaceVariables(field.name, interaction) || 'Campo',
                value: replaceVariables(field.value, interaction) || '-',
                inline: field.inline
            });
        }
    }

    if (title) embed.setTitle(title);
    if (desc) embed.setDescription(desc);
    if (img) embed.setImage(img);
    if (thumb) embed.setThumbnail(thumb);
    if (footerText) embed.setFooter({ text: footerText, iconURL: footerIcon || undefined });
    
    // Si el embed está completamente vacío, Discord lanzará error al enviarlo, así que ponemos un placeholder
    if (!title && !desc && !img && !thumb && !footerText && (!state.fields || state.fields.length === 0) && !state.author_name) {
        embed.setDescription('*El embed está vacío. Usa los botones abajo para agregar contenido.*');
    }

    return embed;
}

function getBuilderComponents(state: any) {
    const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('embed_builder_text').setLabel('✏️ Título/Texto').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_author').setLabel('👤 Autor').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_images').setLabel('🖼️ Imágenes').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_color').setLabel('🎨 Color').setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('embed_builder_add_field').setLabel('➕ Agregar Campo').setStyle(ButtonStyle.Secondary).setDisabled(state.fields && state.fields.length >= 25),
        new ButtonBuilder().setCustomId('embed_builder_remove_field').setLabel('➖ Quitar Campo').setStyle(ButtonStyle.Secondary).setDisabled(!state.fields || state.fields.length === 0),
        new ButtonBuilder().setCustomId('embed_builder_footer').setLabel('🦶 Footer').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('embed_builder_timestamp').setLabel(state.timestamp ? '🕒 Quitar Fecha' : '🕒 Poner Fecha').setStyle(state.timestamp ? ButtonStyle.Success : ButtonStyle.Secondary)
    );

    const row3 = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('embed_builder_send').setLabel('✅ Finalizar y Enviar').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('embed_builder_cancel').setLabel('❌ Cancelar').setStyle(ButtonStyle.Danger)
    );

    return [row1, row2, row3];
}

async function startBuilder(interaction: any) {
    // Reset state if exists
    activeBuilders.delete(interaction.user.id);
    
    const state = getBuilderState(interaction.user.id);
    const embed = buildPreviewEmbed(state, interaction);
    
    await interaction.reply({
        content: '🛠️ **Panel de Construcción de Embed**\nUsa los botones para editar la vista previa en tiempo real.\n\n💡 **Variables Mágicas:**\n- `{server_name}` : Nombre del Servidor\n- `{server_icon}` : Logo del Servidor (URL)\n- `{user_name}` : Tu Nombre\n- `{user_avatar}` : Tu Avatar (URL)\n- `{user_mention}` : Te menciona (@usuario)',
        embeds: [embed],
        components: getBuilderComponents(state),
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

            const urlInput = new TextInputBuilder()
                .setCustomId('urlInput')
                .setLabel('URL del Título (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.url) urlInput.setValue(state.url);

            const descInput = new TextInputBuilder()
                .setCustomId('descInput')
                .setLabel('Descripción')
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(false)
                .setMaxLength(4000);
            if (state.description) descInput.setValue(state.description);

            modal.addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(titleInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(urlInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(descInput)
            );

            await interaction.showModal(modal);
        }
        else if (customId === 'embed_builder_author') {
            const modal = new ModalBuilder()
                .setCustomId('embed_builder_modal_author')
                .setTitle('👤 Datos del Autor');

            const nameInput = new TextInputBuilder()
                .setCustomId('nameInput')
                .setLabel('Nombre del Autor (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setMaxLength(256);
            if (state.author_name) nameInput.setValue(state.author_name);

            const iconInput = new TextInputBuilder()
                .setCustomId('iconInput')
                .setLabel('URL del Icono (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.author_icon) iconInput.setValue(state.author_icon);

            const urlInput = new TextInputBuilder()
                .setCustomId('urlInput')
                .setLabel('URL del Enlace (Opcional)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.author_url) urlInput.setValue(state.author_url);

            modal.addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(nameInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(iconInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(urlInput)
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
        else if (customId === 'embed_builder_add_field') {
            const modal = new ModalBuilder()
                .setCustomId('embed_builder_modal_field')
                .setTitle('➕ Nuevo Campo');

            const nameInput = new TextInputBuilder()
                .setCustomId('nameInput')
                .setLabel('Título del Campo')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(256);

            const valueInput = new TextInputBuilder()
                .setCustomId('valueInput')
                .setLabel('Texto del Campo')
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(true)
                .setMaxLength(1024);

            const inlineInput = new TextInputBuilder()
                .setCustomId('inlineInput')
                .setLabel('¿Alinear? (Escribe SI para alinear)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setPlaceholder('Vacio = No, Escribe SI para alinear')
                .setMaxLength(10);

            modal.addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(nameInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(valueInput),
                new ActionRowBuilder<TextInputBuilder>().addComponents(inlineInput)
            );

            await interaction.showModal(modal);
        }
        else if (customId === 'embed_builder_remove_field') {
            if (state.fields.length > 0) {
                state.fields.pop();
                const embed = buildPreviewEmbed(state, interaction);
                await interaction.update({ embeds: [embed], components: getBuilderComponents(state) });
            } else {
                await interaction.reply({ content: '❌ No hay campos para borrar.', flags: MessageFlags.Ephemeral });
            }
        }
        else if (customId === 'embed_builder_timestamp') {
            state.timestamp = !state.timestamp;
            const embed = buildPreviewEmbed(state, interaction);
            await interaction.update({ embeds: [embed], components: getBuilderComponents(state) });
        }
        else if (customId === 'embed_builder_send') {
            // Validate that embed is not completely empty
            if (!state.title && !state.description && !state.image && !state.author_name && (!state.fields || state.fields.length === 0)) {
                return interaction.reply({ content: '❌ El embed no puede estar completamente vacío.', flags: MessageFlags.Ephemeral });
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
            
            const url = interaction.fields.getTextInputValue('urlInput') || null;
            const isUrl = (s: string) => s.startsWith('http://') || s.startsWith('https://');
            if (url && !isUrl(url)) return interaction.reply({ content: '❌ La URL debe empezar con http:// o https://', flags: MessageFlags.Ephemeral });
            state.url = url;
        }
        else if (customId === 'embed_builder_modal_author') {
            state.author_name = interaction.fields.getTextInputValue('nameInput') || null;
            const icon = interaction.fields.getTextInputValue('iconInput') || null;
            const url = interaction.fields.getTextInputValue('urlInput') || null;
            
            const isUrl = (s: string) => s.startsWith('http://') || s.startsWith('https://');
            if (icon && !isUrl(icon)) return interaction.reply({ content: '❌ La URL del icono debe empezar con http:// o https://', flags: MessageFlags.Ephemeral });
            if (url && !isUrl(url)) return interaction.reply({ content: '❌ La URL del enlace debe empezar con http:// o https://', flags: MessageFlags.Ephemeral });

            state.author_icon = icon;
            state.author_url = url;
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
        else if (customId === 'embed_builder_modal_field') {
            const name = interaction.fields.getTextInputValue('nameInput');
            const value = interaction.fields.getTextInputValue('valueInput');
            const inlineText = interaction.fields.getTextInputValue('inlineInput')?.toLowerCase().trim() || '';
            const inline = inlineText === 'si' || inlineText === 'sí' || inlineText === 'yes' || inlineText === 'true' || inlineText === 'y';

            if (!state.fields) state.fields = [];
            if (state.fields.length < 25) {
                state.fields.push({ name, value, inline });
            }
        }

        // Update preview
        const embed = buildPreviewEmbed(state, interaction);
        await interaction.update({
            embeds: [embed],
            components: getBuilderComponents(state)
        });
    }
}

export default {
    startBuilder,
    handleInteraction
};
