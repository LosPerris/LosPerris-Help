import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ComponentType, MessageFlags } from 'discord.js';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('📋 Muestra los comandos disponibles de forma interactiva'),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        const isSlash = interactionOrMessage.isChatInputCommand?.();
        const client = isSlash ? args[0] : args[1];
        const user = isSlash ? interactionOrMessage.user : interactionOrMessage.author;

        // Recolectar comandos
        const commandList = isSlash ? client.slashCommands : client.commands;
        const categories: { [key: string]: string[] } = {};

        commandList.forEach((cmd: any) => {
            const category = cmd.category || 'Otros';
            if (!categories[category]) categories[category] = [];
            
            if (isSlash && cmd.data && typeof cmd.data.toJSON === 'function') {
                const commandJSON = cmd.data.toJSON();
                let hasSubcommands = false;
                
                if (commandJSON.options) {
                    // Type 1: Subcommand, Type 2: Subcommand Group
                    commandJSON.options.forEach((opt: any) => {
                        if (opt.type === 1) {
                            categories[category].push(`**\`/${commandJSON.name} ${opt.name}\`** - ${opt.description || 'Sin descripción'}`);
                            hasSubcommands = true;
                        } else if (opt.type === 2) {
                            opt.options?.forEach((subOpt: any) => {
                                if (subOpt.type === 1) {
                                    categories[category].push(`**\`/${commandJSON.name} ${opt.name} ${subOpt.name}\`** - ${subOpt.description || 'Sin descripción'}`);
                                    hasSubcommands = true;
                                }
                            });
                        }
                    });
                }
                
                if (!hasSubcommands) {
                    categories[category].push(`**\`/${commandJSON.name}\`** - ${commandJSON.description || 'Sin descripción'}`);
                }
            } else {
                const prefix = isSlash ? '/' : config.PREFIX;
                const name = isSlash ? (cmd.data?.name || cmd.name) : cmd.name;
                const description = isSlash ? (cmd.data?.description || 'Sin descripción') : (cmd.description || 'Sin descripción');
                categories[category].push(`**\`${prefix}${name}\`** - ${description}`);
            }
        });

        // Crear opciones del menú
        const options = Object.keys(categories).map(category => {
            // Extraer emoji si lo tiene para ponerlo en el menú de Discord
            const emojiMatch = category.match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u);
            const emoji = emojiMatch ? emojiMatch[0] : undefined;
            const cleanLabel = emoji ? category.replace(emoji, '').trim() : category;

            return {
                label: cleanLabel.substring(0, 100),
                description: `Ver comandos de ${cleanLabel}`.substring(0, 100),
                value: category.substring(0, 100),
                emoji: emoji
            };
        });

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('help_category_select')
            .setPlaceholder('Selecciona una categoría...')
            .addOptions(options);

        const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu);

        const initialEmbed = new EmbedBuilder()
            .setTitle('📖 Menú de Ayuda Interactivo')
            .setDescription(`¡Hola! He organizado mis comandos en categorías para que sea más fácil explorarlos.\n\n👇 **Abre el menú desplegable de abajo y selecciona una categoría.**`)
            .setColor(config.COLOR_GENERAL)
            .setFooter({ text: `Solicitado por ${user.tag}`, iconURL: user.displayAvatarURL() });

        let responseMessage: any;

        if (isSlash) {
            responseMessage = await interactionOrMessage.reply({ embeds: [initialEmbed], components: [row], fetchReply: true, flags: MessageFlags.Ephemeral });
        } else {
            responseMessage = await interactionOrMessage.reply({ embeds: [initialEmbed], components: [row] });
        }

        // Crear colector de 2 minutos
        const collector = responseMessage.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 120000 });

        collector.on('collect', async (i: any) => {
            // Solo quien usó el comando puede interactuar
            if (i.user.id !== user.id) {
                return i.reply({ content: '❌ Solo la persona que pidió la ayuda puede usar este menú.', ephemeral: true });
            }

            const selectedCategory = i.values[0];
            const commands = categories[selectedCategory];

            const categoryDescriptions: { [key: string]: string } = {
                '🎉 Diversión': '¡Diviértete e interactúa con otros usuarios del servidor con estos comandos!',
                '🗣️ Voz': 'Controla el sistema automático de Texto a Voz (TTS). El bot leerá los mensajes del chat oficial dentro del canal de voz.',
                '❓ Información': 'Consulta información útil sobre tu cuenta, otros usuarios, o métricas del servidor.',
                '🛡️ Moderación': 'Herramientas administrativas para mantener el orden, banear usuarios y auditar el servidor.',
                '🔐 Seguridad': 'Analiza enlaces/archivos sospechosos y configura la seguridad anti-raids del servidor.',
                '🛠️ Utilidad': 'Herramientas prácticas como traductor, recordatorios y creación de menús.',
                '🎁 Sorteos': 'Crea, administra y finaliza sorteos interactivos para los miembros.',
                '🔊 Canales de Voz': 'Configura el sistema "Join to Create" para generar salas de voz temporales automáticamente.',
                '🎫 Tickets': 'Despliega paneles de soporte para que los usuarios puedan crear tickets privados de ayuda.'
            };

            const categoryDesc = categoryDescriptions[selectedCategory] ? `*${categoryDescriptions[selectedCategory]}*\n\n` : '';

            const updatedEmbed = new EmbedBuilder()
                .setTitle(`${selectedCategory}`)
                .setDescription(categoryDesc + commands.join('\n'))
                .setColor(config.COLOR_GENERAL)
                .setFooter({ text: `Página solicitada por ${user.tag}`, iconURL: user.displayAvatarURL() });

            await i.update({ embeds: [updatedEmbed] });
        });

        collector.on('end', () => {
            const disabledMenu = new StringSelectMenuBuilder()
                .setCustomId('help_category_select')
                .setPlaceholder('Tiempo agotado...')
                .setDisabled(true)
                .addOptions(options);
            
            const disabledRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(disabledMenu);

            if (isSlash) {
                interactionOrMessage.editReply({ components: [disabledRow] }).catch(() => null);
            } else {
                responseMessage.edit({ components: [disabledRow] }).catch(() => null);
            }
        });
    },

    // Metadatos del comando de prefijo
    name: 'help',
    category: '❓ Información'
};
