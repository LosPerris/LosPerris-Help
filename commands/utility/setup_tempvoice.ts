import { SlashCommandBuilder, EmbedBuilder, ChannelType, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';

export default {
    category: '🔊 Canales de Voz',
    data: new SlashCommandBuilder()
        .setName('tempvoz_setup')
        .setDescription('🔊 Configura canales de voz temporales (Join to Create)')
        .addChannelOption(option =>
            option.setName('canal')
                .setDescription('El canal de voz principal')
                .addChannelTypes(ChannelType.GuildVoice)
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction: any, client: any) {
        const channel = interaction.options.getChannel('canal');

        // Store configuration in DB
        // We use 'temp_voice_trigger' key
        await db.setGuildConfig(interaction.guild.id, 'temp_voice_trigger', channel.id);

        // Also store category to create new channels in same category
        if (channel.parentId) {
            await db.setGuildConfig(interaction.guild.id, 'temp_voice_category', channel.parentId);
        }

        const successEmbed = new EmbedBuilder().setDescription(`✅ **Configurado:** Cuando alguien entre a ${channel}, se creará un canal temporal automáticamente.`).setColor(0x00FF00);
        await interaction.reply({
            embeds: [successEmbed],
            flags: MessageFlags.Ephemeral
        });
    }
};
