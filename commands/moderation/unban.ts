import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';

export default {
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

    async autocomplete(interaction: any) {
        const focusedValue = interaction.options.getFocused();

        try {
            const bans = await interaction.guild.bans.fetch();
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

    async execute(interaction: any, client: any) {
        const member = Permissions.checkMod(interaction);
        if (!member) return;

        const userId = interaction.options.getString('userid');
        const razon = interaction.options.getString('razon') || 'No especificada';

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            await interaction.guild.members.unban(userId, razon);
            await db.addModAction('unban', interaction.guildId, userId, interaction.user.id, razon);
            
            const successEmbed = new EmbedBuilder()
                .setTitle('✅ Usuario desbaneado')
                .setDescription(`El usuario con ID \`${userId}\` ha sido desbaneado.`)
                .addFields({ name: 'Razón', value: razon, inline: false })
                .setColor(Colors.SUCCESS);
            
            await interaction.editReply({ embeds: [successEmbed] });

        } catch (error: any) {
            console.error('Error in unban command:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription('❌ No se pudo desbanear al usuario. Puede que el ID sea inválido o el usuario no esté baneado.')
                .setColor(Colors.ERROR);
            
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
