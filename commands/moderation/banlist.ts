import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';

export default {
    category: '🛡️ Moderación',
    data: new SlashCommandBuilder()
        .setName('ban_list')
        .setDescription('📜 Muestra la lista de usuarios baneados')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction: any, client: any) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const bans = await interaction.guild.bans.fetch();

            if (bans.size === 0) {
                const embed = new EmbedBuilder().setDescription('✅ No hay usuarios baneados en este servidor.').setColor(0x00FF00);
                return interaction.editReply({ embeds: [embed], content: null });
            }

            // Slice to top 25 to fit in one embed normally, or use description for more compact list
            // Let's use description for a list style. 
            // 4000 chars max description. 
            // "User Tag (ID): Reason" is approx 50-100 chars. 
            // Can fit ~40 bans easily. 

            const bannedMembers = bans.map((ban: any) => `**${ban.user.tag}**\nReason: ${ban.reason || 'Sin razón'}`).slice(0, 25);

            const embed = new EmbedBuilder()
                .setTitle(`🔨 Banlist - Top 25`)
                .setDescription(bannedMembers.join('\n\n'))
                .setColor('#FF0000') // Red
                .setFooter({ text: `Total de baneos: ${bans.size}` })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

        } catch (error: any) {
            console.error(error);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al obtener la lista de baneos.').setColor(0xFF0000);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
