import { SlashCommandBuilder, EmbedBuilder  } from 'discord.js';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('saludo')
        .setDescription('👋 Saluda amigablemente a alguien en el chat')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a saludar')
                .setRequired(false)),

    // Ejecución unificada (Slash y Prefijo)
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

        // Verificar si es un Comando Slash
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

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            usuario = message.mentions.users.first();
            author = message.author;

            if (usuario) {
                const embed = new EmbedBuilder()
                    .setDescription(`${author} dice: ${saludoAleatorio} ${usuario}`)
                    .setColor(config.COLOR_GENERAL);
                return message.reply({ embeds: [embed] });
            } else {
                const embed = new EmbedBuilder()
                    .setDescription(`${saludoAleatorio} ${author}`)
                    .setColor(config.COLOR_GENERAL);
                return message.reply({ embeds: [embed] });
            }
        }
    },

    // Metadatos del comando de prefijo
    name: 'saludo',
    category: '🎉 Diversión'
};
