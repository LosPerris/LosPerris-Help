// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import panelLogic from './ticket_panel';
import listLogic from './ticket_list';
import infoLogic from './ticket_info';


export default {
    category: '🎫 Tickets',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('ticket')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
            
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('panel'), 'ticket', 'panel'), 'ticket', 'panel')
                
                .addChannelOption(option => slashSubOpt(option.setName('channel').setRequired(false), 'ticket', 'panel', 'channel'))
            
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('list'), 'ticket', 'list'), 'ticket', 'list')
                
                .addStringOption(option => slashSubOpt(option.setName('status').setRequired(false).addChoices({name:'Open', value:'open'}, {name:'Closed', value:'closed'}), 'ticket', 'list', 'status'))
            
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
if (subcommand === 'panel') await panelLogic.execute(interaction, client);
if (subcommand === 'list') await listLogic.execute(interaction, client);
if (subcommand === 'info') await infoLogic.execute(interaction, client);

    }
};
