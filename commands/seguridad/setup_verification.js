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
                .setRequired(true))
        .addStringOption(option =>
            option.setName('proveedor')
                .setDescription('Proveedor de CAPTCHA a utilizar')
                .setRequired(true)
                .addChoices(
                    { name: 'Cloudflare Turnstile (Recomendado)', value: 'cloudflare' },
                    { name: 'Google reCAPTCHA v2', value: 'google' }
                )),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const channel = interaction.options.getChannel('canal');
        const role = interaction.options.getRole('rol');
        const provider = interaction.options.getString('proveedor');

        if (!channel.isTextBased()) {
            return interaction.editReply({ content: '❌ El canal debe ser de texto.' });
        }

        try {
            await verificationSystem.setupVerification(interaction, channel, role, provider);
        } catch (error) {
            console.error(error);
            await interaction.editReply({ content: '❌ Error al enviar el panel.' });
        }
    },
    category: '🔐 Seguridad'
};
