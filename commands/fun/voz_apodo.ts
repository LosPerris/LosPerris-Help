import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

export default {
    category: '🗣️ Voz',
    data: new SlashCommandBuilder()
        .setName('voz_apodo')
        .setDescription('🏷️ Configura un apodo personalizado para que el bot diga tu nombre en voz alta')
        .addStringOption(option => 
            option.setName('apodo')
                .setDescription('El nombre que quieres que el bot diga (ej: Marcus). Déjalo vacío para borrarlo.')
                .setRequired(false)
                .setMaxLength(32)
        ),

    async execute(interaction: any) {
        await interaction.deferReply({ ephemeral: true });
        const apodo = interaction.options.getString('apodo');
        
        if (apodo) {
            // Guardar el apodo en la base de datos
            await db.setUserData(interaction.user.id, interaction.guildId, 'tts_alias', apodo);

            const embed = new EmbedBuilder()
                .setTitle('🏷️ Apodo Guardado')
                .setDescription(`Tu apodo para el bot de voz ha sido guardado.\nAhora, cuando hables, el bot dirá:\n🗣️ **"${apodo} dice, ..."**`)
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        } else {
            // Si no se proporcionó apodo, lo borramos (poniendo un string vacío o null, 
            // aunque nuestro DB manager no tiene deleteUserData explícito, podemos guardar un string vacío).
            await db.setUserData(interaction.user.id, interaction.guildId, 'tts_alias', '');

            const embed = new EmbedBuilder()
                .setTitle('🗑️ Apodo Eliminado')
                .setDescription('Tu apodo personalizado ha sido eliminado.\nEl bot volverá a llamarte por tu nombre de Discord.')
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        }
    }
};
