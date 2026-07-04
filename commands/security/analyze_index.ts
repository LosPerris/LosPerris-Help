// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import usersLogic from '../moderation/analyze_users';
import urlLogic from './analyze_url';
import fileLogic from './analyze_file';

export default {
    category: '🛡️ Moderación',
    _data: slashDesc(
        new SlashCommandBuilder()
            .setName('analyze')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('users'), 'analyze', 'users'), 'analyze', 'users')
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('url'), 'analyze', 'url'), 'analyze', 'url')
                .addStringOption(option => slashSubOpt(option.setName('url').setRequired(true), 'analyze', 'url', 'url'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('file'), 'analyze', 'file'), 'analyze', 'file')
                .addAttachmentOption(option => slashSubOpt(option.setName('archivo').setRequired(true), 'analyze', 'file', 'archivo'))
            ),
        'analyze'
    ),

    async autocomplete(interaction: any) {
        
    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
if (subcommand === 'users') (await usersLogic.execute as any)(interaction, client);
if (subcommand === 'url') (await urlLogic.execute as any)(interaction, client);
if (subcommand === 'file') (await fileLogic.execute as any)(interaction, client);

    }
};
