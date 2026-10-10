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
    StringSelectMenuBuilder,
    ChannelType
} from 'discord.js';
import { randomUUID } from 'crypto';
import config from '../../config/config';
import { t, getGuildLanguage } from '../i18n';
import db from '../../config/database';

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

async function getVerificationLevel(guildId: string, level: number): Promise<string> {
    const key = `embedBuilder.verifyLevel${level}`;
    const translated = await t(guildId, key);
    if (translated === key) return await t(guildId, 'common.unknown');
    return translated;
}

async function replaceVariables(text: string | null, interaction: any, allowEmpty: boolean = false): Promise<string | null> {
    if (!text) return text;

    const guildId = interaction.guildId || interaction.guild?.id || 'es';
    const lang = await getGuildLanguage(guildId);
    const locale = lang === 'en' ? 'en-US' : 'es-ES';
    
    const guild = interaction.guild;
    const member = interaction.member;
    const channel = interaction.channel;
    const user = interaction.user;
    const now = new Date();
    
    const formatDate = (date: Date) => date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
    const formatTime = (date: Date) => date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    const formatDateTime = (date: Date) => `${formatDate(date)} ${formatTime(date)}`;
    
    let result = text
        .replace(/{server_name}/g, guild?.name || '')
        .replace(/{server_icon}/g, guild?.iconURL({ extension: 'png', size: 1024 }) || '')
        .replace(/{server_banner}/g, guild?.bannerURL({ extension: 'png', size: 1024 }) || '')
        .replace(/{server_splash}/g, guild?.splashURL({ extension: 'png', size: 1024 }) || '')
        .replace(/{server_description}/g, guild?.description || '')
        .replace(/{server_member_count}/g, guild?.memberCount?.toString() || '0')
        .replace(/{server_online_count}/g, guild?.presenceCount?.toString() || '0')
        .replace(/{server_created_at}/g, guild?.createdAt ? formatDate(guild.createdAt) : '')
        .replace(/{server_verification_level}/g, guild?.verificationLevel !== undefined ? await getVerificationLevel(guildId, guild.verificationLevel) : '')
        .replace(/{server_id}/g, guild?.id || '')
        .replace(/{user_name}/g, user.username)
        .replace(/{user_mention}/g, `<@${user.id}>`)
        .replace(/{user_avatar}/g, user.displayAvatarURL({ extension: 'png', size: 1024 }) || '')
        .replace(/{user_id}/g, user.id)
        .replace(/{user_discriminator}/g, user.discriminator || '#0')
        .replace(/{user_created_at}/g, user.createdAt ? formatDate(user.createdAt) : '')
        .replace(/{user_join_date}/g, member?.joinedAt ? formatDate(member.joinedAt) : '')
        .replace(/{user_join_datetime}/g, member?.joinedAt ? formatDateTime(member.joinedAt) : '')
        .replace(/{user_nickname}/g, member?.nickname || user.username)
        .replace(/{user_roles}/g, member?.roles ? member.roles.cache.map((r: any) => r.name).filter((n: string) => n !== '@everyone').join(', ') : '')
        .replace(/{channel_name}/g, channel?.name || '')
        .replace(/{channel_mention}/g, channel ? `<#${channel.id}>` : '')
        .replace(/{channel_id}/g, channel?.id || '')
        .replace(/{date}/g, formatDate(now))
        .replace(/{time}/g, formatTime(now))
        .replace(/{datetime}/g, formatDateTime(now))
        .replace(/{timestamp}/g, Math.floor(now.getTime() / 1000).toString());
    
    if (!allowEmpty && !result.trim() && text.trim()) {
        return text;
    }
    
    return result;
}

