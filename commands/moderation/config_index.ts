// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import logsLogic from './setlogs';
import confessionsLogic from './setconfessions';


export default {
    category: '⚙️ Configuración',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('config')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('logs'), 'config', 'logs'), 'config', 'logs')
                
                .addChannelOption(option => slashSubOpt(option.setName('channel').setRequired(true), 'config', 'logs', 'channel'))
            
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('confessions'), 'config', 'confessions'), 'config', 'confessions')
                
                .addChannelOption(option => slashSubOpt(option.setName('channel').setRequired(true), 'config', 'confessions', 'channel'))
            
            ),
        'config'
    ),

    async autocomplete(interaction: any) {
        
    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
if (subcommand === 'logs') await logsLogic.execute(interaction, client);
if (subcommand === 'confessions') await confessionsLogic.execute(interaction, client);

    }
};
