// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import panelLogic from './ticket_panel';
import listLogic from './ticket_list';
import infoLogic from './ticket_info';

export default {
    category: '🎫 Tickets',
    _data: slashDesc(
        new SlashCommandBuilder()
            .setName('ticket')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
            
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('panel'), 'ticket', 'panel'), 'ticket', 'panel')
                .addRoleOption(option => slashSubOpt(option.setName('rol_staff1').setRequired(true), 'ticket', 'panel', 'rol_staff1'))
                .addRoleOption(option => slashSubOpt(option.setName('rol_staff2').setRequired(false), 'ticket', 'panel', 'rol_staff2'))
                .addChannelOption(option => slashSubOpt(option.setName('canal_logs').setRequired(false), 'ticket', 'panel', 'canal_logs'))
                .addStringOption(option => slashSubOpt(option.setName('color_embed').setRequired(false), 'ticket', 'panel', 'color_embed'))
                .addBooleanOption(option => slashSubOpt(option.setName('pedir_valoracion').setRequired(false), 'ticket', 'panel', 'pedir_valoracion'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('list'), 'ticket', 'list'), 'ticket', 'list')
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('info'), 'ticket', 'info'), 'ticket', 'info')
                .addStringOption(option => slashSubOpt(option.setName('ticket_id').setRequired(true), 'ticket', 'info', 'ticket_id'))
            ),
        'ticket'
    ),

    async autocomplete(interaction: any) {
        
    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
if (subcommand === 'panel') (await panelLogic.execute as any)(interaction, client);
if (subcommand === 'list') (await listLogic.execute as any)(interaction, client);
if (subcommand === 'info') (await infoLogic.execute as any)(interaction, client);

    }
};
