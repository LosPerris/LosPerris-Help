import { createClient, SupabaseClient } from '@supabase/supabase-js';
import supabaseConfig from '../supabase/configSupabase';
import config from './config';

// Ensure Env Vars
if (!supabaseConfig.isValid()) {
    console.error('❌ Missing SUPABASE_URL or SUPABASE_KEY in .env file (checked via configSupabase)');
}

class DatabaseManager {
    public supabase: SupabaseClient;
    // The dashboard writes the same row without notifying the bot: this TTL is how long its edits take to apply.
    private static readonly SETTINGS_TTL_MS = 15_000;
    private static readonly CACHE_SWEEP_MS = 10 * 60_000;
    private settingsCache: Map<string, { settings: Record<string, any> | null, expires: number }> = new Map();
    private settingsInflight: Map<string, Promise<Record<string, any> | null>> = new Map();
    // Bumped on every write so a read that started earlier can't cache stale settings.
    private settingsGen: Map<string, number> = new Map();
    // Serializes this process's read-modify-write per guild; the bot runs as a single process.
    private settingsWriteQueue: Map<string, Promise<unknown>> = new Map();
    private userCache: Map<string, { value: any, expires: number }> = new Map();

    constructor() {
        // Disable realtime completely to avoid WebSocket issues in Node.js 22
        this.supabase = createClient(supabaseConfig.url, supabaseConfig.key, {
            realtime: false as any
        });
        console.log('✅ Supabase initialized');

        setInterval(() => this.sweepCaches(), DatabaseManager.CACHE_SWEEP_MS).unref();
    }

    private sweepCaches() {
        const now = Date.now();
        for (const [key, entry] of this.settingsCache) {
            if (entry.expires <= now) this.settingsCache.delete(key);
        }
        for (const [key, entry] of this.userCache) {
            if (entry.expires <= now) this.userCache.delete(key);
        }
    }

    private async ensureGuild(guildId: string) {
        // Upsert guild to avoid foreign key constraints errors
        await this.supabase.from('guilds').upsert({ id: guildId }, { onConflict: 'id', ignoreDuplicates: true });
    }

    private async ensureUser(userId: string) {
        // Upsert user to avoid foreign key constraints errors
        await this.supabase.from('users').upsert({ id: userId }, { onConflict: 'id', ignoreDuplicates: true });
    }

    // Warning methods (Async)
    async addWarning(userId: string, guildId: string, moderatorId: string, reason: string) {
        await this.ensureGuild(guildId);
        await this.ensureUser(userId);
        
        const { data, error } = await this.supabase
            .from('warnings')
            .insert({
                user_id: userId,
                guild_id: guildId,
                moderator_id: moderatorId,
                reason: reason,
                timestamp: Date.now()
            });

        if (error) console.error('Error adding warning:', error);
        return data;
    }

    async getWarnings(userId: string, guildId: string) {
        const { data, error } = await this.supabase
            .from('warnings')
            .select('*')
            .eq('user_id', userId)
            .eq('guild_id', guildId)
            .order('timestamp', { ascending: false });

        if (error) {
            console.error('Error getting warnings:', error);
            return [];
        }
        return data;
    }

    async getAllWarnings(guildId: string) {
        const { data, error } = await this.supabase
            .from('warnings')
            .select('*')
            .eq('guild_id', guildId);

        if (error) {
            console.error('Error getting all warnings:', error);
            return [];
        }
        return data || [];
    }

    async removeWarning(warningId: number | string) {
        const { error } = await this.supabase
            .from('warnings')
            .delete()
            .eq('id', warningId);

        if (error) console.error('Error removing warning:', error);
    }

    async clearWarnings(userId: string, guildId: string) {
        const { error } = await this.supabase
            .from('warnings')
            .delete()
            .eq('user_id', userId)
            .eq('guild_id', guildId);

        if (error) console.error('Error clearing warnings:', error);
    }

