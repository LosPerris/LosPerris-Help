import { SlashCommandBuilder  } from 'discord.js';
import confessionSystem from '../../utils/confessions/confessionSystem';
import { slashDesc, slashOpt, slashChoiceEntries } from '../../utils/slashI18n';

export default {
    category: '🎉 Diversión',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('confesar')
            .addStringOption(option =>
                slashOpt(
                    option.setName('tipo').setRequired(true)
                        .addChoices(...slashChoiceEntries('confesar', 'tipo', ['anonimo', 'publico'])),
                    'confesar', 'tipo')
            ),
        'confesar'
    ),

    async execute(interaction: any, client: any) {
        const tipo = interaction.options.getString('tipo');
        const isAnonymous = tipo === 'anonimo';
        await confessionSystem.showConfessionModal(interaction, isAnonymous);
    }
};
