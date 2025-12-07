const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../../config/config');

module.exports = {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('⁉️ Muestra los comandos disponibles por categoría'),

    // Unified execution
    async execute(interactionOrMessage, ...args) {
        let client;

        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            client = args[0];

            const embed = new EmbedBuilder()
                .setTitle('📖 Lista de comandos disponibles')
                .setDescription('Los comandos están organizados según su categoría:')
                .setColor(config.COLOR_GENERAL)
                .setFooter({ text: `Solicitado por ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() });

            // Group commands by category (folder name)
            const categories = {};

            client.slashCommands.forEach(cmd => {
                const category = cmd.category || 'Otros';
                if (!categories[category]) categories[category] = [];
                categories[category].push(`**\`/${cmd.data.name}\`** - ${cmd.data.description || 'Sin descripción'}`);
            });

            for (const [category, commands] of Object.entries(categories)) {
                embed.addFields({
                    name: category,
                    value: commands.join('\n'),
                    inline: false
                });
            }

            return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            client = args[1];

            const embed = new EmbedBuilder()
                .setTitle('📖 Lista de comandos')
                .setDescription(`Prefijo: \`${config.PREFIX}\`\n\nAquí tienes los comandos disponibles:`)
                .setColor(config.COLOR_GENERAL)
                .setFooter({ text: `Solicitado por ${message.author.tag}`, iconURL: message.author.displayAvatarURL() });

            // Group prefix commands
            const categories = {};

            client.commands.forEach(cmd => {
                const category = cmd.category || 'Otros';
                if (!categories[category]) categories[category] = [];
                categories[category].push(`**\`${config.PREFIX}${cmd.name}\`** - ${cmd.description || 'Sin descripción'}`);
            });

            for (const [category, commands] of Object.entries(categories)) {
                embed.addFields({
                    name: category,
                    value: commands.join('\n'),
                    inline: false
                });
            }

            return message.reply({ embeds: [embed] });
        }
    },

    // Prefix command metadata
    name: 'help',
    category: '❓ Información'
};
