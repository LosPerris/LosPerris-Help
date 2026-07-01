import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ComponentType, MessageFlags } from 'discord.js';
import config from '../../config/config';
import { Colors } from '../../utils/colors';

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
    '🎉 Diversión': '¡Diviértete e interactúa con otros usuarios del servidor!',
    '🗣️ Voz': 'Sistema automático de Texto a Voz (TTS). El bot leerá los mensajes del chat oficial.',
    '❓ Información': 'Consulta información útil sobre usuarios, servidor o métricas.',
    '🛡️ Moderación': 'Herramientas administrativas para mantener el orden y auditar el servidor.',
    '🔐 Seguridad': 'Analiza enlaces/archivos sospechosos y configura anti-raids.',
    '🛠️ Utilidad': 'Herramientas prácticas como traductor, recordatorios y encuestas.',
    '🎁 Sorteos': 'Crea, administra y finaliza sorteos interactivos.',
    '🔊 Canales de Voz': 'Sistema "Join to Create" para salas de voz temporales automáticas.',
    '🎫 Tickets': 'Paneles de soporte para que los usuarios creen tickets privados.'
};

export default {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('📖 Muestra el menú interactivo con todos mis comandos'),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const isSlash = interactionOrMessage.isChatInputCommand?.();
        const client = isSlash ? args[0] : args[1];
        const user = isSlash ? interactionOrMessage.user : interactionOrMessage.author;

        const commandList = isSlash ? client.slashCommands : client.commands;
        const categories: { [key: string]: string[] } = {};

        commandList.forEach((cmd: any) => {
            const category = cmd.category || 'Otros';
            if (!categories[category]) categories[category] = [];
            
            if (isSlash && cmd.data && typeof cmd.data.toJSON === 'function') {
                const commandJSON = cmd.data.toJSON();
                let hasSubcommands = false;
                
                if (commandJSON.options) {
                    commandJSON.options.forEach((opt: any) => {
                        if (opt.type === 1) {
                            categories[category].push(`**` + commandJSON.name + ` ${opt.name}** - ${opt.description || 'Sin descripción'}`);
                            hasSubcommands = true;
                        } else if (opt.type === 2) {
                            opt.options?.forEach((subOpt: any) => {
                                if (subOpt.type === 1) {
                                    categories[category].push(`**` + commandJSON.name + ` ${opt.name} ${subOpt.name}** - ${subOpt.description || 'Sin descripción'}`);
                                    hasSubcommands = true;
                                }
                            });
                        }
                    });
                }
                
                if (!hasSubcommands) {
                    categories[category].push(`**` + commandJSON.name + `** - ${commandJSON.description || 'Sin descripción'}`);
                }
            } else {
                const prefix = isSlash ? '/' : config.PREFIX;
                const name = isSlash ? (cmd.data?.name || cmd.name) : cmd.name;
                const description = isSlash ? (cmd.data?.description || 'Sin descripción') : (cmd.description || 'Sin descripción');
                categories[category].push(`**` + prefix + name + `** - ${description}`);
            }
        });

        const options = Object.keys(categories).sort().map(category => {
            const emojiMatch = category.match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u);
            const emoji = emojiMatch ? emojiMatch[0] : undefined;
            const cleanLabel = emoji ? category.replace(emoji, '').trim() : category;
            const count = categories[category].length;
            const desc = CATEGORY_DESCRIPTIONS[category] || 'Comandos de esta categoría';

            return {
                label: cleanLabel.substring(0, 100),
                description: `${desc.substring(0, 80)} (${count} comandos)`.substring(0, 100),
                value: category.substring(0, 100),
                emoji: emoji
            };
        });

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('help_category_select')
            .setPlaceholder('Selecciona una categoría...')
            .addOptions(options);

        const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu);

        const totalCommands = Object.values(categories).reduce((sum, cmds) => sum + cmds.length, 0);

        const initialEmbed = new EmbedBuilder()
            .setTitle('📖 Menú de Ayuda')
            .setDescription(`Tengo **${totalCommands} comandos** organizados en **${Object.keys(categories).length} categorías**.\n\n👇 Selecciona una categoría para ver sus comandos.`)
            .setColor(Colors.INFO)
            .setFooter({ text: `Solicitado por ${user.tag}`, iconURL: user.displayAvatarURL() });

        let responseMessage: any;

        if (isSlash) {
            responseMessage = await interactionOrMessage.reply({ embeds: [initialEmbed], components: [row], fetchReply: true, flags: MessageFlags.Ephemeral });
        } else {
            responseMessage = await interactionOrMessage.reply({ embeds: [initialEmbed], components: [row] });
        }

        const collector = responseMessage.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 120000 });

        collector.on('collect', async (i: any) => {
            if (i.user.id !== user.id) {
                return i.reply({ content: '❌ Solo quien pidió ayuda puede usar este menú.', ephemeral: true });
            }

            const selectedCategory = i.values[0];
            const commands = categories[selectedCategory];
            const categoryDesc = CATEGORY_DESCRIPTIONS[selectedCategory] || '';

            const updatedEmbed = new EmbedBuilder()
                .setTitle(`${selectedCategory}`)
                .setDescription((categoryDesc ? `*${categoryDesc}*\n\n` : '') + commands.join('\n'))
                .setColor(Colors.INFO)
                .setFooter({ text: `${commands.length} comando(s) en esta categoría`, iconURL: user.displayAvatarURL() });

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

    name: 'help',
    category: '❓ Información'
};
