import { SlashCommandBuilder  } from 'discord.js';
import confessionSystem from '../../utils/confessions/confessionSystem';

export default {
    category: '🎭 Diversión',
    data: new SlashCommandBuilder()
        .setName('confesar')
        .setDescription('🤫 Envía una confesión de forma anónima o pública.')
        .addStringOption(option => 
            option.setName('tipo')
                .setDescription('¿Cómo quieres enviar tu confesión?')
                .setRequired(true)
                .addChoices(
                    { name: '🕵️ Anónima (No se mostrará tu nombre)', value: 'anonimo' },
                    { name: '🗣️ Pública (Se mostrará tu nombre)', value: 'publico' }
                )
        ),

    async execute(interaction: any, client: any) {
        const tipo = interaction.options.getString('tipo');
        const isAnonymous = tipo === 'anonimo';
        await confessionSystem.showConfessionModal(interaction, isAnonymous);
    }
};
