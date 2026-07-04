// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import serverLogic from './serverinfo';
import userLogic from './userinfo';
import roleLogic from './roleinfo';


export default {
    category: 'ℹ️ Información',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('info')
            
            
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('server'), 'info', 'server'), 'info', 'server')
                
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('user'), 'info', 'user'), 'info', 'user')
                
                .addUserOption(option => slashSubOpt(option.setName('usuario').setRequired(false), 'info', 'user', 'usuario'))
            
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('role'), 'info', 'role'), 'info', 'role')
                
                .addRoleOption(option => slashSubOpt(option.setName('rol').setRequired(true), 'info', 'role', 'rol'))
            
            ),
        'info'
    ),

    async autocomplete(interaction: any) {
        
    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
if (subcommand === 'server') await serverLogic.execute(interaction, client);
if (subcommand === 'user') await userLogic.execute(interaction, client);
if (subcommand === 'role') await roleLogic.execute(interaction, client);

    }
};
