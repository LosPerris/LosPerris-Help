const { SlashCommandBuilder } = require('discord.js');
const confessionSystem = require('../../utils/confessionSystem');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('confesar')
        .setDescription('🤫 Envía una confesión de forma anónima o pública.')
        .addBooleanOption(option => 
            option.setName('anonimo')
                .setDescription('¿Deseas que tu confesión sea anónima?')
                .setRequired(true)
        ),

    async execute(interaction) {
        const isAnonymous = interaction.options.getBoolean('anonimo');
        await confessionSystem.showConfessionModal(interaction, isAnonymous);
    }
};
