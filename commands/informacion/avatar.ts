import { SlashCommandBuilder, EmbedBuilder  } from 'discord.js';
import config from '../../config/config';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('avatar')
        .setDescription('📷 Muestra el avatar de un usuario')
        .addUserOption(option =>
            option.setName('miembro')
                .setDescription('Usuario para ver su avatar (opcional)')
                .setRequired(false)),

    // Unified execution
    async execute(interactionOrMessage: any, ...args: any[]) {
        let miembro;
        let user;

        // Check if it's a Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            miembro = interaction.options.getUser('miembro') || interaction.user;
            user = interaction.user;

            const avatarUrl = miembro.displayAvatarURL({ size: 1024, dynamic: true });

            const embed = new EmbedBuilder()
                .setTitle(`Avatar de ${miembro.tag}`)
                .setImage(avatarUrl)
                .setColor(config.COLOR_GENERAL)
                .setFooter({
                    text: `Solicitado por ${user.tag}`,
                    iconURL: user.displayAvatarURL()
                });

            return interaction.reply({ embeds: [embed] });
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            miembro = message.mentions.users.first() || message.author;
            user = message.author;

            const avatarUrl = miembro.displayAvatarURL({ size: 1024, dynamic: true });

            const embed = new EmbedBuilder()
                .setTitle(`Avatar de ${miembro.tag}`)
                .setImage(avatarUrl)
                .setColor(config.COLOR_GENERAL)
                .setFooter({
                    text: `Solicitado por ${user.tag}`,
                    iconURL: user.displayAvatarURL()
                });

            return message.reply({ embeds: [embed] });
        }
    },

    category: '❓ Información'
};
