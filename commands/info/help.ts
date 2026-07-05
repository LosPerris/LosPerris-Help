import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ComponentType, MessageFlags } from 'discord.js';
import { t, getBotName, getGuildLanguage } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc } from '../../utils/slashI18n';
import { pickLocalizedSlashText } from '../../utils/slashLocales';

function localizedDesc(part: { description: string; description_localizations?: Record<string, string | null> | null }, lang: string) {
    return pickLocalizedSlashText(lang, part.description, part.description_localizations);
}

/** `/comando` - descripción (ruta API para que coincida con lo que se escribe en Discord) */
function formatHelpEntry(slashPath: string, desc: string): string {
    return `\`/${slashPath}\` - ${desc}`;
}

export default {
    data: slashDesc(
        new SlashCommandBuilder().setName('help'),
        'help'
    ),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const isSlash = interactionOrMessage.isChatInputCommand?.();
        const client = isSlash ? args[0] : args[1];
        const user = isSlash ? interactionOrMessage.user : interactionOrMessage.author;
        const guildId = interactionOrMessage.guildId || 'es';
        const lang = await getGuildLanguage(guildId);
        const noDesc = await t(guildId, 'commands.help.cmdOptionDesc');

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
                            const subDesc = localizedDesc(opt, lang) || noDesc;
                            categories[category].push(formatHelpEntry(`${commandJSON.name} ${opt.name}`, subDesc));
                            hasSubcommands = true;
                        } else if (opt.type === 2) {
                            opt.options?.forEach((subOpt: any) => {
                                if (subOpt.type === 1) {
                                    const subDesc = localizedDesc(subOpt, lang) || noDesc;
                                    categories[category].push(formatHelpEntry(`${commandJSON.name} ${opt.name} ${subOpt.name}`, subDesc));
                                    hasSubcommands = true;
                                }
                            });
                        }
                    });
                }
                
                if (!hasSubcommands) {
                    const desc = localizedDesc(commandJSON, lang) || noDesc;
                    categories[category].push(formatHelpEntry(commandJSON.name, desc));
                }
            } else {
                const name = isSlash ? (cmd.data?.name || cmd.name) : cmd.name;
                const description = isSlash ? (cmd.data?.description || noDesc) : (cmd.description || noDesc);
                categories[category].push(formatHelpEntry(name, description));
            }
        });

        // Resolve options with async inside map? Better a standard for loop since we need to await t()
        const sortedCategoryKeys = Object.keys(categories).sort();
        const options: any[] = [];

        for (const category of sortedCategoryKeys) {
            const emojiMatch = category.match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u);
            const emoji = emojiMatch ? emojiMatch[0] : undefined;
            const cleanLabel = emoji ? category.replace(emoji, '').trim() : category;
            const count = categories[category].length;
            
            // Wait, t() returns a string or the whole object depending on the key.
            // But we have `commands.help.categories['🎉 Diversión']`.
            // The JSON key has the emoji in it. Let's make sure it matches.
            let desc = await t(guildId, `commands.help.categories.${category}`);
            if (desc === `commands.help.categories.${category}` || !desc) {
                desc = await t(guildId, 'commands.help.catFallbackDesc');
            }

            options.push({
                label: cleanLabel.substring(0, 100),
                description: `${desc.substring(0, 80)} ${await t(guildId, 'commands.help.optionCmdCount', { count })}`.substring(0, 100),
                value: category.substring(0, 100),
                emoji: emoji
            });
        }

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('help_category_select')
            .setPlaceholder(await t(guildId, 'commands.help.selectPlaceholder'))
            .addOptions(options);

        const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu);

        const totalCommands = Object.values(categories).reduce((sum, cmds) => sum + cmds.length, 0);
        const botName = await getBotName(guildId);

        const initialEmbed = new EmbedBuilder()
            .setTitle(`📖 ${await t(guildId, 'commands.help.title')} - ${botName}`)
            .setDescription(await t(guildId, 'commands.help.desc', { botName, total: totalCommands, categories: Object.keys(categories).length }))
            .setColor(Colors.GENERAL)
            .setFooter({ text: await t(guildId, 'common.requestedBy', { user: user.tag }), iconURL: user.displayAvatarURL() });

        let responseMessage: any;

        if (isSlash) {
            await interactionOrMessage.reply({ embeds: [initialEmbed], components: [row], flags: MessageFlags.Ephemeral });
            responseMessage = await interactionOrMessage.fetchReply();
        } else {
            responseMessage = await interactionOrMessage.reply({ embeds: [initialEmbed], components: [row] });
        }

        const collector = responseMessage.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 120000 });

        collector.on('collect', async (i: any) => {
            if (i.user.id !== user.id) {
                return i.reply({ content: await t(guildId, 'commands.help.errNotAuthor'), ephemeral: true });
            }

            const selectedCategory = i.values[0];
            const commands = categories[selectedCategory];
            let categoryDesc = await t(guildId, `commands.help.categories.${selectedCategory}`);
            if (categoryDesc === `commands.help.categories.${selectedCategory}`) categoryDesc = '';

            const updatedEmbed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.help.catTitle', { category: selectedCategory }))
                .setDescription(await t(guildId, 'commands.help.catDesc', { desc: categoryDesc, commands: commands.join('\n\n') }))
                .setColor(Colors.GENERAL)
                .setFooter({ text: await t(guildId, 'commands.help.catFooter', { count: commands.length, botName }), iconURL: user.displayAvatarURL() });

            await i.update({ embeds: [updatedEmbed] });
        });

        collector.on('end', async () => {
            const disabledMenu = new StringSelectMenuBuilder()
                .setCustomId('help_category_select')
                .setPlaceholder(await t(guildId, 'commands.help.timeout'))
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
