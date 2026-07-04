import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('mod')
            .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
            .addSubcommand(subcommand => 
                slashSubDesc(slashSubName(subcommand.setName('stats'), 'mod', 'stats'), 'mod', 'stats')
                .addUserOption(option =>
                    slashSubOpt(
                        option.setName('moderador').setRequired(false),
                        'mod', 'stats', 'moderador'))
            ),
        'mod'
    ),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) return;

        const guildId = interaction.guildId || 'es';
        const member = await Permissions.checkAdmin(interaction);
        if (!member) return;

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const targetUser = interaction.options.getUser('moderador');

        try {
            const actions = await db.getModActions(guildId, targetUser?.id);

            if (actions.length === 0) {
                const target = targetUser
                    ? await t(guildId, 'commands.modstats.emptyTarget', { user: targetUser.tag })
                    : await t(guildId, 'commands.modstats.emptyServer');
                const embed = new EmbedBuilder().setDescription(await t(guildId, 'commands.modstats.empty', { target })).setColor(Colors.SUCCESS);
                return interaction.editReply({ embeds: [embed], content: null });
            }

            const counts: Record<string, number> = {};
            actions.forEach((a: any) => {
                counts[a.type] = (counts[a.type] || 0) + 1;
            });

            const embed = new EmbedBuilder()
                .setColor(Colors.INFO)
                .setTimestamp();

            if (targetUser) {
                embed.setTitle(await t(guildId, 'commands.modstats.userTitle', { user: targetUser.tag }))
                    .setThumbnail(targetUser.displayAvatarURL())
                    .setDescription(await t(guildId, 'commands.modstats.userDesc', { guild: interaction.guild.name }))
                    .addFields(
                        { name: await t(guildId, 'commands.modstats.bans'), value: (counts['ban'] || 0).toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.kicks'), value: (counts['kick'] || 0).toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.warns'), value: (counts['warn'] || 0).toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.timeouts'), value: (counts['timeout'] || 0).toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.totalActions'), value: actions.length.toString(), inline: true }
                    );
            } else {
                const modCount: Record<string, number> = {};
                actions.forEach((a: any) => {
                    modCount[a.moderator_id] = (modCount[a.moderator_id] || 0) + 1;
                });

                const topMods = Object.entries(modCount)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5);

                const topModsList = (await Promise.all(
                    topMods.map(([id, count], i) =>
                        t(guildId, 'commands.modstats.topModEntry', { index: i + 1, id, count })
                    )
                )).join('\n');

                embed.setTitle(await t(guildId, 'commands.modstats.serverTitle', { guild: interaction.guild.name }))
                    .setThumbnail(interaction.guild.iconURL() || null)
                    .addFields(
                        { name: await t(guildId, 'commands.modstats.bans'), value: (counts['ban'] || 0).toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.kicks'), value: (counts['kick'] || 0).toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.warns'), value: (counts['warn'] || 0).toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.timeouts'), value: (counts['timeout'] || 0).toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.totalActions'), value: actions.length.toString(), inline: true },
                        { name: await t(guildId, 'commands.modstats.topMods'), value: topModsList || await t(guildId, 'commands.modstats.noData'), inline: false }
                    );
            }

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error in modstats command:', error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.modstats.errGeneric')).setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    name: 'modstats',
    description: '📊 Muestra estadísticas de moderación del servidor',
    category: '🛡️ Moderación'
};
