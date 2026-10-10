import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    MessageFlags,
    ModalBuilder,
    PermissionFlagsBits,
    StringSelectMenuBuilder,
    TextInputBuilder,
    TextInputStyle,
} from 'discord.js';
import db from '../config/database';
import { Colors } from './colors';
import { t } from './i18n';
import {
    SETTING_SCHEMA,
    GuildSettingKey,
    getAllGuildSettings,
    getSettingsByCategory,
    setGuildSetting,
    formatSettingDisplay,
    MS_SETTINGS_AS_SECONDS,
    MS_SETTINGS_AS_MINUTES,
} from './guildSettings';

const CATEGORIES = ['moderation', 'antispam'] as const;
type PanelCategory = (typeof CATEGORIES)[number];

function isAdmin(interaction: any): boolean {
    return interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
        || interaction.member?.permissions?.has?.(PermissionFlagsBits.Administrator);
}

function categoryKeys(category: PanelCategory): GuildSettingKey[] {
    return (Object.keys(SETTING_SCHEMA) as GuildSettingKey[]).filter((k) => SETTING_SCHEMA[k].category === category);
}

async function buildOverviewEmbed(guildId: string) {
    const settings = await getAllGuildSettings(guildId);
    const modKeys = categoryKeys('moderation');
    const spamKeys = categoryKeys('antispam');

    const warnChannelId = await db.getGuildConfig(guildId, 'warn_channel');
    const warnChannelDisplay = warnChannelId ? `<#${warnChannelId}>` : '—';
    const modChannelId = await db.getGuildConfig(guildId, 'mod_public_channel');
    const modChannelDisplay = modChannelId ? `<#${modChannelId}>` : '—';

    const modLines = await Promise.all(modKeys.map(async (k) =>
        `• **${await t(guildId, `config.settings.${k}`)}:** ${formatSettingDisplay(k, settings[k])}`
    ));
    modLines.splice(1, 0, `• **${await t(guildId, 'config.settings.warn_channel')}:** ${warnChannelDisplay}`);
    const banPublicLabel = await t(guildId, 'config.settings.ban_public');
    const banIdx = modLines.findIndex((l) => l.includes(banPublicLabel));
    modLines.splice(banIdx >= 0 ? banIdx : modLines.length, 0,
        `• **${await t(guildId, 'config.settings.mod_public_channel')}:** ${modChannelDisplay}`
    );

    const spamLines = await Promise.all(spamKeys.map(async (k) =>
        `• **${await t(guildId, `config.settings.${k}`)}:** ${formatSettingDisplay(k, settings[k])}`
    ));

    return new EmbedBuilder()
        .setTitle(await t(guildId, 'config.panel.title'))
        .setDescription(await t(guildId, 'config.panel.desc'))
        .addFields(
            { name: await t(guildId, 'config.panel.catModeration'), value: modLines.join('\n').slice(0, 1024) || '—' },
            { name: await t(guildId, 'config.panel.catAntispam'), value: spamLines.join('\n').slice(0, 1024) || '—' }
        )
        .setColor(Colors.GENERAL)
        .setFooter({ text: await t(guildId, 'config.panel.footer') });
}

async function buildCategoryEmbed(guildId: string, category: PanelCategory) {
    const settings = await getSettingsByCategory(guildId, category);
    const keys = categoryKeys(category);
    const lines = await Promise.all(keys.map(async (k) =>
        `• **${await t(guildId, `config.settings.${k}`)}:** ${formatSettingDisplay(k, settings[k])}`
    ));

    if (category === 'moderation') {
        const warnChannelId = await db.getGuildConfig(guildId, 'warn_channel');
        const warnChannelDisplay = warnChannelId ? `<#${warnChannelId}>` : '—';
        const modChannelId = await db.getGuildConfig(guildId, 'mod_public_channel');
        const modChannelDisplay = modChannelId ? `<#${modChannelId}>` : '—';
        lines.splice(1, 0, `• **${await t(guildId, 'config.settings.warn_channel')}:** ${warnChannelDisplay}`);
        const banPublicLabel = await t(guildId, 'config.settings.ban_public');
        const banIdx = lines.findIndex((l) => l.includes(banPublicLabel));
        lines.splice(banIdx >= 0 ? banIdx : lines.length, 0,
            `• **${await t(guildId, 'config.settings.mod_public_channel')}:** ${modChannelDisplay}`
        );
    }

    const catTitle = category === 'moderation'
        ? await t(guildId, 'config.panel.catModeration')
        : await t(guildId, 'config.panel.catAntispam');

    return new EmbedBuilder()
        .setTitle(`${await t(guildId, 'config.panel.title')} — ${catTitle}`)
        .setDescription(lines.join('\n'))
        .setColor(Colors.GENERAL)
        .setFooter({ text: await t(guildId, 'config.panel.editHint') });
}

