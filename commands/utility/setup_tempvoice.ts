import { SlashCommandBuilder, EmbedBuilder, ChannelType, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    category: '🔊 Canales de Voz',
    data: new SlashCommandBuilder()
        .setName('tempvoz_setup')
        .setDescription('🔊 Configura canales de voz temporales (Join to Create)')
        .addChannelOption(option =>
            option.setName('canal')
                .setDescription('El canal de voz principal')
                .addChannelTypes(ChannelType.GuildVoice)
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        const channel = interaction.options.getChannel('canal');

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
