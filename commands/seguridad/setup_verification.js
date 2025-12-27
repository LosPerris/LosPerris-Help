const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const verificationSystem = require('../../utils/verification/verificationSystem');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup_verification')
        .setDescription('🛡️ Configurar verificación con Cookie-API')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option =>
            option.setName('canal')
                .setDescription('Canal donde enviar el panel')
                .setRequired(true))
        .addRoleOption(option =>
            option.setName('rol')
                .setDescription('Rol que se dará al verificar')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const channel = interaction.options.getChannel('canal');
        const role = interaction.options.getRole('rol');

        if (!channel.isTextBased()) {
            return interaction.editReply({ content: '❌ El canal debe ser de texto.' });
        }

        try {
            await verificationSystem.setupVerification(interaction, channel, role);
        } catch (error) {
            console.error(error);
            await interaction.editReply({ content: '❌ Error al enviar el panel.' });
        }
    }
};