    // User data methods (Async)
    async setUserData(userId: string, guildId: string, key: string, value: any) {
        await this.ensureUser(userId);
        
        // Construct unique key per guild for user setting to keep old behavior
        const compoundKey = `${guildId}_${key}`;

        const { data } = await this.supabase.from('users').select('settings').eq('id', userId).single();
        const settings = data?.settings || {};
        settings[compoundKey] = value;
        
        const { error } = await this.supabase.from('users').upsert({ id: userId, settings: settings });
        if (error) console.error('Error setting user data:', error);
        else this.userCache.set(`${userId}_${compoundKey}`, { value, expires: Date.now() + config.CACHE_TTL });
    }

    async getUserData(userId: string, guildId: string, key: string): Promise<any> {
        const compoundKey = `${guildId}_${key}`;
        const cacheKey = `${userId}_${compoundKey}`;
        const cached = this.userCache.get(cacheKey);
        
        if (cached && cached.expires > Date.now()) {
            return cached.value;
        }

        const { data, error } = await this.supabase
            .from('users')
            .select('settings')
            .eq('id', userId)
            .single();

        if (error || !data) return null;
        
        const value = data.settings && data.settings[compoundKey] !== undefined ? data.settings[compoundKey] : null;
        this.userCache.set(cacheKey, { value, expires: Date.now() + config.CACHE_TTL });
        return value;
    }

    // Guild config methods (Async)
    private writeGuildSettings(guildId: string, mutate: (current: Record<string, any>) => Record<string, any>) {
        const prev = this.settingsWriteQueue.get(guildId) ?? Promise.resolve();
        const run = prev.catch(() => undefined).then(async () => {
            // Always read fresh: the dashboard may have written since our cache was filled.
            const { data, error } = await this.supabase.from('guilds').select('settings').eq('id', guildId).maybeSingle();
            if (error) {
                console.error('Error reading guild config:', error.message);
                return false;
            }
            const current = (data?.settings as Record<string, any> | null) ?? {};
            const next = mutate({ ...current });
            const updated = await this.supabase.from('guilds').update({ settings: next }).eq('id', guildId).select('id');
            if (updated.error || !updated.data?.length) {
                console.error('Error writing guild config:', updated.error?.message || 'guild row missing');
                return false;
            }
            this.settingsGen.set(guildId, (this.settingsGen.get(guildId) ?? 0) + 1);
            this.settingsInflight.delete(guildId);
            this.settingsCache.set(guildId, { settings: next, expires: Date.now() + DatabaseManager.SETTINGS_TTL_MS });
            return true;
        });
        const tail = run.finally(() => {
            if (this.settingsWriteQueue.get(guildId) === tail) this.settingsWriteQueue.delete(guildId);
        });
        this.settingsWriteQueue.set(guildId, tail);
        return run;
    }

    async setGuildConfig(guildId: string, key: string, value: any) {
        await this.ensureGuild(guildId);
        const ok = await this.writeGuildSettings(guildId, (current) => {
            current[key] = value;
            return current;
        });
        if (!ok) {
            throw new Error(`No se pudo guardar ${key} para el servidor ${guildId}`);
        }
        return true;
    }

    private async getSettingsRow(guildId: string): Promise<Record<string, any> | null> {
        const hit = this.settingsCache.get(guildId);
        if (hit && hit.expires > Date.now()) return hit.settings;

        const pending = this.settingsInflight.get(guildId);
        if (pending) return pending;

        const gen = this.settingsGen.get(guildId) ?? 0;
        const request = (async () => {
            const { data, error } = await this.supabase
                .from('guilds')
                .select('settings')
                .eq('id', guildId)
                .maybeSingle();
            const settings = error || !data ? null : (data.settings || null);
            if (!error && gen === (this.settingsGen.get(guildId) ?? 0)) {
                this.settingsCache.set(guildId, { settings, expires: Date.now() + DatabaseManager.SETTINGS_TTL_MS });
            }
            return settings;
        })().finally(() => this.settingsInflight.delete(guildId));

        this.settingsInflight.set(guildId, request);
        return request;
    }

    async getGuildConfig(guildId: string, key: string): Promise<any> {
        const settings = await this.getSettingsRow(guildId);
        return settings && settings[key] !== undefined ? settings[key] : null;
    }

