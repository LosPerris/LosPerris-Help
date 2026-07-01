import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';

export default {
    data: new SlashCommandBuilder()
        .setName('modstats')
        .setDescription('📊 Muestra las estadísticas de moderación del staff')
        .addUserOption(opt =>
            opt.setName('moderador').setDescription('Ver estadísticas de un moderador específico (Opcional)').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) return;

        const member = Permissions.checkAdmin(interaction);
        if (!member) return;

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const targetUser = interaction.options.getUser('moderador');
        const guildId = interaction.guild.id;

        try {
            const actions = await db.getModActions(guildId, targetUser?.id);

            if (actions.length === 0) {
                const embed = new EmbedBuilder().setDescription('📊 No hay acciones de moderación registradas' + (targetUser ? ` para ${targetUser.tag}` : ' en este servidor') + '.').setColor(Colors.SUCCESS);
                return interaction.editReply({ embeds: [embed], content: null });
            }

            const counts: Record<string, number> = {};
            actions.forEach((a: any) => {
                counts[a.type] = (counts[a.type] || 0) + 1;
            });

            const embed = new EmbedBuilder()
                .setColor(Colors.INFO)
                .setTimestamp();

            if (targetUser) {
                embed.setTitle(`📊 Estadísticas de ${targetUser.tag}`)
                    .setThumbnail(targetUser.displayAvatarURL())
                    .setDescription(`Historial de acciones de moderación en **${interaction.guild.name}**`)
                    .addFields(
                        { name: '🔨 Baneos', value: (counts['ban'] || 0).toString(), inline: true },
                        { name: '🚪 Kicks', value: (counts['kick'] || 0).toString(), inline: true },
                        { name: '⚠️ Warns', value: (counts['warn'] || 0).toString(), inline: true },
                        { name: '🔇 Timeouts', value: (counts['timeout'] || 0).toString(), inline: true },
                        { name: '📋 Total de acciones', value: actions.length.toString(), inline: true }
                    );
            } else {
                const modCount: Record<string, number> = {};
                actions.forEach((a: any) => {
                    modCount[a.moderator_id] = (modCount[a.moderator_id] || 0) + 1;
                });

                const topMods = Object.entries(modCount)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5);

                const topModsList = topMods
                    .map(([id, count], i) => `${i + 1}. <@${id}> — **${count}** acciones`)
                    .join('\n');

                embed.setTitle(`📊 Estadísticas de Moderación — ${interaction.guild.name}`)
                    .setThumbnail(interaction.guild.iconURL() || null)
                    .addFields(
                        { name: '🔨 Baneos', value: (counts['ban'] || 0).toString(), inline: true },
                        { name: '🚪 Kicks', value: (counts['kick'] || 0).toString(), inline: true },
                        { name: '⚠️ Warns', value: (counts['warn'] || 0).toString(), inline: true },
                        { name: '🔇 Timeouts', value: (counts['timeout'] || 0).toString(), inline: true },
                        { name: '📋 Total de acciones', value: actions.length.toString(), inline: true },
                        { name: '🏆 Top Moderadores', value: topModsList || 'Sin datos', inline: false }
                    );
            }

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error in modstats command:', error);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al obtener las estadísticas.').setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    name: 'modstats',
    description: '📊 Muestra estadísticas de moderación del servidor',
    category: '🛡️ Moderación'
};
