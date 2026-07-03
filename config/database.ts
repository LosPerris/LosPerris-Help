import { createClient, SupabaseClient } from '@supabase/supabase-js';
import supabaseConfig from '../supabase/configSupabase';
import config from './config';

// Ensure Env Vars
if (!supabaseConfig.isValid()) {
    console.error('❌ Missing SUPABASE_URL or SUPABASE_KEY in .env file (checked via configSupabase)');
}

class DatabaseManager {
    public supabase: SupabaseClient;
    private configCache: Map<string, { value: any, expires: number }> = new Map();

    constructor() {
        this.supabase = createClient(supabaseConfig.url, supabaseConfig.key);
        console.log('✅ Supabase initialized');
    }

    // Warning methods (Async)
    async addWarning(userId: string, guildId: string, moderatorId: string, reason: string) {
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
        const { error } = await this.supabase
            .from('user_data')
            .upsert({ user_id: userId, guild_id: guildId, data_key: key, data_value: value });

        if (error) console.error('Error setting user data:', error);
    }

    async getUserData(userId: string, guildId: string, key: string): Promise<any> {
        const { data, error } = await this.supabase
            .from('user_data')
            .select('data_value')
            .eq('user_id', userId)
            .eq('guild_id', guildId)
            .eq('data_key', key)
            .single();

        if (error) return null;
        return data ? data.data_value : null;
    }

    // Guild config methods (Async)
    async setGuildConfig(guildId: string, key: string, value: any) {
        const { error } = await this.supabase
            .from('guild_config')
            .upsert({ guild_id: guildId, config_key: key, config_value: value });

        if (error) {
            console.error('Error setting guild config:', error);
        } else {
            this.configCache.set(`${guildId}_${key}`, { value, expires: Date.now() + config.CACHE_TTL });
        }
    }

    async getGuildConfig(guildId: string, key: string): Promise<any> {
        const cacheKey = `${guildId}_${key}`;
        const cached = this.configCache.get(cacheKey);
        
        if (cached && cached.expires > Date.now()) {
            return cached.value;
        }

        const { data, error } = await this.supabase
            .from('guild_config')
            .select('config_value')
            .eq('guild_id', guildId)
            .eq('config_key', key)
            .single();

        if (error) return null;
        
        const value = data ? data.config_value : null;
        this.configCache.set(cacheKey, { value, expires: Date.now() + config.CACHE_TTL });
        return value;
    }

    async countGuildConfigsByPrefix(guildId: string, prefix: string): Promise<number> {
        const { count, error } = await this.supabase
            .from('guild_config')
            .select('*', { count: 'exact', head: true })
            .eq('guild_id', guildId)
            .like('config_key', `${prefix}%`);

        if (error) {
            console.error('Error counting guild configs:', error);
            return 0;
        }
        return count || 0;
    }

    async getGuildConfigsByPrefix(guildId: string, prefix: string): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('guild_config')
            .select('*')
            .eq('guild_id', guildId)
            .like('config_key', `${prefix}%`);

        if (error) {
            console.error('Error getting guild configs by prefix:', error);
            return [];
        }
        return data || [];
    }

    async deleteGuildConfig(guildId: string, key: string) {
        const { error } = await this.supabase
            .from('guild_config')
            .delete()
            .eq('guild_id', guildId)
            .eq('config_key', key);

        if (error) {
            console.error('Error deleting guild config:', error);
        } else {
            this.configCache.delete(`${guildId}_${key}`);
        }
    }

    // Ticket methods (Async)
    async createTicket(userId: string, guildId: string, channelId: string) {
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
            .is('closed_at', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (error) return null;
        return data;
    }

    async closeTicket(ticketId: string) {
        const { error } = await this.supabase
            .from('tickets')
            .update({ status: 'closed', closed_at: Date.now() })
            .eq('ticket_id', ticketId);

        if (error) console.error('Error closing ticket:', error);
    }

    // Mod action methods (Async)
    async addModAction(type: string, guildId: string, userId: string, moderatorId: string, reason: string) {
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
        const { error } = await this.supabase
            .from('giveaways')
            .insert(data);

        if (error) console.error('Error creating giveaway:', error);
        return !error;
    }

    async getActiveGiveaways(): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('giveaways')
            .select('*')
            .eq('ended', false);

        if (error) {
            console.error('Error getting active giveaways:', error);
            return [];
        }
        return data || [];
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
            // Migrar sobre la marcha si es un array viejo
            voters = {};
        }

        let action = 'voted';

        if (voters[userId] === optionIndex) {
            // Mismo voto: quitar
            delete voters[userId];
            action = 'removed';
        } else {
            // Cambiar o añadir
            if (voters[userId] !== undefined) action = 'changed';
            voters[userId] = optionIndex;
        }

        let options = poll.options || [];
        
        // Reset votes
        options.forEach((opt: any) => opt.votes = 0);
        
        // Recalculate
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
            .select();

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

    // Confession methods (Async)
    async addConfessionHistory(guildId: string, userId: string, text: string, isAnonymous: boolean) {
        const { error } = await this.supabase
            .from('confessions_history')
            .insert({
                guild_id: guildId,
                user_id: userId,
                confession_text: text,
                is_anonymous: isAnonymous,
                timestamp: Date.now()
            });

        if (error) console.error('Error saving confession history:', error);
    }

    // --- Temp Roles ---
    async addTempRole(guildId: string, userId: string, roleId: string, expiresAt: number) {
        const { error } = await this.supabase
            .from('temp_roles')
            .insert({ guild_id: guildId, user_id: userId, role_id: roleId, expires_at: expiresAt });
        if (error) console.error('Error adding temp role:', error);
    }

    async getExpiredTempRoles(): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('temp_roles')
            .select('*')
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
        const { error } = await this.supabase
            .from('reminders')
            .insert({ user_id: userId, guild_id: guildId, channel_id: channelId, message, remind_at: remindAt });
        if (error) console.error('Error adding reminder:', error);
    }

    async getExpiredReminders(): Promise<any[]> {
        const { data, error } = await this.supabase
            .from('reminders')
            .select('*')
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
