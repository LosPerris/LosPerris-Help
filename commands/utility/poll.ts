import { SlashCommandBuilder  } from 'discord.js';
import pollSystem from '../../utils/polls/pollSystem';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('encuesta')
            .addStringOption(option =>
                slashOpt(
                    option.setName('pregunta').setRequired(true),
                    'encuesta', 'pregunta'))
            .addStringOption(option =>
                slashOpt(
                    option.setName('opciones').setRequired(true),
                    'encuesta', 'opciones'))
            .addIntegerOption(option =>
                slashOpt(
                    option.setName('duracion').setMinValue(1).setMaxValue(1440).setRequired(false),
                    'encuesta', 'duracion')),
        'encuesta'
    ),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) return;
        await pollSystem.createPollCommand(interaction);
    },

    name: 'encuesta',
    description: '📊 Crea una encuesta con botones',
    category: '🛠️ Utilidad'
};
