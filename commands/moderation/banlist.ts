import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc } from '../../utils/slashI18n';

export default {
    category: '🛡️ Moderación',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('ban_list')
            .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
        'ban_list'
    ),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        const member = await Permissions.checkMod(interaction);
        if (!member) return;

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const bans = await interaction.guild.bans.fetch();
            const noReason = await t(guildId, 'commands.banlist.noReason');

            if (bans.size === 0) {
                const embed = new EmbedBuilder().setDescription(await t(guildId, 'commands.banlist.empty')).setColor(Colors.SUCCESS);
                return interaction.editReply({ embeds: [embed], content: null });
            }

            const bannedMembers = await Promise.all(
                Array.from(bans.values()).slice(0, 25).map(async (ban: any) =>
                    await t(guildId, 'commands.banlist.entry', { tag: ban.user.tag, reason: ban.reason || noReason })
                )
            );

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.banlist.title'))
                .setDescription(bannedMembers.join('\n\n'))
                .setColor(Colors.MODERATION)
                .setFooter({ text: await t(guildId, 'commands.banlist.footer', { count: bans.size }) })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

        } catch (error: any) {
            console.error(error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.banlist.errGeneric')).setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
