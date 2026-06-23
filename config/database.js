const { createClient } = require('@supabase/supabase-js');
const path = require('path');
const fs = require('fs');
const supabaseConfig = require('../supabase/configSupabase');

// Ensure Env Vars
if (!supabaseConfig.isValid()) {
    console.error('❌ Missing SUPABASE_URL or SUPABASE_KEY in .env file (checked via configSupabase)');
}

class DatabaseManager {
    constructor() {
        this.supabase = createClient(supabaseConfig.url, supabaseConfig.key);
        console.log('✅ Supabase initialized');
    }

    // Warning methods (Async)
    async addWarning(userId, guildId, moderatorId, reason) {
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

    async getWarnings(userId, guildId) {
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

    async removeWarning(warningId) {
        const { error } = await this.supabase
            .from('warnings')
            .delete()
            .eq('id', warningId);

        if (error) console.error('Error removing warning:', error);
    }

    async clearWarnings(userId, guildId) {
        const { error } = await this.supabase
            .from('warnings')
            .delete()
            .eq('user_id', userId)
            .eq('guild_id', guildId);

        if (error) console.error('Error clearing warnings:', error);
    }

    // User data methods (Async)
    async setUserData(userId, guildId, key, value) {
        const { error } = await this.supabase
            .from('user_data')
            .upsert({ user_id: userId, guild_id: guildId, data_key: key, data_value: value });

        if (error) console.error('Error setting user data:', error);
    }

    async getUserData(userId, guildId, key) {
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
    async setGuildConfig(guildId, key, value) {
        const { error } = await this.supabase
            .from('guild_config')
            .upsert({ guild_id: guildId, config_key: key, config_value: value });

        if (error) console.error('Error setting guild config:', error);
    }

    async getGuildConfig(guildId, key) {
        const { data, error } = await this.supabase
            .from('guild_config')
            .select('config_value')
            .eq('guild_id', guildId)
            .eq('config_key', key)
            .single();

        if (error) return null;
        return data ? data.config_value : null;
    }

    async countGuildConfigsByPrefix(guildId, prefix) {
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

    async getGuildConfigsByPrefix(guildId, prefix) {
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

    async deleteGuildConfig(guildId, key) {
        const { error } = await this.supabase
            .from('guild_config')
            .delete()
            .eq('guild_id', guildId)
            .eq('config_key', key);

        if (error) console.error('Error deleting guild config:', error);
    }

    // Ticket methods (Async)
    async createTicket(userId, guildId, channelId) {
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

    async getTicket(ticketId) {
        const { data, error } = await this.supabase
            .from('tickets')
            .select('*')
            .eq('ticket_id', ticketId)
            .single();

        if (error) return null;
        return data;
    }

    async getTicketByChannel(channelId) {
        const { data, error } = await this.supabase
            .from('tickets')
            .select('*')
            .eq('channel_id', channelId)
            .single();

        if (error) return null;
        return data;
    }

    async closeTicket(ticketId) {
        const { error } = await this.supabase
            .from('tickets')
            .update({ status: 'closed', closed_at: Date.now() })
            .eq('ticket_id', ticketId);

        if (error) console.error('Error closing ticket:', error);
    }

    // Mod action methods (Async)
    async addModAction(type, userId, moderatorId, reason) {
        const { error } = await this.supabase
            .from('mod_actions')
            .insert({
                type: type,
                user_id: userId,
                moderator_id: moderatorId,
                reason: reason,
                timestamp: Date.now()
            });

        if (error) console.error('Error adding mod action:', error);
    }

    // Giveaway methods (Async)
    async createGiveaway(data) {
        const { error } = await this.supabase
            .from('giveaways')
            .insert(data);

        if (error) console.error('Error creating giveaway:', error);
        return !error;
    }

    async getActiveGiveaways() {
        const { data, error } = await this.supabase
            .from('giveaways')
            .select('*')
            .eq('ended', false);

        if (error) {
            console.error('Error getting active giveaways:', error);
            return [];
        }
        return data;
    }

    async getGiveaway(messageId) {
        const { data, error } = await this.supabase
            .from('giveaways')
            .select('*')
            .eq('message_id', messageId)
            .single();

        if (error) return null;
        return data;
    }

    async addGiveawayParticipant(messageId, userId) {
        // Fetch current participants first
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

    async endGiveaway(messageId, winnerIds = []) {
        // We can store winners if we expand the schema, currently logic handles text announcement.
        // But for DB cleanliness, let's mark it ended.
        const { error } = await this.supabase
            .from('giveaways')
            .update({ ended: true })
            .eq('message_id', messageId);

        if (error) console.error('Error ending giveaway:', error);
    }

    async deleteOldGiveaways(cutoffTimestamp) {
        const { error } = await this.supabase
            .from('giveaways')
            .delete()
            .eq('ended', true)
            .lt('end_time', cutoffTimestamp);

        if (error) console.error('Error deleting old giveaways:', error);
    }

    async deleteGiveaway(messageId) {
        const { error } = await this.supabase
            .from('giveaways')
            .delete()
            .eq('message_id', messageId);

        if (error) console.error('Error deleting giveaway by ID:', error);
        return !error;
    }

    // Poll methods (Async)
    async createPoll(data) {
        const { error } = await this.supabase.from('polls').insert(data);
        if (error) console.error('Error creating poll:', error);
        return !error;
    }

    async getPoll(messageId) {
        const { data, error } = await this.supabase
            .from('polls')
            .select('*')
            .eq('message_id', messageId)
            .single();
        if (error) return null;
        return data;
    }

    async votePoll(messageId, userId, optionIndex) {
        // Fetch current state
        const poll = await this.getPoll(messageId);
        if (!poll) return { success: false, message: 'Encuesta no encontrada' };

        // Check if user already voted
        let voters = poll.voters || [];
        if (voters.includes(userId)) {
            return { success: false, message: 'Ya has votado en esta encuesta.' };
        }

        // Update counts
        let options = poll.options;
        if (options[optionIndex]) {
            options[optionIndex].votes += 1;
        } else {
            return { success: false, message: 'Opción inválida' };
        }

        voters.push(userId);

        const { error } = await this.supabase
            .from('polls')
            .update({ options: options, voters: voters })
            .eq('message_id', messageId);

        if (error) {
            console.error('Error voting:', error);
            return { success: false, message: 'Error de base de datos' };
        }

        return { success: true, options: options }; // Return new options to update UI
    }

    async deleteOldPolls(cutoffTimestamp) {
        const { data, error } = await this.supabase
            .from('polls')
            .delete()
            .lt('created_at', cutoffTimestamp)
            .select(); // Select to get returned rows

        if (error) {
            console.error('Error deleting old polls:', error);
            return 0;
        }
        return data ? data.length : 0;
    }

    async getExpiredActivePolls() {
        const { data, error } = await this.supabase
            .from('polls')
            .select('*')
            .eq('ended', false)
            .not('expires_at', 'is', null) // Only checks polls with expiration
            .lt('expires_at', Date.now());

        if (error) {
            console.error('Error getting expired polls:', error);
            return [];
        }
        return data;
    }

    async endPoll(messageId) {
        const { error } = await this.supabase
            .from('polls')
            .update({ ended: true })
            .eq('message_id', messageId);

        if (error) console.error('Error ending poll:', error);
    }

    // Confession methods (Async)
    async addConfessionHistory(guildId, userId, text, isAnonymous) {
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
}

// Export singleton instance
module.exports = new DatabaseManager();
