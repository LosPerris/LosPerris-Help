import { SlashCommandBuilder  } from 'discord.js';
import confessionSystem from '../../utils/confessions/confessionSystem';
import { slashDesc, slashOpt, slashChoiceEntries } from '../../utils/slashI18n';

export default {
    category: '🎉 Diversión',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('confess')
            .addStringOption(option =>
                slashOpt(
                    option.setName('tipo').setRequired(true)
                        .addChoices(...slashChoiceEntries('confess', 'tipo', ['anonimo', 'publico'])),
                    'confess', 'tipo')
            ),
        'confess'
    ),

    async execute(interaction: any, client: any) {
        const tipo = interaction.options.getString('tipo');
        const isAnonymous = tipo === 'anonimo';
        await confessionSystem.showConfessionModal(interaction, isAnonymous);
    }
};
