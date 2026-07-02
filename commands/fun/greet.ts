import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { t, tArray } from '../../utils/i18n';
import { Colors } from '../../utils/colors';

export default {
    data: new SlashCommandBuilder()
        .setName('saludo')
        .setDescription('👋 Saluda amigablemente a alguien en el chat')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a saludar')
                .setRequired(false)),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || 'es';

        // Obtenemos los saludos como un array
        const greetings = await tArray(guildId, 'commands.greet.greetings');
        const greeting = greetings[Math.floor(Math.random() * greetings.length)];

        let usuario;
        let author;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getUser('usuario');
            author = interactionOrMessage.user;
        } else {
            usuario = interactionOrMessage.mentions.users.first();
            author = interactionOrMessage.author;
        }

        const desc = usuario
            ? await t(guildId, 'commands.greet.msgWithUser', { author: author.toString(), greeting, user: usuario.toString() })
            : await t(guildId, 'commands.greet.msgSelf', { greeting, author: author.toString() });

        const embed = new EmbedBuilder()
            .setDescription(desc)
            .setColor(Colors.GENERAL);

        return interactionOrMessage.reply({ embeds: [embed] });
    },

    name: 'saludo',
    category: '🎉 Diversión'
};
