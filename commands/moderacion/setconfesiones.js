const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');
const db = require('../../config/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setconfesiones')
        .setDescription('⚙️ Configura el canal donde se enviarán las confesiones.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption(option => 
            option.setName('canal')
                .setDescription('El canal de texto para las confesiones')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        ),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const channel = interaction.options.getChannel('canal');
        const guildId = interaction.guildId;

        try {
            await db.setGuildConfig(guildId, 'confessions_channel', channel.id);
            await interaction.editReply(`✅ El canal para las confesiones ha sido configurado en ${channel}.`);
        } catch (error) {
            console.error('Error configurando canal de confesiones:', error);
            await interaction.editReply('❌ Hubo un error al guardar la configuración en la base de datos.');
        }
    }
};
