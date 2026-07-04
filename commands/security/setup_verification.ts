import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits  } from 'discord.js';
import verificationSystem from '../../utils/verification/verificationSystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt, slashChoiceEntries } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('verification')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addSubcommand(subcommand => 
                slashSubDesc(slashSubName(subcommand.setName('setup'), 'verification', 'setup'), 'verification', 'setup')
                .addChannelOption(option =>
                    slashSubOpt(
                        option.setName('canal').setRequired(true),
                        'verification', 'setup', 'canal'))
                .addRoleOption(option =>
                    slashSubOpt(
                        option.setName('rol').setRequired(true),
                        'verification', 'setup', 'rol'))
                .addStringOption(option =>
                    slashSubOpt(
                        option.setName('proveedor').setRequired(true)
                            .addChoices(...slashChoiceEntries('verification', 'proveedor', ['cloudflare', 'google'])),
                        'verification', 'setup', 'proveedor'))
                .addRoleOption(option =>
                    slashSubOpt(
                        option.setName('rol_remover').setRequired(false),
                        'verification', 'setup', 'rol_remover'))
            ),
        'verification'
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
