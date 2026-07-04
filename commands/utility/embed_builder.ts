import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import embedBuilderSystem from '../../utils/embeds/embedBuilderSystem';
import { slashDesc } from '../../utils/slashI18n';

export default {
    category: '🛠️ Utilidad',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('embedbuilder')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
        'embedbuilder'
    ),

    async execute(interaction: any, client: any) {
        // Inicia el panel interactivo
        await embedBuilderSystem.startBuilder(interaction);
    }
};
