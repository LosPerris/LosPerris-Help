// @ts-nocheck
import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import panelLogic from './ticket_panel';
import listLogic from './ticket_list';
import infoLogic from './ticket_info';
import {
    executeAdd,
    executeClaim,
    executeClose,
    executeForceClose,
    executeRemove,
    needsManageChannels,
} from './ticket_channel';
import UI from '../../utils/tickets/ticketUI';
import { t } from '../../utils/i18n';
import db from '../../config/database';

export default {
    category: '🎫 Tickets',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('ticket')
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('panel'), 'ticket', 'panel'), 'ticket', 'panel')
                .addRoleOption(option => slashSubOpt(option.setName('rol_staff1').setRequired(true), 'ticket', 'panel', 'rol_staff1'))
                .addRoleOption(option => slashSubOpt(option.setName('rol_staff2').setRequired(false), 'ticket', 'panel', 'rol_staff2'))
                .addChannelOption(option => slashSubOpt(option.setName('canal_logs').setRequired(false), 'ticket', 'panel', 'canal_logs'))
                .addStringOption(option => slashSubOpt(option.setName('color_embed').setRequired(false), 'ticket', 'panel', 'color_embed'))
                .addBooleanOption(option => slashSubOpt(option.setName('pedir_valoracion').setRequired(false), 'ticket', 'panel', 'pedir_valoracion'))
                .addBooleanOption(option => slashSubOpt(option.setName('transcript').setRequired(false), 'ticket', 'panel', 'transcript'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('list'), 'ticket', 'list'), 'ticket', 'list')
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('info'), 'ticket', 'info'), 'ticket', 'info')
                .addStringOption(option =>
                    slashSubOpt(option.setName('ticket_id').setRequired(true).setAutocomplete(true), 'ticket', 'info', 'ticket_id')
                )
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('close'), 'ticket', 'close'), 'ticket', 'close')
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('claim'), 'ticket', 'claim'), 'ticket', 'claim')
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('add'), 'ticket', 'add'), 'ticket', 'add')
                .addUserOption(option => slashSubOpt(option.setName('usuario').setRequired(true), 'ticket', 'add', 'usuario'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('remove'), 'ticket', 'remove'), 'ticket', 'remove')
                .addUserOption(option => slashSubOpt(option.setName('usuario').setRequired(true), 'ticket', 'remove', 'usuario'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('forceclose'), 'ticket', 'forceclose'), 'ticket', 'forceclose')
            ),
        'ticket'
    ),

    async autocomplete(interaction: any) {
        const focused = interaction.options.getFocused(true);
        if (focused.name !== 'ticket_id' || !interaction.guildId) {
            return interaction.respond([]);
        }

        const q = String(focused.value || '').toLowerCase();
        const rows = await db.getOpenTicketsByGuild(interaction.guildId, 25);
        const choices = [];

        for (const row of rows) {
            const channel = interaction.guild?.channels?.cache?.get(row.channel_id);
            const name = channel?.name ? `#${channel.name}` : row.channel_id;
            const label = `${name} · ${row.channel_id}`.slice(0, 100);
            if (!q || label.toLowerCase().includes(q) || row.channel_id.includes(q)) {
                choices.push({ name: label, value: row.channel_id });
            }
            if (choices.length >= 25) break;
        }

        return interaction.respond(choices);
    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
        if ((subcommand === 'panel' || subcommand === 'list') && !needsManageChannels(interaction)) {
            return interaction.reply({
                embeds: [UI.createErrorEmbed(await t(interaction.guild.id, 'tickets.errNeedManage'))],
                flags: MessageFlags.Ephemeral,
            });
        }
        if (subcommand === 'panel') return (await panelLogic.execute as any)(interaction, client);
        if (subcommand === 'list') return (await listLogic.execute as any)(interaction, client);
        if (subcommand === 'info') return (await infoLogic.execute as any)(interaction, client);
        if (subcommand === 'close') return executeClose(interaction);
        if (subcommand === 'claim') return executeClaim(interaction);
        if (subcommand === 'add') return executeAdd(interaction);
        if (subcommand === 'remove') return executeRemove(interaction);
        if (subcommand === 'forceclose') return executeForceClose(interaction);
    }
};
