import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import config from '../../config/config';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    // Datos del comando Slash
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('avatar')
            .addUserOption(option =>
                slashOpt(
                    option.setName('miembro').setRequired(false),
                    'avatar', 'miembro')),
        'avatar'
    ),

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
                    text: await t(guildId, 'common.requestedBy', { user: user.tag }),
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
                    text: await t(guildId, 'common.requestedBy', { user: user.tag }),
                    iconURL: user.displayAvatarURL()
                });

            return message.reply({ embeds: [embed] });
        }
    },

    category: '❓ Información'
};
