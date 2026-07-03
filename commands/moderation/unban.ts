import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '🛡️ Moderación',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('ban_remove')
            .addStringOption(option =>
                slashOpt(
                    option.setName('userid').setAutocomplete(true).setRequired(true),
                    'ban_remove', 'userid'))
            .addStringOption(option =>
                slashOpt(
                    option.setName('razon').setRequired(false),
                    'ban_remove', 'razon'))
            .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
        'ban_remove'
    ),

    async autocomplete(interaction: any) {
        const focusedValue = interaction.options.getFocused();
        const guildId = interaction.guildId;

        try {
            const bans = await interaction.guild.bans.fetch();
            const filtered = Array.from(bans.values())
                .filter((ban: any) =>
                    ban.user.id.startsWith(focusedValue) ||
                    ban.user.tag.toLowerCase().includes(focusedValue.toLowerCase())
                )
                .slice(0, 25);

            await interaction.respond(
                await Promise.all(filtered.map(async (ban: any) => ({
                    name: `${ban.user.tag} (${await t(guildId, 'commands.unban.autocompleteReason', { reason: ban.reason || 'N/A' })})`,
                    value: ban.user.id
                })))
            );
        } catch (error: any) {
            console.error('Error in unban autocomplete:', error);
            await interaction.respond([]);
        }
    },

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        const member = await Permissions.checkMod(interaction);
        if (!member) return;

        const userId = interaction.options.getString('userid');
        const razon = interaction.options.getString('razon') || await t(guildId, 'commands.unban.noReason');

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            await interaction.guild.members.unban(userId, razon);
            await db.addModAction('unban', interaction.guildId, userId, interaction.user.id, razon);
            
            const successEmbed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.unban.successTitle'))
                .setDescription(await t(guildId, 'commands.unban.successDesc', { userId }))
                .addFields({ name: await t(guildId, 'commands.unban.reasonLabel'), value: razon, inline: false })
                .setColor(Colors.SUCCESS);
            
            await interaction.editReply({ embeds: [successEmbed] });

        } catch (error: any) {
            console.error('Error in unban command:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.unban.errGeneric'))
                .setColor(Colors.ERROR);
            
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