    async countGuildConfigsByPrefix(guildId: string, prefix: string): Promise<number> {
        const settings = await this.getSettingsRow(guildId);
        if (!settings) return 0;
        let count = 0;
        for (const k in settings) {
            if (k.startsWith(prefix)) count++;
        }
        return count;
    }

    async getGuildConfigsByPrefix(guildId: string, prefix: string): Promise<any[]> {
        const settings = await this.getSettingsRow(guildId);
        if (!settings) return [];
        const results = [];
        for (const k in settings) {
            if (k.startsWith(prefix)) {
                // simulate EAV response format
                results.push({ guild_id: guildId, config_key: k, config_value: settings[k] });
            }
        }
        return results;
    }

    async deleteGuildConfig(guildId: string, key: string) {
        await this.ensureGuild(guildId);
        return this.writeGuildSettings(guildId, (current) => {
            delete current[key];
            return current;
        });
    }

    // Ticket methods (Async)
    async createTicket(userId: string, guildId: string, channelId: string) {
        await this.ensureGuild(guildId);
        await this.ensureUser(userId);
        
        const { error } = await this.supabase
            .from('tickets')
            .insert({
                user_id: userId,
                guild_id: guildId,
                channel_id: channelId,
                created_at: Date.now()
            });

        if (error) console.error('Error creating ticket:', error);
    }

    async getTicket(ticketId: string): Promise<any> {
        const { data, error } = await this.supabase
            .from('tickets')
            .select('*')
            .eq('ticket_id', ticketId)
            .single();

        if (error) return null;
        return data;
    }

    async getTicketByChannel(channelId: string): Promise<any> {
        const { data, error } = await this.supabase
            .from('tickets')
            .select('*')
            .eq('channel_id', channelId)
            .single();

        if (error) return null;
        return data;
    }

