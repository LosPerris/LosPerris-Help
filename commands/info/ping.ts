import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc } from '../../utils/slashI18n';
import db from '../../config/database';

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
        
        const dbStart = Date.now();
        await db.supabase.from('guilds').select('id').limit(1);
        const dbLatency = Date.now() - dbStart;

        const getStatus = (ping: number) => ping < 150 ? '🟢' : ping < 500 ? '🟡' : '🔴';
        const wsStatus = getStatus(wsLatency);
        const apiStatus = getStatus(apiLatency);
        const dbStatus = getStatus(dbLatency);

        const worstLatency = Math.max(apiLatency, wsLatency, dbLatency);
        let color = Colors.SUCCESS;
        if (worstLatency >= 500) color = Colors.ERROR;
        else if (worstLatency >= 150) color = Colors.WARNING;

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.ping.title'))
            .setColor(color)
            .addFields(
                { name: await t(guildId, 'commands.ping.wsLatency'), value: `${wsStatus} \`${wsLatency}ms\``, inline: true },
                { name: await t(guildId, 'commands.ping.apiLatency'), value: `${apiStatus} \`${apiLatency}ms\``, inline: true },
                { name: await t(guildId, 'commands.ping.dbLatency'), value: `${dbStatus} \`${dbLatency}ms\``, inline: false }
            )
            .setFooter({ text: await t(guildId, 'common.requestedBy', { user: interaction.user.tag }), iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        await interaction.editReply({ content: null, embeds: [embed] });
    }
};
