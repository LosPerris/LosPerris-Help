// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import banAdd from './ban';
import banRemove from './unban';
import banList from './banlist';

export default {
    category: '🛡️ Moderación',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('ban')
            .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
            .addSubcommand(subcommand =>
                slashSubDesc(
                    slashSubName(subcommand.setName('add'), 'ban', 'add'),
                    'ban', 'add'
                )
                .addUserOption(option =>
                    slashSubOpt(
                        option.setName('usuario').setRequired(true),
                        'ban', 'add', 'usuario'
                    )
                )
                .addStringOption(option =>
                    slashSubOpt(
                        option.setName('razon').setRequired(false),
                        'ban', 'add', 'razon'
                    )
                )
            )
            .addSubcommand(subcommand =>
                slashSubDesc(
                    slashSubName(subcommand.setName('remove'), 'ban', 'remove'),
                    'ban', 'remove'
                )
                .addStringOption(option =>
                    slashSubOpt(
                        option.setName('userid').setAutocomplete(true).setRequired(true),
                        'ban', 'remove', 'userid'
                    )
                )
                .addStringOption(option =>
                    slashSubOpt(
                        option.setName('razon').setRequired(false),
                        'ban', 'remove', 'razon'
                    )
                )
            )
            .addSubcommand(subcommand =>
                slashSubDesc(
                    slashSubName(subcommand.setName('list'), 'ban', 'list'),
                    'ban', 'list'
                )
            ),
        'ban'
    ),

    async autocomplete(interaction: any) {
        if (interaction.options.getSubcommand() === 'remove') {
            await banRemove.autocomplete(interaction);
        }
    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
        if (subcommand === 'add') {
            await banAdd.execute(interaction, client);
        } else if (subcommand === 'remove') {
            await banRemove.execute(interaction, client);
        } else if (subcommand === 'list') {
            await banList.execute(interaction, client);
        }
    }
};
