import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags  } from 'discord.js';
import db from '../../config/database';

export default {
    category: '🛡️ Moderación',
    data: new SlashCommandBuilder()
        .setName('config_confesiones')
        .setDescription('⚙️ Configura el canal donde se enviarán las confesiones.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption(option => 
            option.setName('canal')
                .setDescription('El canal de texto para las confesiones')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        ),

    async execute(interaction: any, client: any) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const channel = interaction.options.getChannel('canal');
        const guildId = interaction.guildId;

        try {
            await db.setGuildConfig(guildId, 'confessions_channel', channel.id);
            const successEmbed = new EmbedBuilder().setDescription(`✅ El canal para las confesiones ha sido configurado en ${channel}.`).setColor(0x00FF00);
            await interaction.editReply({ embeds: [successEmbed], content: null });
        } catch (error: any) {
            console.error('Error configurando canal de confesiones:', error);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al guardar la configuración en la base de datos.').setColor(0xFF0000);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
