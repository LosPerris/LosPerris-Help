import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc } from '../../utils/slashI18n';

export default {
    category: '❓ Información',
    data: slashDesc(
        new SlashCommandBuilder().setName('ping'),
        'ping'
    ),

    async execute(interaction: ChatInputCommandInteraction) {
        const guildId = interaction.guildId || 'es';
        await interaction.reply({ content: await t(guildId, 'commands.ping.calculating') });
        const sent = await interaction.fetchReply();

        const apiLatency = sent.createdTimestamp - interaction.createdTimestamp;
        const wsLatency = interaction.client.ws.ping;

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.ping.title'))
            .setColor(Colors.INFO)
            .addFields(
                { name: await t(guildId, 'commands.ping.apiLatency'), value: `\`${apiLatency}ms\``, inline: true },
                { name: await t(guildId, 'commands.ping.wsLatency'), value: `\`${wsLatency}ms\``, inline: true }
            )
            .setFooter({ text: await t(guildId, 'common.requestedBy', { user: interaction.user.tag }), iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        await interaction.editReply({ content: null, embeds: [embed] });
    }
};
