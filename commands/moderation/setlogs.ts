import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } from 'discord.js';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '🛡️ Moderación',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('config_logs')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addChannelOption(option =>
                slashOpt(
                    option.setName('canal').addChannelTypes(ChannelType.GuildText).setRequired(true),
                    'config_logs', 'canal')
            ),
        'config_logs'
    ),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';
        const member = await Permissions.checkAdmin(interaction);
        if (!member) return;

        await interaction.deferReply({ ephemeral: true });

        const channel = interaction.options.getChannel('canal');

        try {
            await db.setGuildConfig(interaction.guildId, 'logs_channel', channel.id);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.setlogs.successTitle'))
                .setDescription(await t(guildId, 'commands.setlogs.successDesc', { channel: channel.toString() }))
                .setColor(Colors.SUCCESS);

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error configurando logs:', error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.setlogs.errGeneric')).setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