async function categorySelectRow(guildId: string, placeholder: string) {
    return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('cfg:cat')
            .setPlaceholder(placeholder)
            .addOptions(
                { label: (await t(guildId, 'config.panel.catModeration')).slice(0, 100), value: 'moderation', emoji: '🛡️' },
                { label: (await t(guildId, 'config.panel.catAntispam')).slice(0, 100), value: 'antispam', emoji: '🚫' },
                { label: (await t(guildId, 'config.panel.catOverview')).slice(0, 100), value: 'overview', emoji: '📋' }
            )
    );
}

async function categoryControls(guildId: string, category: PanelCategory, settings: Record<string, boolean | number>) {
    const keys = categoryKeys(category);
    const rows: ActionRowBuilder<ButtonBuilder>[] = [];
    let current = new ActionRowBuilder<ButtonBuilder>();

    for (const key of keys) {
        const def = SETTING_SCHEMA[key];
        const label = await t(guildId, `config.settings.${key}`);
        let btn: ButtonBuilder;

        if (def.type === 'boolean') {
            const on = Boolean(settings[key]);
            btn = new ButtonBuilder()
                .setCustomId(`cfg:toggle:${key}`)
                .setLabel(label.slice(0, 80))
                .setStyle(on ? ButtonStyle.Success : ButtonStyle.Secondary)
                .setEmoji(on ? '✅' : '❌');
        } else {
            const display = formatSettingDisplay(key, settings[key]);
            btn = new ButtonBuilder()
                .setCustomId(`cfg:num:${key}`)
                .setLabel(`${label}: ${display}`.slice(0, 80))
                .setStyle(ButtonStyle.Primary)
                .setEmoji('🔢');
        }

        if (current.components.length >= 5) {
            rows.push(current);
            current = new ActionRowBuilder<ButtonBuilder>();
        }
        current.addComponents(btn);
    }

    if (current.components.length) rows.push(current);

    const backRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
            .setCustomId('cfg:back')
            .setLabel((await t(guildId, 'config.panel.back')).slice(0, 80))
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('⬅️')
    );
    rows.push(backRow);
    return rows.slice(0, 5);
}

export async function showConfigPanel(interaction: any) {
    const guildId = interaction.guildId;
    const embed = await buildOverviewEmbed(guildId);
    const selectPlaceholder = await t(guildId, 'config.panel.selectPlaceholder');
    const row = await categorySelectRow(guildId, selectPlaceholder);

    await interaction.reply({
        embeds: [embed],
        components: [row],
        flags: MessageFlags.Ephemeral
    });
}

export async function buildSettingsListEmbed(guildId: string) {
    return buildOverviewEmbed(guildId);
}

async function denyIfNotAdmin(interaction: any): Promise<boolean> {
    if (!isAdmin(interaction)) {
        const guildId = interaction.guildId || 'es';
        await interaction.reply({
            content: await t(guildId, 'config.panel.errNoPerm'),
            flags: MessageFlags.Ephemeral
        }).catch(() => null);
        return true;
    }
    return false;
}

