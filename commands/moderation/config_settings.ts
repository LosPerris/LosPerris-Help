import { EmbedBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import {
    GuildSettingKey,
    setGuildSetting,
    formatSettingDisplay,
} from '../../utils/guildSettings';
import { buildSettingsListEmbed, showConfigPanel } from '../../utils/configPanel';

async function applyOptionalBool(guildId: string, key: GuildSettingKey, value: boolean | null, changes: string[]) {
    if (value === null) return;
    const result = await setGuildSetting(guildId, key, value);
    if (result.ok) {
        changes.push(`**${await t(guildId, `config.settings.${key}`)}:** ${formatSettingDisplay(key, result.value)}`);
    }
}

async function applyOptionalInt(
    guildId: string,
    key: GuildSettingKey,
    value: number | null,
    changes: string[],
    scale: 'raw' | 'seconds' | 'minutes' = 'raw'
): Promise<string | null> {
    if (value === null) return null;

    let stored = value;
    if (scale === 'seconds') stored = value * 1000;
    if (scale === 'minutes') stored = value * 60000;

    const result = await setGuildSetting(guildId, key, stored);
    if (!result.ok) {
        return await t(guildId, 'config.errOutOfRange', {
            min: scale === 'seconds' ? (result.min ?? 0) / 1000 : scale === 'minutes' ? (result.min ?? 0) / 60000 : result.min,
            max: scale === 'seconds' ? (result.max ?? 0) / 1000 : scale === 'minutes' ? (result.max ?? 0) / 60000 : result.max
        });
    }
    changes.push(`**${await t(guildId, `config.settings.${key}`)}:** ${formatSettingDisplay(key, result.value)}`);
    return null;
}

async function replyChanges(interaction: any, guildId: string, changes: string[], error?: string | null) {
    if (error) {
        const embed = new EmbedBuilder().setDescription(error).setColor(Colors.ERROR);
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
    if (!changes.length) {
        const embed = new EmbedBuilder()
            .setDescription(await t(guildId, 'config.errNoChanges'))
            .setColor(Colors.WARNING);
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
    const embed = new EmbedBuilder()
        .setTitle(await t(guildId, 'config.updatedTitle'))
        .setDescription(changes.join('\n'))
        .setColor(Colors.SUCCESS);
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

export async function executePanel(interaction: any) {
    return showConfigPanel(interaction);
}

export async function executeVer(interaction: any) {
    const guildId = interaction.guildId;
    const embed = await buildSettingsListEmbed(guildId);
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

export async function executeWarnConfig(interaction: any) {
    const guildId = interaction.guildId;
    const changes: string[] = [];

    await applyOptionalBool(guildId, 'warn_public', interaction.options.getBoolean('publico'), changes);

    const canal = interaction.options.getChannel('canal');
    if (canal) {
        await db.setGuildConfig(guildId, 'warn_channel', canal.id);
        changes.push(`**${await t(guildId, 'config.settings.warn_channel')}:** ${canal.toString()}`);
    }

    await applyOptionalBool(guildId, 'warn_dm', interaction.options.getBoolean('dm'), changes);
    await applyOptionalBool(guildId, 'warn_auto_ban', interaction.options.getBoolean('auto_ban'), changes);

    const err = await applyOptionalInt(guildId, 'warn_auto_ban_threshold', interaction.options.getInteger('umbral'), changes);

    const titulo = interaction.options.getString('titulo');
    if (titulo !== null) {
        const trimmed = titulo.trim();
        if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'default') {
            await db.setGuildConfig(guildId, 'warn_title', null);
            changes.push(`**${await t(guildId, 'config.settings.warn_title')}:** ${await t(guildId, 'config.settings.warn_text_default')}`);
        } else {
            await db.setGuildConfig(guildId, 'warn_title', trimmed);
            changes.push(`**${await t(guildId, 'config.settings.warn_title')}:** ${trimmed}`);
        }
    }

    const texto = interaction.options.getString('texto');
    if (texto !== null) {
        const trimmed = texto.trim();
        if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'default') {
            await db.setGuildConfig(guildId, 'warn_desc', null);
            changes.push(`**${await t(guildId, 'config.settings.warn_desc')}:** ${await t(guildId, 'config.settings.warn_text_default')}`);
        } else {
            await db.setGuildConfig(guildId, 'warn_desc', trimmed);
            changes.push(`**${await t(guildId, 'config.settings.warn_desc')}:** ${trimmed}`);
        }
    }

    return replyChanges(interaction, guildId, changes, err);
}

export async function executeModConfig(interaction: any) {
    const guildId = interaction.guildId;
    const changes: string[] = [];

    const canal = interaction.options.getChannel('canal');
    if (canal) {
        await db.setGuildConfig(guildId, 'mod_public_channel', canal.id);
        changes.push(`**${await t(guildId, 'config.settings.mod_public_channel')}:** ${canal.toString()}`);
    }

    await applyOptionalBool(guildId, 'ban_public', interaction.options.getBoolean('ban_publico'), changes);
    await applyOptionalBool(guildId, 'ban_dm', interaction.options.getBoolean('ban_dm'), changes);
    await applyOptionalBool(guildId, 'kick_public', interaction.options.getBoolean('kick_publico'), changes);
    await applyOptionalBool(guildId, 'kick_dm', interaction.options.getBoolean('kick_dm'), changes);
    await applyOptionalBool(guildId, 'timeout_public', interaction.options.getBoolean('timeout_publico'), changes);
    await applyOptionalBool(guildId, 'timeout_dm', interaction.options.getBoolean('timeout_dm'), changes);
    await applyOptionalBool(guildId, 'unwarn_public', interaction.options.getBoolean('unwarn_publico'), changes);
    await applyOptionalBool(guildId, 'unwarn_dm', interaction.options.getBoolean('unwarn_dm'), changes);
    await applyOptionalBool(guildId, 'unban_public', interaction.options.getBoolean('unban_publico'), changes);

    return replyChanges(interaction, guildId, changes);
}

export async function executeAntispamConfig(interaction: any) {
    const guildId = interaction.guildId;
    const changes: string[] = [];

    await applyOptionalBool(guildId, 'antispam_enabled', interaction.options.getBoolean('activado'), changes);

    let err = await applyOptionalInt(guildId, 'antispam_msg_limit', interaction.options.getInteger('limite'), changes);
    if (err) return replyChanges(interaction, guildId, changes, err);

    err = await applyOptionalInt(guildId, 'antispam_window_ms', interaction.options.getInteger('ventana'), changes, 'seconds');
    if (err) return replyChanges(interaction, guildId, changes, err);

    err = await applyOptionalInt(guildId, 'antispam_warn_threshold', interaction.options.getInteger('avisos'), changes);
    if (err) return replyChanges(interaction, guildId, changes, err);

    err = await applyOptionalInt(guildId, 'antispam_mute_duration_ms', interaction.options.getInteger('mute'), changes, 'minutes');
    return replyChanges(interaction, guildId, changes, err);
}
