import { SlashCommandBuilder, EmbedBuilder  } from 'discord.js';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('serverinfo')
        .setDescription('🖥️ Muestra estadísticas e información de este servidor'),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Verificar si es un Comando Slash
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            const guild = interaction.guild;
            const owner = await guild.fetchOwner();

            const embed = new EmbedBuilder()
                .setTitle(`🏠 Información del servidor: ${guild.name}`)
                .setColor(config.COLOR_GENERAL);

            const iconUrl = guild.iconURL({ size: 256 });
            if (iconUrl) embed.setThumbnail(iconUrl);

            embed.addFields(
                    { name: '🆔 ID', value: guild.id, inline: true },
                    { name: '👑 Dueño', value: owner.toString(), inline: true },
                    { name: '🌍 Región', value: guild.preferredLocale.toUpperCase(), inline: true },
                    { name: '📅 Creado el', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
                    { name: '👥 Miembros', value: guild.memberCount.toString(), inline: true },
                    { name: '💬 Canales', value: guild.channels.cache.size.toString(), inline: true },
                    { name: '🔒 Roles', value: guild.roles.cache.size.toString(), inline: true },
                    { name: '😀 Emojis', value: guild.emojis.cache.size.toString(), inline: true },
                    { name: '🔰 Nivel de verificación', value: guild.verificationLevel.toString(), inline: true }
                )
                .setFooter({ text: `Solicitado por ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            const guild = message.guild;
            const owner = await guild.fetchOwner();

            const embed = new EmbedBuilder()
                .setTitle(`🏠 Información del servidor: ${guild.name}`)
                .setColor(config.COLOR_GENERAL);

            const iconUrl = guild.iconURL({ size: 256 });
            if (iconUrl) embed.setThumbnail(iconUrl);

            embed.addFields(
                    { name: '🆔 ID', value: guild.id, inline: true },
                    { name: '👑 Dueño', value: owner.toString(), inline: true },
                    { name: '📅 Creado el', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
                    { name: '👥 Miembros', value: guild.memberCount.toString(), inline: true },
                    { name: '💬 Canales', value: guild.channels.cache.size.toString(), inline: true },
                    { name: '🔒 Roles', value: guild.roles.cache.size.toString(), inline: true }
                )
                .setFooter({ text: `Solicitado por ${message.author.tag}`, iconURL: message.author.displayAvatarURL() })
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }
    },

    // Metadatos del comando de prefijo
    name: 'serverinfo',
    category: '❓ Información'
};
