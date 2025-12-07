const { SlashCommandBuilder } = require('discord.js');
const pollSystem = require('../../utils/pollSystem');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('encuesta')
        .setDescription('📊 Crea una encuesta con botones.')
        .addStringOption(option =>
            option.setName('pregunta')
                .setDescription('La pregunta de la encuesta')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('opciones')
                .setDescription('Opciones separadas por coma (ej: Rojo, Azul)')
                .setRequired(true)),

    async execute(interaction) {
        await pollSystem.createPollCommand(interaction);
    }
};
