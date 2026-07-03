import { SlashCommandBuilder, EmbedBuilder, ChannelType, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '🔊 Temp Channels',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('tc_setup')
            .addChannelOption(option =>
                slashOpt(
                    option.setName('channel').addChannelTypes(ChannelType.GuildVoice).setRequired(true),
                    'tc_setup', 'channel'))
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        'tc_setup'
    ),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        const channel = interaction.options.getChannel('channel');

        await db.setGuildConfig(interaction.guild.id, 'temp_voice_trigger', channel.id);

        if (channel.parentId) {
            await db.setGuildConfig(interaction.guild.id, 'temp_voice_category', channel.parentId);
        }

        const successEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.setup_tempvoice.success', { channel: channel.toString() })).setColor(Colors.SUCCESS);
        await interaction.reply({
            embeds: [successEmbed],
            flags: MessageFlags.Ephemeral
        });
    }
};
