import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('avatar')
        .setDescription('🖼️ Muestra la foto de perfil en alta resolución')
        .addUserOption(option =>
            option.setName('miembro')
                .setDescription('Usuario para ver su avatar (opcional)')
                .setRequired(false)),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        let miembro;
        let user;

        // Verificar si es un Comando Slash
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

        // Comando de Prefijo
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
