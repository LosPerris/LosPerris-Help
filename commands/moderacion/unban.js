const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../config/database');

module.exports = {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('✅ Desbanea a un usuario por ID')
        .addStringOption(option =>
            option.setName('userid')
                .setDescription('ID del usuario a desbanear')
                .setAutocomplete(true)
                .setRequired(true))
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón del desbaneo')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    // Autocomplete handler (no database usage here currently, fetches from Discord API)
    async autocomplete(interaction) {
        const focusedValue = interaction.options.getFocused();

        try {
            const bans = await interaction.guild.bans.fetch();
            // Filter bans based on user tag or ID matches
            // Limit to 25 choices max for Discord API
            const filtered = Array.from(bans.values())
                .filter(ban =>
                    ban.user.id.startsWith(focusedValue) ||
                    ban.user.tag.toLowerCase().includes(focusedValue.toLowerCase())
                )
                .slice(0, 25);

            await interaction.respond(
                filtered.map(ban => ({ name: `${ban.user.tag} (Razon: ${ban.reason || 'N/A'})`, value: ban.user.id }))
            );
        } catch (error) {
            console.error('Error in unban autocomplete:', error);
            await interaction.respond([]);
        }
    },

    // Slash command execution
    async execute(interaction, client) {
        await interaction.deferReply();

        const userId = interaction.options.getString('userid');
        const razon = interaction.options.getString('razon') || 'No reason provided';

        if (!interaction.member.permissions.has(PermissionFlagsBits.BanMembers)) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Permiso denegado')
                .setDescription('No tienes permisos para usar este comando.')
                .setColor(0xFF0000);
            return interaction.editReply({ embeds: [embed] });
        }

        try {
            // Unban the user
            const unbannedUser = await interaction.guild.members.unban(userId, razon);

            // Log to database (ASYNC NOW)
            await db.addModAction('unban', userId, interaction.user.id, razon);

            const embed = new EmbedBuilder()
                .setTitle('✅ Usuario desbaneado')
                .setDescription(`${unbannedUser?.tag || userId} ha sido desbaneado.`)
                .setColor(config.COLOR_GENERAL || '#00FF00')
                .addFields(
                    { name: 'Razón', value: razon, inline: false },
                    { name: 'Moderador', value: interaction.user.tag, inline: true }
                )
                .setTimestamp();

            return interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error unbanning user:', error);

            const embed = new EmbedBuilder()
                .setTitle('❌ Error')
                .setDescription('No pude desbanear al usuario. Verifica el ID o que esté baneado.')
                .setColor(0xFF0000);

            return interaction.editReply({ embeds: [embed] });
        }
    },

    // Prefix command
    name: 'unban',
    async execute(message, args, client) {
        if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) {
            return message.reply('❌ No tienes permisos para desbanear usuarios.');
        }

        const userId = args[0];
        if (!userId) {
            return message.reply('❌ Debes proporcionar el ID del usuario a desbanear.');
        }

        const razon = args.slice(1).join(' ') || 'No reason provided';

        try {
            await message.guild.members.unban(userId, razon);

            // Log to database (ASYNC NOW)
            await db.addModAction('unban', userId, message.author.id, razon);

            message.reply(`✅ Usuario desbaneado. ${razon ? `Razón: ${razon}` : ''}`);
        } catch (error) {
            message.reply('❌ No pude desbanear a ese usuario. Verifica el ID.');
        }
    }
};
