const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const config = require('../../config/config');

module.exports = {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('🚮 Elimina una cantidad de mensajes del canal')
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('Cantidad de mensajes a borrar (1-100)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    // Unified execution
    async execute(interactionOrMessage, ...args) {
        // Permissions Check
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.Administrator)) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Permiso denegado')
                .setDescription('Necesitas permisos de administrador para usar este comando.')
                .setColor(0xFF0000);

            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        let cantidad;
        let user;

        // Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            cantidad = interaction.options.getInteger('cantidad');
            user = interaction.user;

            if (cantidad < 1 || cantidad > 100) {
                const embed = new EmbedBuilder()
                    .setTitle('⚠️ Cantidad inválida')
                    .setDescription('Por favor elige un número entre 1 y 100.')
                    .setColor(0xFFA500);
                return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            }

            try {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                await interaction.channel.bulkDelete(cantidad, true);

                const embed = new EmbedBuilder()
                    .setTitle('🧹 Mensajes eliminados')
                    .setDescription(`Se eliminaron **${cantidad} mensajes** por ${user}.`)
                    .setColor(config.COLOR_GENERAL);

                await interaction.editReply({ embeds: [embed] });

            } catch (error) {
                console.error('Error purging messages:', error);
                const embed = new EmbedBuilder()
                    .setTitle('❌ Error')
                    .setDescription('No pude eliminar los mensajes. Puede que sean muy antiguos (más de 14 días).')
                    .setColor(0xFF0000);
                await interaction.editReply({ embeds: [embed] });
            }
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            cantidad = parseInt(prefixArgs[0]);
            user = message.author;

            if (!cantidad || cantidad < 1 || cantidad > 100) {
                return message.reply('❌ Especifica un número entre 1 y 100.');
            }

            try {
                await message.delete().catch(() => { }); // Try delete command msg
                const deleted = await message.channel.bulkDelete(cantidad, true);
                const reply = await message.channel.send(`🧹 Se eliminaron ${deleted.size} mensajes.`);

                setTimeout(() => reply.delete().catch(() => { }), 5000);
            } catch (error) {
                message.channel.send('❌ No pude eliminar los mensajes (¿Son mayores a 14 días?).');
            }
        }
    },

    // Prefix command metadata
    name: 'purge',
    category: '🛡️ Moderación'
};