export async function handleConfigInteraction(interaction: any) {
    const customId: string = interaction.customId;
    if (!customId.startsWith('cfg:')) return false;

    if (await denyIfNotAdmin(interaction)) return true;

    const guildId = interaction.guildId;

    if (interaction.isStringSelectMenu() && customId === 'cfg:cat') {
        const value = interaction.values[0] as PanelCategory | 'overview';
        if (value === 'overview') {
            const embed = await buildOverviewEmbed(guildId);
            const row = await categorySelectRow(guildId, await t(guildId, 'config.panel.selectPlaceholder'));
            await interaction.update({ embeds: [embed], components: [row] });
            return true;
        }

        const settings = await getSettingsByCategory(guildId, value);
        const embed = await buildCategoryEmbed(guildId, value);
        const controls = await categoryControls(guildId, value, settings);
        await interaction.update({ embeds: [embed], components: controls });
        return true;
    }

    if (interaction.isButton() && customId === 'cfg:back') {
        const embed = await buildOverviewEmbed(guildId);
        const row = await categorySelectRow(guildId, await t(guildId, 'config.panel.selectPlaceholder'));
        await interaction.update({ embeds: [embed], components: [row] });
        return true;
    }

    if (interaction.isButton() && customId.startsWith('cfg:toggle:')) {
        const key = customId.replace('cfg:toggle:', '') as GuildSettingKey;
        if (!SETTING_SCHEMA[key] || SETTING_SCHEMA[key].type !== 'boolean') {
            await interaction.reply({ content: await t(guildId, 'config.errUnknownKey'), flags: MessageFlags.Ephemeral });
            return true;
        }

        const current = Boolean((await getSettingsByCategory(guildId, SETTING_SCHEMA[key].category))[key]);
        await setGuildSetting(guildId, key, !current);

        const category = SETTING_SCHEMA[key].category;
        const settings = await getSettingsByCategory(guildId, category);
        const embed = await buildCategoryEmbed(guildId, category);
        const controls = await categoryControls(guildId, category, settings);
        await interaction.update({ embeds: [embed], components: controls });
        return true;
    }

    if (interaction.isButton() && customId.startsWith('cfg:num:')) {
        const key = customId.replace('cfg:num:', '') as GuildSettingKey;
        const def = SETTING_SCHEMA[key];
        if (!def || def.type !== 'integer') {
            await interaction.reply({ content: await t(guildId, 'config.errUnknownKey'), flags: MessageFlags.Ephemeral });
            return true;
        }

        let hint = `${def.min ?? 0}–${def.max ?? 999}`;
        let placeholder = String(def.default);
        if (MS_SETTINGS_AS_SECONDS.includes(key)) {
            hint = `${(def.min ?? 1000) / 1000}–${(def.max ?? 15000) / 1000} ${await t(guildId, 'config.panel.unitSeconds')}`;
            placeholder = String((def.default as number) / 1000);
        } else if (MS_SETTINGS_AS_MINUTES.includes(key)) {
            hint = `${(def.min ?? 60000) / 60000}–${(def.max ?? 3600000) / 60000} ${await t(guildId, 'config.panel.unitMinutes')}`;
            placeholder = String((def.default as number) / 60000);
        }

        const modal = new ModalBuilder()
            .setCustomId(`cfg:modal:${key}`)
            .setTitle((await t(guildId, `config.settings.${key}`)).slice(0, 45));

        const input = new TextInputBuilder()
            .setCustomId('value')
            .setLabel(`${await t(guildId, 'config.panel.modalLabel')} (${hint})`.slice(0, 45))
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setPlaceholder(placeholder);

        modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
        await interaction.showModal(modal);
        return true;
    }

    if (interaction.isModalSubmit() && customId.startsWith('cfg:modal:')) {
        const key = customId.replace('cfg:modal:', '') as GuildSettingKey;
        const def = SETTING_SCHEMA[key];
        if (!def || def.type !== 'integer') {
            await interaction.reply({ content: await t(guildId, 'config.errUnknownKey'), flags: MessageFlags.Ephemeral });
            return true;
        }

        const raw = interaction.fields.getTextInputValue('value').trim();
        let num = parseInt(raw, 10);
        if (Number.isNaN(num)) {
            await interaction.reply({
                content: await t(guildId, 'config.errInvalidNumber'),
                flags: MessageFlags.Ephemeral
            });
            return true;
        }

        if (MS_SETTINGS_AS_SECONDS.includes(key)) num = num * 1000;
        if (MS_SETTINGS_AS_MINUTES.includes(key)) num = num * 60000;

        const result = await setGuildSetting(guildId, key, num);
        if (!result.ok) {
            let min = result.min ?? 0;
            let max = result.max ?? 0;
            if (MS_SETTINGS_AS_SECONDS.includes(key)) {
                min = min / 1000;
                max = max / 1000;
            } else if (MS_SETTINGS_AS_MINUTES.includes(key)) {
                min = min / 60000;
                max = max / 60000;
            }
            await interaction.reply({
                content: await t(guildId, 'config.errOutOfRange', { min, max }),
                flags: MessageFlags.Ephemeral
            });
            return true;
        }

        const category = def.category;
        const settings = await getSettingsByCategory(guildId, category);
        const embed = await buildCategoryEmbed(guildId, category);
        const controls = await categoryControls(guildId, category, settings);

        await interaction.reply({
            content: await t(guildId, 'config.updated', {
                key: await t(guildId, `config.settings.${key}`),
                value: formatSettingDisplay(key, result.value)
            }),
            flags: MessageFlags.Ephemeral
        });

        try {
            if (interaction.message?.editable) {
                await interaction.message.edit({ embeds: [embed], components: controls });
            }
        } catch {
            // ignore
        }
        return true;
    }

    return false;
}
