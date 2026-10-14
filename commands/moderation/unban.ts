import { EmbedBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { getModerationSettings } from '../../utils/guildSettings';
import { sendPublicStyled } from '../../utils/modPublic';
import { moderationContext } from '../../utils/messageContext';
import { resolveUnbanPublicText, resolveEmbedColor, EMBED_COLOR_DEFAULTS } from '../../utils/customMessages';

export default {
    category: '🛡️ Moderación',
    _data: null,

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
            const modSettings = await getModerationSettings(interaction.guildId);
            await interaction.guild.members.unban(userId, razon);
            await db.addModAction('unban', interaction.guildId, userId, interaction.user.id, razon);

            const unbannedUser = await interaction.client.users.fetch(userId).catch(() => null);
            const unbanCtx = moderationContext({
                guild: interaction.guild,
                target: unbannedUser,
                targetId: userId,
                moderator: interaction.user,
                extra: { reason: razon },
            });
            const unbanVars = unbanCtx.vars;
            const publicText = await resolveUnbanPublicText(guildId, unbanVars);
            const unbanColor = await resolveEmbedColor(guildId, 'unban_color', EMBED_COLOR_DEFAULTS.unban_color);
            const unbanFields = [
                { name: await t(guildId, 'common.logUser'), value: `\`${userId}\``, inline: true },
                { name: await t(guildId, 'common.logModerator'), value: `${interaction.user.tag}\n<@${interaction.user.id}>`, inline: true },
                { name: await t(guildId, 'common.logReason'), value: razon, inline: false },
            ];

            const confirmEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.unban.confirmDesc', { userId, reason: razon }))
                .setColor(Colors.SUCCESS);

            if (modSettings.unban_public) {
                const sent = await sendPublicStyled(interaction.guild, interaction.channel, {
                    stylePrefix: 'unban',
                    title: publicText.title,
                    description: publicText.description,
                    color: unbanColor,
                    thumbnailUrl: interaction.guild.iconURL(),
                    fields: unbanFields,
                    context: unbanCtx,
                });
                const channelMention = sent?.channel?.toString?.() || interaction.channel?.toString?.() || '';
                await interaction.editReply({
                    embeds: [confirmEmbed.setDescription(await t(guildId, 'commands.unban.confirmPublicDesc', {
                        userId,
                        reason: razon,
                        channel: channelMention
                    }))]
                });
            } else {
                await interaction.editReply({ embeds: [confirmEmbed] });
            }

            const logEmbed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.unban.logTitle'))
                .setColor(Colors.MODERATION)
                .addFields(
                    { name: await t(guildId, 'common.logUser'), value: `\`${userId}\``, inline: true },
                    { name: await t(guildId, 'common.logModerator'), value: `${interaction.user.tag} (<@${interaction.user.id}>)`, inline: true },
                    { name: await t(guildId, 'common.logReason'), value: razon, inline: false }
                )
                .setTimestamp();
            await sendModLog(client || interaction.client, interaction.guildId, logEmbed);

        } catch (error: any) {
            console.error('Error in unban command:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.unban.errGeneric'))
                .setColor(Colors.ERROR);

            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
