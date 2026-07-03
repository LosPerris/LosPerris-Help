import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import embedBuilderSystem from '../../utils/embeds/embedBuilderSystem';
import { slashDesc } from '../../utils/slashI18n';

export default {
    category: '🛠️ Utilidad',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('embed_builder')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
        'embed_builder'
    ),

    async execute(interaction: any, client: any) {
        // Inicia el panel interactivo
        await embedBuilderSystem.startBuilder(interaction);
    }
};
