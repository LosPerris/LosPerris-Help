import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import { t, setGuildLanguage, getGuildLanguage, getSupportedLanguages, languageNames } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '⚙️ Configuración',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('language')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addStringOption(option =>
                slashOpt(
                    option.setName('idioma').setRequired(true)
                        .addChoices(
                            { name: '🇪🇸 Español', value: 'es' },
                            { name: '🇬🇧 English', value: 'en' }
                        ),
                    'language', 'idioma')
            ),
        'language'
    ),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';
        const newLang = interaction.options.getString('idioma');

        const supported = getSupportedLanguages();
        if (!supported.includes(newLang)) {
            return interaction.reply({
                content: await t(guildId, 'commands.language.errNotSupported'),
                flags: MessageFlags.Ephemeral
            });
        }

        await setGuildLanguage(interaction.guildId, newLang);
        const currentLang = await getGuildLanguage(interaction.guildId);

        // We use interaction.guildId specifically for saving to DB, guildId for translation in case it is null (DMs).

        const embed = new EmbedBuilder()
            .setTitle(`🌐 ${await t(guildId, 'commands.language.title')}`)
            .setDescription(`**${await t(guildId, 'commands.language.current')}:** ${languageNames[currentLang]}`)
            .addFields({
                name: await t(guildId, 'commands.language.changed'),
                value: languageNames[newLang],
                inline: false
            })
            .setColor(Colors.SUCCESS)
            .setTimestamp();

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
};
