import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';

export default {
    category: '🛡️ Moderación',
    data: new SlashCommandBuilder()
        .setName('ban_list')
        .setDescription('📜 Muestra la lista de usuarios baneados')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction: any, client: any) {
        const member = Permissions.checkMod(interaction);
        if (!member) return;

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const bans = await interaction.guild.bans.fetch();

            if (bans.size === 0) {
                const embed = new EmbedBuilder().setDescription('✅ No hay usuarios baneados en este servidor.').setColor(Colors.SUCCESS);
                return interaction.editReply({ embeds: [embed], content: null });
            }

            const bannedMembers = bans.map((ban: any) => `**${ban.user.tag}**\nReason: ${ban.reason || 'Sin razón'}`).slice(0, 25);

            const embed = new EmbedBuilder()
                .setTitle(`🔨 Banlist - Top 25`)
                .setDescription(bannedMembers.join('\n\n'))
                .setColor(Colors.MODERATION)
                .setFooter({ text: `Total de baneos: ${bans.size}` })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

        } catch (error: any) {
            console.error(error);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al obtener la lista de baneos.').setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
