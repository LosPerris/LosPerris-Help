import { SlashCommandBuilder, EmbedBuilder  } from 'discord.js';
import config from '../../config/config';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('saludo')
        .setDescription('👋 Saluda a alguien')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a saludar')
                .setRequired(false)),

    // Unified execution
    async execute(interactionOrMessage: any, ...args: any[]) {
        const saludos = [
            '¡Hola! 👋',
            '¡Qué tal! 😊',
            '¡Buenas! 🎉',
            '¡Hey! 👋',
            '¡Saludos! ✨',
            '¡Hola, qué gusto verte! 😄'
        ];
        const saludoAleatorio = saludos[Math.floor(Math.random() * saludos.length)];

        let usuario;
        let author;

        // Check if it's a Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getUser('usuario');
            author = interaction.user;

            if (usuario) {
                const embed = new EmbedBuilder()
                    .setDescription(`${author} dice: ${saludoAleatorio} ${usuario}`)
                    .setColor(config.COLOR_GENERAL);

                return interaction.reply({ embeds: [embed] });
            } else {
                const embed = new EmbedBuilder()
                    .setDescription(`${saludoAleatorio} ${author}`)
                    .setColor(config.COLOR_GENERAL);

                return interaction.reply({ embeds: [embed] });
            }
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            usuario = message.mentions.users.first();
            author = message.author;

            if (usuario) {
                return message.reply(`${saludoAleatorio} ${usuario}`);
            } else {
                return message.reply(`${saludoAleatorio} ${author}`);
            }
        }
    },

    // Prefix command metadata
    name: 'saludo',
    category: '🎉 Diversión'
};
