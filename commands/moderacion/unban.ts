import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('✅ Desbanea a un usuario por ID')
        .addStringOption(option =>
            option.setName('userid')
                .setDescription('ID del usuario a desbanear')
                .setAutocomplete(true)
                .setRequired(true))
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón del desbaneo')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    // Autocomplete handler (no database usage here currently, fetches from Discord API)
    async autocomplete(interaction: any) {
        const focusedValue = interaction.options.getFocused();

        try {
            const bans = await interaction.guild.bans.fetch();
            // Filter bans based on user tag or ID matches
            // Limit to 25 choices max for Discord API
            const filtered = Array.from(bans.values())
                .filter((ban: any) =>
                    ban.user.id.startsWith(focusedValue) ||
                    ban.user.tag.toLowerCase().includes(focusedValue.toLowerCase())
                )
                .slice(0, 25);

            await interaction.respond(
                filtered.map((ban: any) => ({ name: `${ban.user.tag} (Razon: ${ban.reason || 'N/A'})`, value: ban.user.id }))
            );
        } catch (error: any) {
            console.error('Error in unban autocomplete:', error);
            await interaction.respond([]);
        }
    },

    // Slash command execution
    };
