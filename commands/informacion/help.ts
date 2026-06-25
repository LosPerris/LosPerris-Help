import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('📋 Muestra los comandos disponibles por categoría'),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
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
            const categories: { [key: string]: string[] } = {};

            client.slashCommands.forEach((cmd: any) => {
                const category = cmd.category || 'Otros';
                if (!categories[category]) categories[category] = [];
                categories[category].push(`**\`/${cmd.data.name}\`** - ${cmd.data.description || 'Sin descripción'}`);
            });

            for (const [category, commands] of Object.entries(categories)) {
                embed.addFields({
                    name: category,
                    value: (commands as string[]).join('\n'),
                    inline: false
                });
            }

            return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            client = args[1];

            const embed = new EmbedBuilder()
                .setTitle('📖 Lista de comandos')
                .setDescription(`Prefijo: \`${config.PREFIX}\`\n\nAquí tienes los comandos disponibles:`)
                .setColor(config.COLOR_GENERAL)
                .setFooter({ text: `Solicitado por ${message.author.tag}`, iconURL: message.author.displayAvatarURL() });

            // Group prefix commands
            const categories: { [key: string]: string[] } = {};

            client.commands.forEach((cmd: any) => {
                const category = cmd.category || 'Otros';
                if (!categories[category]) categories[category] = [];
                categories[category].push(`**\`${config.PREFIX}${cmd.name}\`** - ${cmd.description || 'Sin descripción'}`);
            });

            for (const [category, commands] of Object.entries(categories)) {
                embed.addFields({
                    name: category,
                    value: (commands as string[]).join('\n'),
                    inline: false
                });
            }

            return message.reply({ embeds: [embed] });
        }
    },

    // Metadatos del comando de prefijo
    name: 'help',
    category: '❓ Información'
};
