import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import config from '../../config/config';
import { t } from '../../utils/i18n';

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
        const guildId = interactionOrMessage.guildId || 'es';

        // Verificar si es un Comando Slash
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            miembro = interaction.options.getUser('miembro') || interaction.user;
            user = interaction.user;

            const avatarUrl = miembro.displayAvatarURL({ size: 1024, dynamic: true });

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.avatar.title', { user: miembro.tag }))
                .setImage(avatarUrl)
                .setColor(config.COLOR_GENERAL)
                .setFooter({
                    text: await t(guildId, 'commands.avatar.footer', { user: user.tag }),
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
                .setTitle(await t(guildId, 'commands.avatar.title', { user: miembro.tag }))
                .setImage(avatarUrl)
                .setColor(config.COLOR_GENERAL)
                .setFooter({
                    text: await t(guildId, 'commands.avatar.footer', { user: user.tag }),
                    iconURL: user.displayAvatarURL()
                });

            return message.reply({ embeds: [embed] });
        }
    },

    category: '❓ Información'
};
