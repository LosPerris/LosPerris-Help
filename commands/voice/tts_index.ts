// @ts-nocheck
import { SlashCommandBuilder } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import joinLogic from './join';
import leaveLogic from './leave';
import voiceLogic from './voice';


export default {
    category: '🗣️ TTS',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('tts')
            
        .addSubcommand(subcommand =>
            slashSubDesc(slashSubName(subcommand.setName('join'), 'tts', 'join'), 'tts', 'join')
            
        )
        .addSubcommand(subcommand =>
            slashSubDesc(slashSubName(subcommand.setName('leave'), 'tts', 'leave'), 'tts', 'leave')
            
        )
        .addSubcommand(subcommand =>
            slashSubDesc(slashSubName(subcommand.setName('voice'), 'tts', 'voice'), 'tts', 'voice')
            
            .addStringOption(option => slashSubOpt(option.setName('voice').setRequired(true).addChoices(
                { name: '👩 Dalia (México)', value: 'es-MX-DaliaNeural' },
                { name: '👨 Jorge (México)', value: 'es-MX-JorgeNeural' },
                { name: '👩 Elvira (España)', value: 'es-ES-ElviraNeural' },
                { name: '👨 Alvaro (España)', value: 'es-ES-AlvaroNeural' },
                { name: '👩 Paloma (USA Hispano)', value: 'es-US-PalomaNeural' },
                { name: '👨 Alonso (USA Hispano)', value: 'es-US-AlonsoNeural' }
            ), 'tts', 'voice', 'voice'))
        
        )
        .addSubcommand(subcommand =>
            slashSubDesc(slashSubName(subcommand.setName('nickname'), 'tts', 'nickname'), 'tts', 'nickname')
            
            .addStringOption(option => slashSubOpt(option.setName('nickname').setRequired(false).setMaxLength(32), 'tts', 'nickname', 'nickname'))
        
        ),
        'tts'
    ),

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
if (subcommand === 'join') await joinLogic.execute(interaction, client);
else if (subcommand === 'leave') await leaveLogic.execute(interaction, client);
else if (subcommand === 'voice') await voiceLogic.execute(interaction, client);
else if (subcommand === 'nickname') await voiceLogic.execute(interaction, client);

    }
};
