const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/config');

module.exports = {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('serverinfo')
        .setDescription('📊 Muestra información del servidor'),

    // Unified execution
    async execute(interactionOrMessage, ...args) {
        // Check if it's a Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            const guild = interaction.guild;
            const owner = await guild.fetchOwner();

            const embed = new EmbedBuilder()
                .setTitle(`🏠 Información del servidor: ${guild.name}`)
                .setThumbnail(guild.iconURL({ size: 256 }))
                .setColor(config.COLOR_GENERAL)
                .addFields(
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

        // Prefix Command
        else {
            const message = interactionOrMessage;
            const guild = message.guild;
            const owner = await guild.fetchOwner();

            const embed = new EmbedBuilder()
                .setTitle(`🏠 Información del servidor: ${guild.name}`)
                .setThumbnail(guild.iconURL({ size: 256 }))
                .setColor(config.COLOR_GENERAL)
                .addFields(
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

    // Prefix command metadata
    name: 'serverinfo',
    category: '❓ Información'
};