async function buildPreviewEmbed(state: any, interaction: any) {
    const guildId = interaction.guildId || interaction.guild?.id || 'es';
    const embed = new EmbedBuilder()
        .setColor(state.color || config.COLOR_GENERAL);

    const title = await replaceVariables(state.title, interaction);
    const desc = await replaceVariables(state.description, interaction);
    const img = await replaceVariables(state.image, interaction, true);
    const thumb = await replaceVariables(state.thumbnail, interaction, true);
    const footerText = await replaceVariables(state.footer_text, interaction);
    const footerIcon = await replaceVariables(state.footer_icon, interaction, true);
    
    if (state.url) {
        const url = await replaceVariables(state.url, interaction);
        if (url) embed.setURL(url);
    }
    
    if (state.author_name || state.author_icon || state.author_url) {
        const aName = await replaceVariables(state.author_name, interaction);
        const aIcon = await replaceVariables(state.author_icon, interaction, true);
        const aUrl = await replaceVariables(state.author_url, interaction);
        if (aName || aIcon || aUrl) embed.setAuthor({ name: aName || '\u200B', iconURL: aIcon || undefined, url: aUrl || undefined });
    }

    if (state.timestamp) embed.setTimestamp();

    if (state.fields && state.fields.length > 0) {
        for (const field of state.fields) {
            embed.addFields({
                name: await replaceVariables(field.name, interaction) || await t(guildId, 'embedBuilder.defaultFieldName'),
                value: await replaceVariables(field.value, interaction) || await t(guildId, 'embedBuilder.defaultFieldValue'),
                inline: field.inline
            });
        }
    }

    if (title) embed.setTitle(title);
    if (desc) embed.setDescription(desc);
    if (img) embed.setImage(img);
    if (thumb) embed.setThumbnail(thumb);
    if (footerText) embed.setFooter({ text: footerText, iconURL: footerIcon || undefined });
    
    if (!title && !desc && !img && !thumb && !footerText && (!state.fields || state.fields.length === 0) && !state.author_name) {
        embed.setDescription(await t(guildId, 'embedBuilder.emptyPlaceholder'));
    }

    return embed;
}

async function getBuilderComponents(state: any, guildId: string) {
    const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('embed_builder_text').setLabel(await t(guildId, 'embedBuilder.btnTitleText')).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_author').setLabel(await t(guildId, 'embedBuilder.btnAuthor')).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_images').setLabel(await t(guildId, 'embedBuilder.btnImages')).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('embed_builder_color').setLabel(await t(guildId, 'embedBuilder.btnColor')).setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('embed_builder_add_field').setLabel(await t(guildId, 'embedBuilder.btnAddField')).setStyle(ButtonStyle.Secondary).setDisabled(state.fields && state.fields.length >= 25),
        new ButtonBuilder().setCustomId('embed_builder_remove_field').setLabel(await t(guildId, 'embedBuilder.btnRemoveField')).setStyle(ButtonStyle.Secondary).setDisabled(!state.fields || state.fields.length === 0),
        new ButtonBuilder().setCustomId('embed_builder_footer').setLabel(await t(guildId, 'embedBuilder.btnFooter')).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('embed_builder_timestamp').setLabel(await t(guildId, state.timestamp ? 'embedBuilder.btnRemoveTimestamp' : 'embedBuilder.btnAddTimestamp')).setStyle(state.timestamp ? ButtonStyle.Success : ButtonStyle.Secondary)
    );

    const row3 = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('embed_builder_variables').setLabel(await t(guildId, 'embedBuilder.btnVariables')).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('embed_builder_save_template').setLabel('💾 Guardar plantilla').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('embed_builder_send').setLabel(await t(guildId, 'embedBuilder.btnSend')).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('embed_builder_cancel').setLabel(await t(guildId, 'embedBuilder.btnCancel')).setStyle(ButtonStyle.Danger)
    );

    const templates = await loadGuildEmbedTemplates(guildId);
    if (templates.length === 0) return [row1, row2, row3];

    const select = new StringSelectMenuBuilder()
        .setCustomId('embed_builder_load_template')
        .setPlaceholder(await t(guildId, 'embedBuilder.loadTemplatePlaceholder'))
        .addOptions(
            templates.slice(0, 25).map((tpl: any) => {
                const opt: { label: string; value: string; description?: string } = {
                    label: String(tpl.name || 'Plantilla').slice(0, 100),
                    value: String(tpl.id).slice(0, 100),
                };
                const desc = String(tpl.title || tpl.description || '').slice(0, 100);
                if (desc) opt.description = desc;
                return opt;
            })
        );

    const rowLoad = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);
    return [row1, row2, row3, rowLoad];
}

