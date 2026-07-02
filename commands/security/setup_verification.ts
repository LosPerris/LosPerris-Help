import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits  } from 'discord.js';
import verificationSystem from '../../utils/verification/verificationSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    data: new SlashCommandBuilder()
        .setName('verificacion_setup')
        .setDescription('✅ Configura el sistema de verificación anti-bots')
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
                ))
        .addRoleOption(option =>
            option.setName('rol_remover')
                .setDescription('Rol opcional a remover (ej. "No Verificado")')
                .setRequired(false)),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        await interaction.deferReply({ ephemeral: true });

        const channel = interaction.options.getChannel('canal');
        const role = interaction.options.getRole('rol');
        const provider = interaction.options.getString('proveedor');
        const roleToRemove = interaction.options.getRole('rol_remover');

        if (!channel.isTextBased()) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.setup_verification.errTextChannel')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        try {
            await verificationSystem.setupVerification(interaction, channel, role, provider, roleToRemove?.id);
        } catch (error: any) {
            console.error(error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.setup_verification.errSendPanel')).setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },
    category: '🔐 Seguridad'
};
