import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '🛡️ Moderación',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('config_confesiones')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addChannelOption(option =>
                slashOpt(
                    option.setName('canal').addChannelTypes(ChannelType.GuildText).setRequired(true),
                    'config_confesiones', 'canal')
            ),
        'config_confesiones'
    ),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId;
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const channel = interaction.options.getChannel('canal');

        try {
            await db.setGuildConfig(guildId, 'confessions_channel', channel.id);
            const successEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.setconfessions.success', { channel: channel.toString() })).setColor(Colors.SUCCESS);
            await interaction.editReply({ embeds: [successEmbed], content: null });
        } catch (error: any) {
            console.error('Error configurando canal de confesiones:', error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.setconfessions.errGeneric')).setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
