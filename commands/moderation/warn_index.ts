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
                .addStringOption(option => slashSubOpt(option.setName('motivo').setRequired(false), 'warn', 'add', 'motivo'))
                .addAttachmentOption(option => slashSubOpt(option.setName('imagen').setRequired(false), 'warn', 'add', 'imagen'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('remove'), 'warn', 'remove'), 'warn', 'remove')
                .addUserOption(option => slashSubOpt(option.setName('usuario').setRequired(true), 'warn', 'remove', 'usuario'))
                .addIntegerOption(option => slashSubOpt(option.setName('cantidad').setRequired(false), 'warn', 'remove', 'cantidad'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('check'), 'warn', 'check'), 'warn', 'check')
                .addUserOption(option => slashSubOpt(option.setName('usuario').setRequired(true), 'warn', 'check', 'usuario'))
            ),
        'warn'
    ),

    async autocomplete(interaction: any) {
        
    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
if (subcommand === 'add') (await addLogic.execute as any)(interaction, client);
if (subcommand === 'remove') (await removeLogic.execute as any)(interaction, client);
if (subcommand === 'check') (await checkLogic.execute as any)(interaction, client);

    }
};
