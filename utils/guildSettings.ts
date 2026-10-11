import db from '../config/database';
import config from '../config/config';

export type SettingType = 'boolean' | 'integer';

export type SettingDef = {
    type: SettingType;
    default: boolean | number;
    min?: number;
    max?: number;
    category: 'moderation' | 'antispam';
};

export const SETTING_SCHEMA = {
    warn_public: { type: 'boolean', default: false, category: 'moderation' },
    warn_dm: { type: 'boolean', default: true, category: 'moderation' },
    warn_auto_ban: { type: 'boolean', default: true, category: 'moderation' },
    warn_auto_ban_threshold: { type: 'integer', default: config.AUTO_BAN_THRESHOLD, min: 1, max: 50, category: 'moderation' },

    ban_public: { type: 'boolean', default: true, category: 'moderation' },
    ban_dm: { type: 'boolean', default: false, category: 'moderation' },
    kick_public: { type: 'boolean', default: true, category: 'moderation' },
    kick_dm: { type: 'boolean', default: true, category: 'moderation' },
    timeout_public: { type: 'boolean', default: true, category: 'moderation' },
    timeout_dm: { type: 'boolean', default: true, category: 'moderation' },
    unwarn_public: { type: 'boolean', default: false, category: 'moderation' },
    unwarn_dm: { type: 'boolean', default: true, category: 'moderation' },
    unban_public: { type: 'boolean', default: false, category: 'moderation' },
    mod_public_default: { type: 'boolean', default: true, category: 'moderation' },

    antispam_enabled: { type: 'boolean', default: config.ANTISPAM_ENABLED, category: 'antispam' },
    antispam_msg_limit: { type: 'integer', default: config.ANTISPAM_MSG_LIMIT, min: 3, max: 20, category: 'antispam' },
    antispam_window_ms: { type: 'integer', default: config.ANTISPAM_WINDOW_MS, min: 1000, max: 15000, category: 'antispam' },
    antispam_warn_threshold: { type: 'integer', default: config.ANTISPAM_WARN_THRESHOLD, min: 1, max: 10, category: 'antispam' },
    antispam_mute_duration_ms: { type: 'integer', default: config.ANTISPAM_MUTE_DURATION, min: 60000, max: 3600000, category: 'antispam' },
} as const satisfies Record<string, SettingDef>;

export type GuildSettingKey = keyof typeof SETTING_SCHEMA;

export type ModerationSettings = {
    warn_public: boolean;
    warn_dm: boolean;
    warn_auto_ban: boolean;
    warn_auto_ban_threshold: number;
    ban_public: boolean;
    ban_dm: boolean;
    kick_public: boolean;
    kick_dm: boolean;
    timeout_public: boolean;
    timeout_dm: boolean;
    unwarn_public: boolean;
    unwarn_dm: boolean;
    unban_public: boolean;
    mod_public_default: boolean;
};

export type AntiSpamSettings = {
    antispam_enabled: boolean;
    antispam_msg_limit: number;
    antispam_window_ms: number;
    antispam_warn_threshold: number;
    antispam_mute_duration_ms: number;
};

function coerceValue(key: GuildSettingKey, raw: any): boolean | number {
    const def = SETTING_SCHEMA[key];
    if (raw === null || raw === undefined) return def.default;

    if (def.type === 'boolean') {
        if (typeof raw === 'boolean') return raw;
        if (raw === 'true' || raw === 1 || raw === '1') return true;
        if (raw === 'false' || raw === 0 || raw === '0') return false;
        return def.default;
    }

    const num = typeof raw === 'number' ? raw : parseInt(String(raw), 10);
    if (Number.isNaN(num)) return def.default as number;
    const min = def.min ?? Number.MIN_SAFE_INTEGER;
    const max = def.max ?? Number.MAX_SAFE_INTEGER;
    return Math.min(max, Math.max(min, num));
}

export function validateSettingValue(key: GuildSettingKey, value: unknown): { ok: true; value: boolean | number } | { ok: false; error: 'invalid_type' | 'out_of_range'; min?: number; max?: number } {
    const def = SETTING_SCHEMA[key];

    if (def.type === 'boolean') {
        if (typeof value !== 'boolean') return { ok: false, error: 'invalid_type' };
        return { ok: true, value };
    }

    if (typeof value !== 'number' || !Number.isInteger(value)) {
        return { ok: false, error: 'invalid_type' };
    }

    const min = def.min ?? Number.MIN_SAFE_INTEGER;
    const max = def.max ?? Number.MAX_SAFE_INTEGER;
    if (value < min || value > max) {
        return { ok: false, error: 'out_of_range', min, max };
    }

    return { ok: true, value };
}

export async function getGuildSetting<K extends GuildSettingKey>(guildId: string, key: K): Promise<(typeof SETTING_SCHEMA)[K]['default']> {
    const raw = await db.getGuildConfig(guildId, key);
    return coerceValue(key, raw) as (typeof SETTING_SCHEMA)[K]['default'];
}