    async getOpenTicketByUser(userId: string, guildId: string): Promise<any> {
        const { data, error } = await this.supabase
            .from('tickets')
            .select('*')
            .eq('user_id', userId)
            .eq('guild_id', guildId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (error) return null;
        return data;
    }

    async getOpenTicketsByGuild(guildId: string, limit = 25): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('tickets')
            .select('channel_id, user_id, created_at')
            .eq('guild_id', guildId)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error listing open tickets:', error);
            return [];
        }
        return data || [];
    }

    async closeTicket(ticketId: string) {
        const { error } = await this.supabase
            .from('tickets')
            .delete()
            .eq('ticket_id', ticketId);

        if (error) console.error('Error closing ticket:', error);
    }

    // Ticket Archive methods (Async)
    async saveTicketArchive(guildId: string, archiveData: any) {
        await this.ensureGuild(guildId);
        if (archiveData.ownerId) {
            await this.ensureUser(archiveData.ownerId);
        }

        const row: Record<string, unknown> = {
            channel_id: archiveData.channelId,
            guild_id: guildId,
            channel_name: archiveData.channelName,
            subject: archiveData.subject,
            owner_id: archiveData.ownerId,
            claimed_by_id: archiveData.claimedById,
            closed_by_id: archiveData.closedById,
            closed_by_is_owner: archiveData.closedByIsOwner,
            close_reason: archiveData.closeReason,
            open_time: archiveData.openTime,
            close_time: archiveData.closeTime,
            rating: archiveData.rating,
            status: archiveData.status,
        };
        if (archiveData.transcriptUrl !== undefined) {
            row.transcript_url = archiveData.transcriptUrl;
        }

        const { error } = await this.supabase.from('ticket_archives').upsert(row);

        if (error) console.error('Error saving ticket archive:', error);
    }

    async getTicketArchive(guildId: string, channelId: string): Promise<any> {
        const { data, error } = await this.supabase
            .from('ticket_archives')
            .select('*')
            .eq('guild_id', guildId)
            .eq('channel_id', channelId)
            .single();

        if (error || !data) return null;

        return {
            channelId: data.channel_id,
            channelName: data.channel_name,
            subject: data.subject,
            ownerId: data.owner_id,
            claimedById: data.claimed_by_id,
            closedById: data.closed_by_id,
            closedByIsOwner: data.closed_by_is_owner,
            closeReason: data.close_reason,
            openTime: data.open_time,
            closeTime: data.close_time,
            rating: data.rating,
            status: data.status,
            transcriptUrl: data.transcript_url || null,
        };
    }

    async updateTicketArchiveRating(guildId: string, channelId: string, rating: number) {
        const { error } = await this.supabase
            .from('ticket_archives')
            .update({ rating: rating })
            .eq('guild_id', guildId)
            .eq('channel_id', channelId);

        if (error) console.error('Error updating ticket archive rating:', error);
    }

    static readonly MAX_TRANSCRIPTS_PER_GUILD = 10;

    async saveTranscriptRecord(data: {
        guildId: string;
        channelId: string;
        channelName: string;
        fullPath: string;
        url: string;
        messageCount: number;
        participantCount: number;
        title: string;
    }) {
        await this.ensureGuild(data.guildId);
        // Un transcript por canal de ticket (reemplaza si se regenera)
        await this.supabase.from('transcripts').delete().eq('guild_id', data.guildId).eq('channel_id', data.channelId);

        const { error } = await this.supabase.from('transcripts').insert({
            guild_id: data.guildId,
            channel_id: data.channelId,
            channel_name: data.channelName,
            full_path: data.fullPath,
            url: data.url,
            message_count: data.messageCount,
            participant_count: data.participantCount,
            title: data.title,
        });
        if (error) console.error('Error saving transcript record:', error);

        await this.pruneGuildTranscripts(data.guildId, DatabaseManager.MAX_TRANSCRIPTS_PER_GUILD);
    }

    /** Conserva solo los N transcripts más recientes del servidor. */
    async pruneGuildTranscripts(guildId: string, keep = DatabaseManager.MAX_TRANSCRIPTS_PER_GUILD) {
        const { data, error } = await this.supabase
            .from('transcripts')
            .select('id, channel_id, full_path')
            .eq('guild_id', guildId)
            .order('created_at', { ascending: false });

        if (error || !data || data.length <= keep) return;

        const toRemove = data.slice(keep);
        const ids = toRemove.map((r) => r.id);
        const paths = toRemove.map((r) => r.full_path).filter(Boolean) as string[];
        const channelIds = toRemove.map((r) => r.channel_id).filter(Boolean) as string[];

        if (paths.length) {
            const { error: rmErr } = await this.supabase.storage.from('ticket-transcripts').remove(paths);
            if (rmErr) console.error('Error pruning transcript files:', rmErr.message);
        }

        const { error: delErr } = await this.supabase.from('transcripts').delete().in('id', ids);
        if (delErr) console.error('Error pruning transcript rows:', delErr.message);

        if (channelIds.length) {
            const { error: archErr } = await this.supabase
                .from('ticket_archives')
                .update({ transcript_url: null })
                .eq('guild_id', guildId)
                .in('channel_id', channelIds);
            if (archErr) console.error('Error clearing archive transcript urls:', archErr.message);
        }
    }

    // Mod action methods (Async)
    async addModAction(type: string, guildId: string, userId: string, moderatorId: string, reason: string) {
        await this.ensureGuild(guildId);
        await this.ensureUser(userId);
        
        const { error } = await this.supabase
            .from('mod_actions')
            .insert({
                type: type,
                guild_id: guildId,
                user_id: userId,
                moderator_id: moderatorId,
                reason: reason,
                timestamp: Date.now()
            });

        if (error) console.error('Error adding mod action:', error);
    }

    // Giveaway methods (Async)
    async createGiveaway(data: any): Promise<boolean> {
        if (data.guild_id) await this.ensureGuild(data.guild_id);
        const { error } = await this.supabase
            .from('giveaways')
            .insert(data);

        if (error) console.error('Error creating giveaway:', error);
        return !error;
    }

    async getDueGiveawayIds(now: number): Promise<string[]> {
        const { data, error } = await this.supabase
            .from('giveaways')
            .select('message_id')
            .eq('ended', false)
            .lte('end_time', now);

        if (error) {
            console.error('Error getting due giveaways:', error);
            return [];
        }
        return (data || []).map((row) => row.message_id);
    }

    async getGiveaway(messageId: string): Promise<any> {
        const { data, error } = await this.supabase
            .from('giveaways')
            .select('*')
            .eq('message_id', messageId)
            .single();

        if (error) return null;
        return data;
    }

    async addGiveawayParticipant(messageId: string, userId: string): Promise<boolean> {
        const giveaway = await this.getGiveaway(messageId);
        if (!giveaway) return false;

        let participants = giveaway.participants || [];
        if (!Array.isArray(participants)) participants = [];

        if (participants.includes(userId)) return false; // Already joined

        participants.push(userId);

        const { error } = await this.supabase
            .from('giveaways')
            .update({ participants: participants })
            .eq('message_id', messageId);

        if (error) console.error('Error adding participant:', error);
        return !error;
    }

    async removeGiveawayParticipant(messageId: string, userId: string): Promise<boolean> {
        const giveaway = await this.getGiveaway(messageId);
        if (!giveaway) return false;

        let participants = giveaway.participants || [];
        if (!Array.isArray(participants)) participants = [];

        if (!participants.includes(userId)) return false; // Not joined

        participants = participants.filter((id: string) => id !== userId);

        const { error } = await this.supabase
            .from('giveaways')
            .update({ participants: participants })
            .eq('message_id', messageId);

        if (error) console.error('Error removing participant:', error);
        return !error;
    }

    async endGiveaway(messageId: string, winnerIds: string[] = []) {
        const { error } = await this.supabase
            .from('giveaways')
            .update({ ended: true })
            .eq('message_id', messageId);

        if (error) console.error('Error ending giveaway:', error);
    }

    async deleteOldGiveaways(cutoffTimestamp: number) {
        const { error } = await this.supabase
            .from('giveaways')
            .delete()
            .eq('ended', true)
            .lt('end_time', cutoffTimestamp);

        if (error) console.error('Error deleting old giveaways:', error);
    }

    async deleteGiveaway(messageId: string): Promise<boolean> {
        const { error } = await this.supabase
            .from('giveaways')
            .delete()
            .eq('message_id', messageId);

        if (error) console.error('Error deleting giveaway by ID:', error);
        return !error;
    }

    // Poll methods (Async)
    async createPoll(data: any): Promise<boolean> {
        if (data.guild_id) await this.ensureGuild(data.guild_id);
        const { error } = await this.supabase.from('polls').insert(data);
        if (error) console.error('Error creating poll:', error);
        return !error;
    }

    async getPoll(messageId: string): Promise<any> {
        const { data, error } = await this.supabase
            .from('polls')
            .select('*')
            .eq('message_id', messageId)
            .single();
        if (error) return null;
        return data;
    }

    async votePoll(messageId: string, userId: string, optionIndex: number): Promise<{ success: boolean, message?: string, action?: string, options?: any }> {
        const poll = await this.getPoll(messageId);
        if (!poll) return { success: false, message: 'Encuesta no encontrada' };

        let voters = poll.voters || {};
        if (Array.isArray(voters)) {
            voters = {};
        }

        let action = 'voted';

        if (voters[userId] === optionIndex) {
            delete voters[userId];
            action = 'removed';
        } else {
            if (voters[userId] !== undefined) action = 'changed';
            voters[userId] = optionIndex;
        }

        let options = poll.options || [];
        
        options.forEach((opt: any) => opt.votes = 0);
        
        for (const uid in voters) {
            const optIdx = voters[uid];
            if (options[optIdx]) {
                options[optIdx].votes++;
            }
        }

        const { error } = await this.supabase
            .from('polls')
            .update({ voters: voters, options: options })
            .eq('message_id', messageId);

        if (error) {
            console.error('Error voting in poll:', error);
            return { success: false, message: 'Error interno al guardar tu voto.' };
        }

        return { success: true, action, options: options };
    }

    async deleteOldPolls(cutoffTimestamp: number): Promise<number> {
        const { data, error } = await this.supabase
            .from('polls')
            .delete()
            .lt('created_at', cutoffTimestamp)
            .select('message_id');

        if (error) {
            console.error('Error deleting old polls:', error);
            return 0;
        }
        return data ? data.length : 0;
    }

    async getExpiredActivePolls(): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('polls')
            .select('*')
            .eq('ended', false)
            .not('expires_at', 'is', null)
            .lt('expires_at', Date.now());

        if (error) {
            console.error('Error getting expired polls:', error);
            return [];
        }
        return data || [];
    }

    async endPoll(messageId: string) {
        const { error } = await this.supabase
            .from('polls')
            .update({ ended: true })
            .eq('message_id', messageId);

        if (error) console.error('Error ending poll:', error);
    }

    // --- Temp Roles ---
    async addTempRole(guildId: string, userId: string, roleId: string, expiresAt: number) {
        await this.ensureGuild(guildId);
        await this.ensureUser(userId);
        
        const { error } = await this.supabase
            .from('temp_roles')
            .insert({ guild_id: guildId, user_id: userId, role_id: roleId, expires_at: expiresAt });
        if (error) console.error('Error adding temp role:', error);
    }

    async getExpiredTempRoles(): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('temp_roles')
            .select('id, guild_id, user_id, role_id')
            .lte('expires_at', Date.now());
        if (error) { console.error('Error getting expired temp roles:', error); return []; }
        return data || [];
    }

    async deleteTempRole(id: number) {
        const { error } = await this.supabase
            .from('temp_roles')
            .delete()
            .eq('id', id);
        if (error) console.error('Error deleting temp role:', error);
    }

    // --- Reminders ---
    async addReminder(userId: string, guildId: string, channelId: string, message: string, remindAt: number) {
        await this.ensureGuild(guildId);
        await this.ensureUser(userId);
        
        const { error } = await this.supabase
            .from('reminders')
            .insert({ user_id: userId, guild_id: guildId, channel_id: channelId, message, remind_at: remindAt });
        if (error) console.error('Error adding reminder:', error);
    }

    async getExpiredReminders(): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('reminders')
            .select('id, user_id, guild_id, channel_id, message')
            .lte('remind_at', Date.now());
        if (error) { console.error('Error getting expired reminders:', error); return []; }
        return data || [];
    }

    async deleteReminder(id: number) {
        const { error } = await this.supabase
            .from('reminders')
            .delete()
            .eq('id', id);
        if (error) console.error('Error deleting reminder:', error);
    }

    // --- Mod Stats ---
    async getModActions(guildId: string, moderatorId?: string): Promise<any[]> {
        let query = this.supabase
            .from('mod_actions')
            .select('*')
            .eq('guild_id', guildId);
        if (moderatorId) query = query.eq('moderator_id', moderatorId);
        const { data, error } = await query;
        if (error) { console.error('Error getting mod actions:', error); return []; }
        return data || [];
    }

    // --- Temp Voice Channels ---
    async addTempVoiceChannel(guildId: string, channelId: string, ownerId: string) {
        await this.ensureGuild(guildId);
        await this.ensureUser(ownerId);
        
        const { error } = await this.supabase
            .from('temp_voice_channels')
            .upsert({ guild_id: guildId, channel_id: channelId, owner_id: ownerId, created_at: Date.now() });
        if (error) console.error('Error adding temp voice channel:', error);
    }

    async removeTempVoiceChannel(channelId: string) {
        const { error } = await this.supabase
            .from('temp_voice_channels')
            .delete()
            .eq('channel_id', channelId);
        if (error) console.error('Error removing temp voice channel:', error);
    }

    async getTempVoiceChannels(guildId: string): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('temp_voice_channels')
            .select('*')
            .eq('guild_id', guildId);
        if (error) { console.error('Error getting temp voice channels:', error); return []; }
        return data || [];
    }

    async isTempVoiceChannel(channelId: string): Promise<boolean> {
        const { data, error } = await this.supabase
            .from('temp_voice_channels')
            .select('channel_id')
            .eq('channel_id', channelId)
            .single();
        if (error) return false;
        return !!data;
    }
}

const databaseManager = new DatabaseManager();
export default databaseManager;
