import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits  } from 'discord.js';
import verificationSystem from '../../utils/verification/verificationSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt, slashChoiceEntries } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('verificationsetup')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addChannelOption(option =>
                slashOpt(
                    option.setName('canal').setRequired(true),
                    'verificationsetup', 'canal'))
            .addRoleOption(option =>
                slashOpt(
                    option.setName('rol').setRequired(true),
                    'verificationsetup', 'rol'))
            .addStringOption(option =>
                slashOpt(
                    option.setName('proveedor').setRequired(true)
                        .addChoices(...slashChoiceEntries('verificationsetup', 'proveedor', ['cloudflare', 'google'])),
                    'verificationsetup', 'proveedor'))
            .addRoleOption(option =>
                slashOpt(
                    option.setName('rol_remover').setRequired(false),
                    'verificationsetup', 'rol_remover')),
        'verificationsetup'
    ),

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