export async function setGuildSetting(guildId: string, key: GuildSettingKey, value: boolean | number): Promise<{ ok: true; value: boolean | number } | { ok: false; error: 'invalid_type' | 'out_of_range'; min?: number; max?: number }> {
    const validated = validateSettingValue(key, value);
    if (!validated.ok) return validated;

    await db.setGuildConfig(guildId, key, validated.value);
    return { ok: true, value: validated.value };
}

export async function getSettingsByCategory(guildId: string, category: SettingDef['category']): Promise<Record<string, boolean | number>> {
    const keys = (Object.keys(SETTING_SCHEMA) as GuildSettingKey[]).filter((k) => SETTING_SCHEMA[k].category === category);
    const result: Record<string, boolean | number> = {};
    for (const key of keys) {
        result[key] = await getGuildSetting(guildId, key);
    }
    return result;
}

export async function getAllGuildSettings(guildId: string): Promise<Record<GuildSettingKey, boolean | number>> {
    const result = {} as Record<GuildSettingKey, boolean | number>;
    for (const key of Object.keys(SETTING_SCHEMA) as GuildSettingKey[]) {
        result[key] = await getGuildSetting(guildId, key);
    }
    return result;
}

export async function getModerationSettings(guildId: string): Promise<ModerationSettings> {
    return {
        warn_public: await getGuildSetting(guildId, 'warn_public') as boolean,
        warn_dm: await getGuildSetting(guildId, 'warn_dm') as boolean,
        warn_auto_ban: await getGuildSetting(guildId, 'warn_auto_ban') as boolean,
        warn_auto_ban_threshold: await getGuildSetting(guildId, 'warn_auto_ban_threshold') as number,
        ban_public: await getGuildSetting(guildId, 'ban_public') as boolean,
        ban_dm: await getGuildSetting(guildId, 'ban_dm') as boolean,
        kick_public: await getGuildSetting(guildId, 'kick_public') as boolean,
        kick_dm: await getGuildSetting(guildId, 'kick_dm') as boolean,
        timeout_public: await getGuildSetting(guildId, 'timeout_public') as boolean,
        timeout_dm: await getGuildSetting(guildId, 'timeout_dm') as boolean,
        unwarn_public: await getGuildSetting(guildId, 'unwarn_public') as boolean,
        unwarn_dm: await getGuildSetting(guildId, 'unwarn_dm') as boolean,
        unban_public: await getGuildSetting(guildId, 'unban_public') as boolean,
        mod_public_default: await getGuildSetting(guildId, 'mod_public_default') as boolean,
    };
}

/** Prefijo de comandos de texto. Vacío o inválido usa el del entorno. */
export async function getCommandPrefix(guildId?: string | null): Promise<string> {
    const fallback = config.PREFIX || '%';
    if (!guildId) return fallback;
    const raw = await db.getGuildConfig(guildId, 'command_prefix');
    if (typeof raw !== 'string') return fallback;
    const prefix = raw.trim();
    if (!prefix || prefix.length > 5 || /\s/.test(prefix)) return fallback;
    return prefix;
}

export async function getAntiSpamSettings(guildId: string): Promise<AntiSpamSettings> {
    const enabled = await getGuildSetting(guildId, 'antispam_enabled') as boolean;
    if (!enabled) {
        return {
            antispam_enabled: false,
            antispam_msg_limit: SETTING_SCHEMA.antispam_msg_limit.default,
            antispam_window_ms: SETTING_SCHEMA.antispam_window_ms.default,
            antispam_warn_threshold: SETTING_SCHEMA.antispam_warn_threshold.default,
            antispam_mute_duration_ms: SETTING_SCHEMA.antispam_mute_duration_ms.default,
        };
    }
    return {
        antispam_enabled: true,
        antispam_msg_limit: await getGuildSetting(guildId, 'antispam_msg_limit') as number,
        antispam_window_ms: await getGuildSetting(guildId, 'antispam_window_ms') as number,
        antispam_warn_threshold: await getGuildSetting(guildId, 'antispam_warn_threshold') as number,
        antispam_mute_duration_ms: await getGuildSetting(guildId, 'antispam_mute_duration_ms') as number,
    };
}

/** Keys that use seconds in UI but are stored as ms */
export const MS_SETTINGS_AS_SECONDS: GuildSettingKey[] = ['antispam_window_ms'];
/** Keys that use minutes in UI but are stored as ms */
export const MS_SETTINGS_AS_MINUTES: GuildSettingKey[] = ['antispam_mute_duration_ms'];

export function formatSettingDisplay(key: GuildSettingKey, value: boolean | number): string {
    if (SETTING_SCHEMA[key].type === 'boolean') {
        return value ? '✅' : '❌';
    }
    if (MS_SETTINGS_AS_SECONDS.includes(key)) {
        return `${(value as number) / 1000}s`;
    }
    if (MS_SETTINGS_AS_MINUTES.includes(key)) {
        return `${(value as number) / 60000}m`;
    }
    return String(value);
}
