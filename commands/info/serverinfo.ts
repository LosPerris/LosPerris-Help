import { SlashCommandBuilder, EmbedBuilder  } from 'discord.js';
import config from '../../config/config';
import { t } from '../../utils/i18n';
import { slashDesc } from '../../utils/slashI18n';

export default {
    // Datos del comando Slash
    _data: null,

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || 'es';

        // Verificar si es un Comando Slash
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            const guild = interaction.guild;
            const owner = await guild.fetchOwner();

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.serverinfo.title', { guild: guild.name }))
                .setColor(config.COLOR_GENERAL);

            const iconUrl = guild.iconURL({ size: 256 });
            if (iconUrl) embed.setThumbnail(iconUrl);

            embed.addFields(
                    { name: await t(guildId, 'commands.serverinfo.id'), value: `\`${guild.id}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.owner'), value: owner.toString(), inline: true },
                    { name: await t(guildId, 'commands.serverinfo.region'), value: `\`${guild.preferredLocale.toUpperCase()}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.created'), value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:f>\n(<t:${Math.floor(guild.createdTimestamp / 1000)}:R>)`, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.members'), value: `\`${guild.memberCount}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.channels'), value: `\`${guild.channels.cache.size}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.roles'), value: `\`${guild.roles.cache.size}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.emojis'), value: `\`${guild.emojis.cache.size}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.verification'), value: `\`Nivel ${guild.verificationLevel}\``, inline: true }
                )
                .setFooter({ text: await t(guildId, 'common.requestedBy', { user: interaction.user.tag }), iconURL: interaction.user.displayAvatarURL() })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            const guild = message.guild;
            const owner = await guild.fetchOwner();

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.serverinfo.title', { guild: guild.name }))
                .setColor(config.COLOR_GENERAL);

            const iconUrl = guild.iconURL({ size: 256 });
            if (iconUrl) embed.setThumbnail(iconUrl);

            embed.addFields(
                    { name: await t(guildId, 'commands.serverinfo.id'), value: `\`${guild.id}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.owner'), value: owner.toString(), inline: true },
                    { name: await t(guildId, 'commands.serverinfo.region'), value: `\`${guild.preferredLocale.toUpperCase()}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.created'), value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:f>\n(<t:${Math.floor(guild.createdTimestamp / 1000)}:R>)`, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.members'), value: `\`${guild.memberCount}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.channels'), value: `\`${guild.channels.cache.size}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.roles'), value: `\`${guild.roles.cache.size}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.emojis'), value: `\`${guild.emojis.cache.size}\``, inline: true },
                    { name: await t(guildId, 'commands.serverinfo.verification'), value: `\`Nivel ${guild.verificationLevel}\``, inline: true }
                )
                .setFooter({ text: await t(guildId, 'common.requestedBy', { user: message.author.tag }), iconURL: message.author.displayAvatarURL() })
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }
    },

    // Metadatos del comando de prefijo
    name: 'serverinfo',
    category: '❓ Información'
};
