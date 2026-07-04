import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import embedBuilderSystem from '../../utils/embeds/embedBuilderSystem';
import { slashDesc, slashSubName, slashSubDesc } from '../../utils/slashI18n';

export default {
    category: '🛠️ Utilidad',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('embed')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
            .addSubcommand(subcommand => 
                slashSubDesc(slashSubName(subcommand.setName('builder'), 'embed', 'builder'), 'embed', 'builder')
            ),
        'embed'
    ),

    async execute(interaction: any, client: any) {
        // Inicia el panel interactivo
        await embedBuilderSystem.startBuilder(interaction);
    }
};
