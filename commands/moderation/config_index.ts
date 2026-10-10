import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc } from '../../utils/slashI18n';
import { replyUseDashboard } from '../../utils/dashboardLink';

/**
 * Settings live in the web dashboard. This command only points admins there.
 * Action commands (verification setup, ticket panel, embed builder, etc.) stay separate.
 */
export default {
    category: '⚙️ Configuración',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('config')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        'config'
    ),

    async execute(interaction: any) {
        return replyUseDashboard(interaction);
    },
};