async function loadGuildEmbedTemplates(guildId: string): Promise<any[]> {
    const raw = await db.getGuildConfig(guildId, 'embed_templates');
    if (!raw) return [];
    if (typeof raw === 'string') {
        try {
            return JSON.parse(raw);
        } catch {
            return [];
        }
    }
    return Array.isArray(raw) ? raw : [];
}

function colorToHex(color: unknown): string {
    if (typeof color === 'string') {
        const h = color.trim().replace(/^#/, '');
        if (/^[0-9a-fA-F]{6}$/.test(h)) return `#${h.toLowerCase()}`;
    }
    if (typeof color === 'number' && Number.isFinite(color)) {
        return `#${Math.max(0, Math.min(0xffffff, color)).toString(16).padStart(6, '0')}`;
    }
    return '#ff6b00';
}

function applyTemplateToState(state: any, template: any) {
    state.title = template.title || null;
    state.url = null;
    state.description = template.description || null;
    state.image = template.image || null;
    state.thumbnail = template.thumbnail || null;
    state.author_name = null;
    state.author_icon = null;
    state.author_url = null;
    state.footer_text = template.footer || null;
    state.footer_icon = null;
    state.timestamp = false;
    state.fields = Array.isArray(template.fields)
        ? template.fields.map((f: any) => ({
            name: String(f?.name || '\u200b').slice(0, 256),
            value: String(f?.value || '\u200b').slice(0, 1024),
            inline: Boolean(f?.inline),
        }))
        : [];
    const hex = colorToHex(template.color).replace(/^#/, '');
    state.color = parseInt(hex, 16);
}

async function saveGuildEmbedTemplate(guildId: string, state: any) {
    const templates = await loadGuildEmbedTemplates(guildId);
    if (templates.length >= 25) {
        throw new Error('MAX_TEMPLATES');
    }
    const template = {
        id: randomUUID(),
        name: (state.title || `Plantilla ${templates.length + 1}`).slice(0, 100),
        title: state.title || '',
        description: state.description || '',
        color: colorToHex(state.color),
        footer: state.footer_text || '',
        thumbnail: state.thumbnail || '',
        image: state.image || '',
        fields: state.fields || [],
        updatedAt: new Date().toISOString(),
    };
    templates.push(template);
    await db.setGuildConfig(guildId, 'embed_templates', JSON.stringify(templates.slice(0, 25)));
    return template;
}

async function getVariablesEmbed(guildId: string) {
    const embed = new EmbedBuilder()
        .setTitle(await t(guildId, 'embedBuilder.variablesTitle'))
        .setDescription(await t(guildId, 'embedBuilder.variablesDesc'))
        .setColor(config.COLOR_GENERAL)
        .addFields(
            { name: await t(guildId, 'embedBuilder.variablesServer'), value: await t(guildId, 'embedBuilder.variablesServerList'), inline: false },
            { name: await t(guildId, 'embedBuilder.variablesUser'), value: await t(guildId, 'embedBuilder.variablesUserList'), inline: false },
            { name: await t(guildId, 'embedBuilder.variablesChannel'), value: await t(guildId, 'embedBuilder.variablesChannelList'), inline: false },
            { name: await t(guildId, 'embedBuilder.variablesTime'), value: await t(guildId, 'embedBuilder.variablesTimeList'), inline: false }
        )
        .setFooter({ text: await t(guildId, 'embedBuilder.variablesFooter') });

    return embed;
}

async function startBuilder(interaction: any) {
    const guildId = interaction.guildId;
    activeBuilders.delete(interaction.user.id);
    
    const state = getBuilderState(interaction.user.id);
    const embed = await buildPreviewEmbed(state, interaction);
    
    await interaction.reply({
        content: await t(guildId, 'embedBuilder.panelContent'),
        embeds: [embed],
        components: await getBuilderComponents(state, guildId),
        flags: MessageFlags.Ephemeral
    });
}

async function handleInteraction(interaction: any) {
    const guildId = interaction.guildId || interaction.guild?.id || 'es';
    const userId = interaction.user.id;

    if (!activeBuilders.has(userId) && interaction.customId !== 'embed_builder_cancel') {
        return interaction.reply({ content: await t(guildId, 'embedBuilder.errSessionExpired'), flags: MessageFlags.Ephemeral });
    }

    const state = getBuilderState(userId);

    if (interaction.isButton()) {
        const { customId } = interaction;

        if (customId === 'embed_builder_text') {
            const modal = new ModalBuilder()
                .setCustomId('embed_builder_modal_text')
                .setTitle(await t(guildId, 'embedBuilder.modalTitleText'));

            const titleInput = new TextInputBuilder()
                .setCustomId('titleInput')
                .setLabel(await t(guildId, 'embedBuilder.modalTitleLabel'))
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setMaxLength(256);
            if (state.title) titleInput.setValue(state.title);

            const urlInput = new TextInputBuilder()
                .setCustomId('urlInput')
                .setLabel(await t(guildId, 'embedBuilder.modalUrlLabel'))
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.url) urlInput.setValue(state.url);

            const descInput = new TextInputBuilder()
                .setCustomId('descInput')
                .setLabel(await t(guildId, 'embedBuilder.modalDescLabel'))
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
                .setTitle(await t(guildId, 'embedBuilder.modalAuthorTitle'));

            const nameInput = new TextInputBuilder()
                .setCustomId('nameInput')
                .setLabel(await t(guildId, 'embedBuilder.modalAuthorName'))
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setMaxLength(256);
            if (state.author_name) nameInput.setValue(state.author_name);

            const iconInput = new TextInputBuilder()
                .setCustomId('iconInput')
                .setLabel(await t(guildId, 'embedBuilder.modalAuthorIcon'))
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.author_icon) iconInput.setValue(state.author_icon);

            const urlInput = new TextInputBuilder()
                .setCustomId('urlInput')
                .setLabel(await t(guildId, 'embedBuilder.modalAuthorUrl'))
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
                .setTitle(await t(guildId, 'embedBuilder.modalColorTitle'));

            const colorInput = new TextInputBuilder()
                .setCustomId('colorInput')
                .setLabel(await t(guildId, 'embedBuilder.modalColorLabel'))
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
                .setTitle(await t(guildId, 'embedBuilder.modalImagesTitle'));

            const imageInput = new TextInputBuilder()
                .setCustomId('imageInput')
                .setLabel(await t(guildId, 'embedBuilder.modalImageLabel'))
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (state.image) imageInput.setValue(state.image);

            const thumbInput = new TextInputBuilder()
                .setCustomId('thumbInput')
                .setLabel(await t(guildId, 'embedBuilder.modalThumbLabel'))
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
                .setTitle(await t(guildId, 'embedBuilder.modalFooterTitle'));

            const textInput = new TextInputBuilder()
                .setCustomId('textInput')
                .setLabel(await t(guildId, 'embedBuilder.modalFooterText'))
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setMaxLength(2048);
            if (state.footer_text) textInput.setValue(state.footer_text);

            const iconInput = new TextInputBuilder()
                .setCustomId('iconInput')
                .setLabel(await t(guildId, 'embedBuilder.modalFooterIcon'))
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
                .setTitle(await t(guildId, 'embedBuilder.modalFieldTitle'));

            const nameInput = new TextInputBuilder()
                .setCustomId('nameInput')
                .setLabel(await t(guildId, 'embedBuilder.modalFieldName'))
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(256);

            const valueInput = new TextInputBuilder()
                .setCustomId('valueInput')
                .setLabel(await t(guildId, 'embedBuilder.modalFieldValue'))
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(true)
                .setMaxLength(1024);

            const inlineInput = new TextInputBuilder()
                .setCustomId('inlineInput')
                .setLabel(await t(guildId, 'embedBuilder.modalFieldInline'))
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setPlaceholder(await t(guildId, 'embedBuilder.modalFieldInlinePlaceholder'))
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
                const embed = await buildPreviewEmbed(state, interaction);
                await interaction.update({ embeds: [embed], components: await getBuilderComponents(state, guildId) });
            } else {
                await interaction.reply({ content: await t(guildId, 'embedBuilder.errNoFields'), flags: MessageFlags.Ephemeral });
            }
        }
        else if (customId === 'embed_builder_timestamp') {
            state.timestamp = !state.timestamp;
            const embed = await buildPreviewEmbed(state, interaction);
            await interaction.update({ embeds: [embed], components: await getBuilderComponents(state, guildId) });
        }
        else if (customId === 'embed_builder_save_template') {
            try {
                const saved = await saveGuildEmbedTemplate(guildId, state);
                const embed = await buildPreviewEmbed(state, interaction);
                await interaction.update({
                    content: await t(guildId, 'embedBuilder.templateSaved', { name: saved.name }),
                    embeds: [embed],
                    components: await getBuilderComponents(state, guildId),
                });
            } catch (e: any) {
                console.error('Error saving embed template:', e);
                const msg =
                    e?.message === 'MAX_TEMPLATES'
                        ? await t(guildId, 'embedBuilder.errMaxTemplates')
                        : await t(guildId, 'embedBuilder.errSaveTemplate');
                await interaction.reply({ content: msg, flags: MessageFlags.Ephemeral });
            }
        }
        else if (customId === 'embed_builder_send') {
            if (!state.title && !state.description && !state.image && !state.author_name && (!state.fields || state.fields.length === 0)) {
                return interaction.reply({ content: await t(guildId, 'embedBuilder.errEmptyEmbed'), flags: MessageFlags.Ephemeral });
            }

            const selectMenu = new ChannelSelectMenuBuilder()
                .setCustomId('embed_builder_select_channel')
                .setPlaceholder(await t(guildId, 'embedBuilder.selectChannelPlaceholder'))
                .setChannelTypes([ChannelType.GuildText, ChannelType.GuildAnnouncement]);

            const row = new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(selectMenu);

            await interaction.update({
                content: await t(guildId, 'embedBuilder.selectChannelContent'),
                components: [row]
            });
        }
        else if (customId === 'embed_builder_variables') {
            const embed = await buildPreviewEmbed(state, interaction);
            const variablesEmbed = await getVariablesEmbed(guildId);
            await interaction.update({
                embeds: [embed, variablesEmbed],
                components: await getBuilderComponents(state, guildId)
            });
        }
        else if (customId === 'embed_builder_cancel') {
            activeBuilders.delete(userId);
            await interaction.update({ content: await t(guildId, 'embedBuilder.cancelled'), embeds: [], components: [] });
        }
    }

    else if (interaction.isStringSelectMenu() && interaction.customId === 'embed_builder_load_template') {
        const templateId = interaction.values[0];
        const templates = await loadGuildEmbedTemplates(guildId);
        const template = templates.find((tpl: any) => String(tpl.id) === templateId);
        if (!template) {
            return interaction.reply({
                content: await t(guildId, 'embedBuilder.errTemplateNotFound'),
                flags: MessageFlags.Ephemeral,
            });
        }
        applyTemplateToState(state, template);
        const embed = await buildPreviewEmbed(state, interaction);
        await interaction.update({
            content: await t(guildId, 'embedBuilder.templateLoaded', { name: template.name || 'Plantilla' }),
            embeds: [embed],
            components: await getBuilderComponents(state, guildId),
        });
    }

    else if (interaction.isChannelSelectMenu() && interaction.customId === 'embed_builder_select_channel') {
        const channelId = interaction.values[0];
        const channel = await interaction.guild?.channels.fetch(channelId);
        
        if (!channel || !channel.isTextBased()) {
            return interaction.reply({ content: await t(guildId, 'embedBuilder.errChannelNotFound'), flags: MessageFlags.Ephemeral });
        }

        const state = getBuilderState(userId);
        const finalEmbed = await buildPreviewEmbed(state, interaction);

        try {
            await channel.send({ embeds: [finalEmbed] });
            activeBuilders.delete(userId);
            await interaction.update({ content: await t(guildId, 'embedBuilder.successPublished', { channelId }), embeds: [], components: [] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: await t(guildId, 'embedBuilder.errNoPermission'), flags: MessageFlags.Ephemeral });
        }
    }

    else if (interaction.isModalSubmit()) {
        const { customId } = interaction;
        const isUrlOrVar = (s: string) => s.startsWith('http://') || s.startsWith('https://') || /^{[a-z_]+}$/i.test(s);

        if (customId === 'embed_builder_modal_text') {
            state.title = interaction.fields.getTextInputValue('titleInput') || null;
            state.description = interaction.fields.getTextInputValue('descInput') || null;
            
            const url = interaction.fields.getTextInputValue('urlInput') || null;
            if (url && !isUrlOrVar(url)) return interaction.reply({ content: await t(guildId, 'embedBuilder.errInvalidTitleUrl'), flags: MessageFlags.Ephemeral });
            state.url = url;
        }
        else if (customId === 'embed_builder_modal_author') {
            state.author_name = interaction.fields.getTextInputValue('nameInput') || null;
            const icon = interaction.fields.getTextInputValue('iconInput') || null;
            const url = interaction.fields.getTextInputValue('urlInput') || null;
            
            if (icon && !isUrlOrVar(icon)) return interaction.reply({ content: await t(guildId, 'embedBuilder.errInvalidAuthorIcon'), flags: MessageFlags.Ephemeral });
            if (url && !isUrlOrVar(url)) return interaction.reply({ content: await t(guildId, 'embedBuilder.errInvalidAuthorUrl'), flags: MessageFlags.Ephemeral });

            state.author_icon = icon;
            state.author_url = url;
        }
        else if (customId === 'embed_builder_modal_color') {
            let colorHex = interaction.fields.getTextInputValue('colorInput');
            if (colorHex.startsWith('#')) colorHex = colorHex.slice(1);
            
            if (/^[0-9A-F]{6}$/i.test(colorHex)) {
                state.color = parseInt(colorHex, 16);
            } else {
                return interaction.reply({ content: await t(guildId, 'embedBuilder.errInvalidColor'), flags: MessageFlags.Ephemeral });
            }
        }
        else if (customId === 'embed_builder_modal_images') {
            const img = interaction.fields.getTextInputValue('imageInput');
            const thumb = interaction.fields.getTextInputValue('thumbInput');
            
            if (img && !isUrlOrVar(img)) return interaction.reply({ content: await t(guildId, 'embedBuilder.errInvalidImage'), flags: MessageFlags.Ephemeral });
            if (thumb && !isUrlOrVar(thumb)) return interaction.reply({ content: await t(guildId, 'embedBuilder.errInvalidThumb'), flags: MessageFlags.Ephemeral });

            state.image = img || null;
            state.thumbnail = thumb || null;
        }
        else if (customId === 'embed_builder_modal_footer') {
            state.footer_text = interaction.fields.getTextInputValue('textInput') || null;
            const icon = interaction.fields.getTextInputValue('iconInput');
            
            if (icon && !isUrlOrVar(icon)) return interaction.reply({ content: await t(guildId, 'embedBuilder.errInvalidFooterIcon'), flags: MessageFlags.Ephemeral });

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

        const embed = await buildPreviewEmbed(state, interaction);
        await interaction.update({
            embeds: [embed],
            components: await getBuilderComponents(state, guildId)
        });
    }
}

export default {
    startBuilder,
    handleInteraction
};
