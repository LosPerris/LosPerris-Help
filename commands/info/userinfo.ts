import { SlashCommandBuilder, EmbedBuilder  } from 'discord.js';
import config from '../../config/config';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    // Datos del comando Slash
    _data: null,

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        let usuario: any;
        let user: any;
        let guild: any;
        const guildId = interactionOrMessage.guildId || 'es';

        // Verificar si es un Comando Slash
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario') || interaction.member;
            user = interaction.user;
            guild = interaction.guild;

            // Lógica de respuesta a interacciones
            const roles = usuario.roles.cache
                .filter((role: any) => role.id !== guild.id)
                .sort((a: any, b: any) => b.position - a.position)
                .map((role: any) => role.toString())
                .slice(0, 10);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.userinfo.title', { user: usuario.user.tag }))
                .setThumbnail(usuario.displayAvatarURL({ size: 256 }))
                .setColor(usuario.displayHexColor || config.COLOR_GENERAL)
                .addFields(
                    { name: await t(guildId, 'commands.userinfo.id'), value: `\`${usuario.id}\``, inline: true },
                    { name: await t(guildId, 'commands.userinfo.nickname'), value: usuario.nickname ? `\`${usuario.nickname}\`` : await t(guildId, 'commands.userinfo.noNickname'), inline: true },
                    { name: await t(guildId, 'commands.userinfo.bot'), value: usuario.user.bot ? await t(guildId, 'commands.userinfo.yes') : await t(guildId, 'commands.userinfo.no'), inline: true },
                    { name: await t(guildId, 'commands.userinfo.created'), value: `<t:${Math.floor(usuario.user.createdTimestamp / 1000)}:f>\n(<t:${Math.floor(usuario.user.createdTimestamp / 1000)}:R>)`, inline: true },
                    { name: await t(guildId, 'commands.userinfo.joined'), value: `<t:${Math.floor(usuario.joinedTimestamp / 1000)}:f>\n(<t:${Math.floor(usuario.joinedTimestamp / 1000)}:R>)`, inline: true },
                    { name: await t(guildId, 'commands.userinfo.roleColor'), value: `\`${usuario.displayHexColor || '#000000'}\``, inline: true },
                    { name: await t(guildId, 'commands.userinfo.roles', { count: usuario.roles.cache.size - 1 }), value: roles.length > 0 ? roles.join(', ') : await t(guildId, 'commands.userinfo.noRoles'), inline: false }
                )
                .setFooter({ text: await t(guildId, 'common.requestedBy', { user: user.tag }), iconURL: user.displayAvatarURL() })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            usuario = message.mentions.members.first() || message.member;
            user = message.author;
            guild = message.guild;

            // Lógica de respuesta a mensajes
            const roles = usuario.roles.cache
                .filter((role: any) => role.id !== guild.id)
                .sort((a: any, b: any) => b.position - a.position)
                .map((role: any) => role.toString())
                .slice(0, 10);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.userinfo.title', { user: usuario.user.tag }))
                .setThumbnail(usuario.displayAvatarURL({ size: 256 }))
                .setColor(usuario.displayHexColor || config.COLOR_GENERAL)
                .addFields(
                    { name: await t(guildId, 'commands.userinfo.id'), value: `\`${usuario.id}\``, inline: true },
                    { name: await t(guildId, 'commands.userinfo.nickname'), value: usuario.nickname ? `\`${usuario.nickname}\`` : await t(guildId, 'commands.userinfo.noNickname'), inline: true },
                    { name: await t(guildId, 'commands.userinfo.bot'), value: usuario.user.bot ? await t(guildId, 'commands.userinfo.yes') : await t(guildId, 'commands.userinfo.no'), inline: true },
                    { name: await t(guildId, 'commands.userinfo.created'), value: `<t:${Math.floor(usuario.user.createdTimestamp / 1000)}:f>\n(<t:${Math.floor(usuario.user.createdTimestamp / 1000)}:R>)`, inline: true },
                    { name: await t(guildId, 'commands.userinfo.joined'), value: `<t:${Math.floor(usuario.joinedTimestamp / 1000)}:f>\n(<t:${Math.floor(usuario.joinedTimestamp / 1000)}:R>)`, inline: true },
                    { name: await t(guildId, 'commands.userinfo.roles', { count: usuario.roles.cache.size - 1 }), value: roles.length > 0 ? roles.join(', ') : await t(guildId, 'commands.userinfo.noRoles'), inline: false }
                )
                .setFooter({ text: await t(guildId, 'common.requestedBy', { user: user.tag }), iconURL: user.displayAvatarURL() })
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }
    },

    // Metadatos del comando de prefijo
    name: 'userinfo',
    category: '❓ Información'
};
