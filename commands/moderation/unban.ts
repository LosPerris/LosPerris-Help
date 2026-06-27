import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits  } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';

export default {
    // Datos del comando Slash
    category: '🛡️ Moderación',
    data: new SlashCommandBuilder()
        .setName('ban_remove')
        .setDescription('🔓 Desbanea a un usuario previamente baneado')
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
    async execute(interaction: any, client: any) {
        const userId = interaction.options.getString('userid');
        const razon = interaction.options.getString('razon') || 'No especificada';

        await interaction.deferReply({ flags: 64 }); // 64 = Ephemeral

        try {
            await interaction.guild.members.unban(userId, razon);
            
            // Record unban in database
            await db.addModAction('unban', interaction.guildId, userId, interaction.user.id, razon);
            
            const successEmbed = new EmbedBuilder()
                .setTitle('✅ Usuario desbaneado')
                .setDescription(`El usuario con ID \`${userId}\` ha sido desbaneado.`)
                .addFields({ name: 'Razón', value: razon, inline: false })
                .setColor(0x00FF00); // Green
            
            await interaction.editReply({ embeds: [successEmbed] });

        } catch (error: any) {
            console.error('Error in unban command:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription('❌ No se pudo desbanear al usuario. Puede que el ID sea inválido o el usuario no esté baneado.')
                .setColor(0xFF0000); // Red
            
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
