import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import ticketUI from '../../utils/tickets/ticketUI';
import { getTicketDetails, isGuildTicketStaff } from '../../utils/tickets/ticketInfo';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '🎫 Tickets',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('ticket_info')
            .addStringOption(option =>
                slashOpt(
                    option.setName('ticket_id').setRequired(true).setMinLength(17).setMaxLength(20),
                    'ticket_info', 'ticket_id')),
        'ticket_info'
    ),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const member = interaction.member;
        if (!member || !await isGuildTicketStaff(member, interaction.guild.id)) {
            const errorEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.ticket_info.errPerm'))
                .setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        const ticketId = interaction.options.getString('ticket_id', true).replace(/\D/g, '');
        if (ticketId.length < 17) {
            const errorEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.ticket_info.errInvalidId'))
                .setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        const info = await getTicketDetails(interaction.guild, ticketId);
        if (!info) {
            const errorEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.ticket_info.errNotFound', { id: ticketId }))
                .setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        const embed = await ticketUI.getTicketInfoEmbed(interaction.guild, info);
        await interaction.editReply({ embeds: [embed], content: null });
    }
};
