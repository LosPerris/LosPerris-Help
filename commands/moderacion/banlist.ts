import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';

export default {
    data: new SlashCommandBuilder()
        .setName('banlist')
        .setDescription('📋 Muestra la lista de usuarios baneados')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction: any, client: any) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const bans = await interaction.guild.bans.fetch();

            if (bans.size === 0) {
                return interaction.editReply('✅ No hay usuarios baneados en este servidor.');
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
            await interaction.editReply('❌ Hubo un error al obtener la lista de baneos.');
        }
    }
};
