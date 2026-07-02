import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    category: '🛡️ Moderación',
    data: new SlashCommandBuilder()
        .setName('config_confesiones')
        .setDescription('⚙️ Configura el canal para enviar las confesiones')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption(option => 
            option.setName('canal')
                .setDescription('El canal de texto para las confesiones')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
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
