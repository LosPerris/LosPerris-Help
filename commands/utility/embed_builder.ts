import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import embedBuilderSystem from '../../utils/embeds/embedBuilderSystem';

export default {
    category: '🛠️ Utilidad',
    data: new SlashCommandBuilder()
        .setName('embed_builder')
        .setDescription('🛠️ Abre el panel interactivo para construir un Embed sofisticado')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    async execute(interaction: any, client: any) {
        // Inicia el panel interactivo
        await embedBuilderSystem.startBuilder(interaction);
    }
};
