import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc } from '../../utils/slashI18n';
import { replyUseDashboard } from '../../utils/dashboardLink';

/** Language is configured in the dashboard (General). */
export default {
    category: '⚙️ Configuración',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('language')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        'language'
    ),

    async execute(interaction: any) {
        return replyUseDashboard(interaction, 'general');
    },
};
