import { SlashCommandBuilder  } from 'discord.js';
import pollSystem from '../../utils/polls/pollSystem';

export default {
    data: new SlashCommandBuilder()
        .setName('encuesta')
        .setDescription('📊 Crea una encuesta interactiva con botones')
        .addStringOption(option =>
            option.setName('pregunta')
                .setDescription('La pregunta de la encuesta')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('opciones')
                .setDescription('Opciones separadas por coma (ej: Rojo, Azul)')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('duracion')
                .setDescription('Duración en minutos (Opcional, min: 1, max: 1440)')
                .setMinValue(1)
                .setMaxValue(1440)
                .setRequired(false)),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) return;
        await pollSystem.createPollCommand(interaction);
    },

    name: 'encuesta',
    description: '📊 Crea una encuesta con botones',
    category: '🛠️ Utilidad'
};
