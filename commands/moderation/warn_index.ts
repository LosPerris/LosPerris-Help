// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import addLogic from './warn';
import removeLogic from './unwarn';
import checkLogic from './checkwarns';


export default {
    category: '🛡️ Moderación',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('warn')
            .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
            
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('add'), 'warn', 'add'), 'warn', 'add')
                
                .addUserOption(option => slashSubOpt(option.setName('usuario').setRequired(true), 'warn', 'add', 'usuario'))
                .addStringOption(option => slashSubOpt(option.setName('razon').setRequired(false), 'warn', 'add', 'razon'))
            
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('remove'), 'warn', 'remove'), 'warn', 'remove')
                
                .addStringOption(option => slashSubOpt(option.setName('userid').setRequired(true).setAutocomplete(true), 'warn', 'remove', 'userid'))
                .addStringOption(option => slashSubOpt(option.setName('razon').setRequired(false), 'warn', 'remove', 'razon'))
            
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('check'), 'warn', 'check'), 'warn', 'check')
                
                .addUserOption(option => slashSubOpt(option.setName('usuario').setRequired(true), 'warn', 'check', 'usuario'))
            
            ),
        'warn'
    ),

    async autocomplete(interaction: any) {
        if (interaction.options.getSubcommand() === 'remove') await removeLogic.autocomplete(interaction);

    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
if (subcommand === 'add') await addLogic.execute(interaction, client);
if (subcommand === 'remove') await removeLogic.execute(interaction, client);
if (subcommand === 'check') await checkLogic.execute(interaction, client);

    }
};
