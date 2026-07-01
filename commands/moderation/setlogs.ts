import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';

export default {
    category: '🛡️ Moderación',
    data: new SlashCommandBuilder()
        .setName('config_logs')
        .setDescription('📝 Configura el canal de registros (logs)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option => 
            option.setName('canal')
                .setDescription('El canal de texto para los logs')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        ),

    async execute(interaction: any) {
        const member = Permissions.checkAdmin(interaction);
        if (!member) return;

        await interaction.deferReply({ ephemeral: true });

        const channel = interaction.options.getChannel('canal');

        try {
            await db.setGuildConfig(interaction.guildId, 'logs_channel', channel.id);

            const embed = new EmbedBuilder()
                .setTitle('✅ Canal de Logs Configurado')
                .setDescription(`Todos los reportes de auditoría (mensajes borrados, cambios de roles, uniones a canales de voz) se enviarán a partir de ahora al canal ${channel}.`)
                .setColor(Colors.SUCCESS);

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error configurando logs:', error);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al guardar la configuración en la base de datos.').setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
