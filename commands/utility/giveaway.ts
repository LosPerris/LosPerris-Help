import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import giveawaySystem from '../../utils/giveaways/giveawaySystem';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

function parseTime(input: any) {
    const regex = /^(\d+)(s|m|h|d)$/;
    const match = input.match(regex);
    if (!match) return null;

    const value = parseInt(match[1]);
    const unit = match[2];

    if (unit === 's') return value * 1000;
    if (unit === 'm') return value * 60 * 1000;
    if (unit === 'h') return value * 60 * 60 * 1000;
    if (unit === 'd') return value * 24 * 60 * 60 * 1000;
    return null;
}

export default {
    category: '🎁 Sorteos',
    data: new SlashCommandBuilder()
        .setName('giveaway')
        .setDescription('🎁 Sistema avanzado para crear y gestionar sorteos')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(sub =>
            sub.setName('start')
                .setDescription('🎉 Iniciar un nuevo sorteo')
                .addStringOption(opt => opt.setName('tiempo').setDescription('Duración (ej: 10m, 1h, 2d)').setRequired(true))
                .addIntegerOption(opt => opt.setName('ganadores').setDescription('Cantidad de ganadores').setRequired(true))
                .addStringOption(opt => opt.setName('premio').setDescription('Premio a sortear').setRequired(true))
                .addRoleOption(opt => opt.setName('rol_requerido').setDescription('Rol obligatorio para participar').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('end')
                .setDescription('🎉 Forzar el fin de un sorteo')
                .addStringOption(opt => opt.setName('id').setDescription('ID del mensaje del sorteo').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('reroll')
                .setDescription('🎉 Volver a elegir ganador')
                .addStringOption(opt => opt.setName('id').setDescription('ID del mensaje del sorteo').setRequired(true))
        ),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'start') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const timeStr = interaction.options.getString('tiempo');
            const winners = interaction.options.getInteger('ganadores');
            const prize = interaction.options.getString('premio');
            const requiredRole = interaction.options.getRole('rol_requerido');

            const duration = parseTime(timeStr);
            if (!duration) {
                const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.giveaway_cmd.errInvalidTime')).setColor(Colors.ERROR);
                return interaction.editReply({ embeds: [errorEmbed], content: null });
            }

            await giveawaySystem.startGiveaway(interaction, duration, winners, prize, requiredRole?.id);
        }
        else if (subcommand === 'end') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const msgId = interaction.options.getString('id');
            await giveawaySystem.endGiveaway(interaction.client, msgId);
            const successEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.giveaway_cmd.successEnd')).setColor(Colors.SUCCESS);
            await interaction.editReply({ embeds: [successEmbed], content: null });
        }
        else if (subcommand === 'reroll') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const msgId = interaction.options.getString('id');
            await giveawaySystem.endGiveaway(interaction.client, msgId, true);
            const successEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.giveaway.rerolled')).setColor(Colors.SUCCESS);
            await interaction.editReply({ embeds: [successEmbed], content: null });
        }
    }
};
