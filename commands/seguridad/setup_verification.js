const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const verificationSystem = require('../../utils/verification/verificationSystem');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup_verification')
        .setDescription('🛡️ Configurar sistema de verificación con captcha')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option =>
            option.setName('canal')
                .setDescription('Canal donde se enviará el panel')
                .setRequired(true))
        .addRoleOption(option =>
            option.setName('rol')
                .setDescription('Rol que se dará al verificar')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const channel = interaction.options.getChannel('canal');
        const role = interaction.options.getRole('rol');

        // Permissions check on the bot side
        if (!channel.isTextBased()) {
            return interaction.editReply({ content: '❌ El canal debe ser de texto.' });
        }

        try {
            await verificationSystem.setupVerification(interaction, channel, role);
        } catch (error) {
            console.error(error);
            await interaction.editReply({ content: '❌ Hubo un error al enviar el panel. Verifica mis permisos en ese canal.' });
        }
    }
};
