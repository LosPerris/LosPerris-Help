import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

export default {
    data: new SlashCommandBuilder()
        .setName('setlogs')
        .setDescription('⚙️ Configura el canal donde se enviarán los registros (logs) del servidor')
        .addChannelOption(option =>
            option.setName('canal')
                .setDescription('Canal de texto para los logs')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) {
            return interaction.reply('Este comando solo funciona como Slash Command.');
        }

        const channel = interaction.options.getChannel('canal');

        try {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });

            await db.setGuildConfig(interaction.guild.id, 'modlogs_channel', channel.id);

            const embed = new EmbedBuilder()
                .setTitle('✅ Sistema de Logs Configurado')
                .setDescription(`Todos los registros de moderación, mensajes borrados y editados se enviarán a ${channel}.`)
                .setColor(config.COLOR_GENERAL);

            await interaction.editReply({ embeds: [embed] });

            // Send a test message to the new logs channel
            const testEmbed = new EmbedBuilder()
                .setTitle('📝 Inicialización de Logs')
                .setDescription(`Este canal ha sido configurado por ${interaction.user} para recibir registros de auditoría y moderación.`)
                .setColor(config.COLOR_GENERAL)
                .setTimestamp();

            await channel.send({ embeds: [testEmbed] });

        } catch (error) {
            console.error('Error configuring logs channel:', error);
            await interaction.editReply('❌ Hubo un error al guardar la configuración en la base de datos.');
        }
    },

    // Prefix command metadata
    name: 'setlogs',
    description: '⚙️ Configura el canal de auditoría (logs)',
    category: '⚙️ Configuración'
};
