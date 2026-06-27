import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

export default {
    category: '🛡️ Moderación',
    data: new SlashCommandBuilder()
        .setName('config_logs')
        .setDescription('🛡️ Configura el canal donde se enviarán los reportes de auditoría (logs)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option => 
            option.setName('canal')
                .setDescription('El canal de texto para los logs')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        ),

    async execute(interaction: any) {
        await interaction.deferReply({ ephemeral: true });

        const channel = interaction.options.getChannel('canal');

        try {
            await db.setGuildConfig(interaction.guildId, 'logs_channel', channel.id);

            const embed = new EmbedBuilder()
                .setTitle('✅ Canal de Logs Configurado')
                .setDescription(`Todos los reportes de auditoría (mensajes borrados, cambios de roles, uniones a canales de voz) se enviarán a partir de ahora al canal ${channel}.`)
                .setColor(config.COLOR_GENERAL);

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error configurando logs:', error);
            await interaction.editReply({ content: '❌ Hubo un error al guardar la configuración en la base de datos.' });
        }
    }
};
