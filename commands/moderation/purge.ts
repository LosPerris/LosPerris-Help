import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('🧹 Borra una cantidad masiva de mensajes a la vez')
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('Cantidad de mensajes a borrar (1-100)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100))
        .addUserOption(option => 
            option.setName('usuario')
                .setDescription('Usuario específico para borrarle los mensajes (Opcional)')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages), // Note: ManageMessages makes more sense than Administrator for purge

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Verificación de Permisos
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Permiso denegado')
                .setDescription('Necesitas permisos para gestionar mensajes.')
                .setColor(0xFF0000);

            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        let cantidad;
        let targetUser: any;
        let user;

        // Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            cantidad = interaction.options.getInteger('cantidad');
            targetUser = interaction.options.getUser('usuario');
            user = interaction.user;

            try {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                
                let deletedCount = 0;
                
                // Fetch to handle the max allowed reliably if filtering
                const fetchLimit = targetUser ? 100 : cantidad;
                const fetched = await interaction.channel.messages.fetch({ limit: fetchLimit });
                
                if (targetUser) {
                    const userMessages = fetched.filter((m: any) => m.author.id === targetUser.id);
                    // Take only up to `cantidad` if we fetched more
                    const toDelete = Array.from(userMessages.values()).slice(0, cantidad);
                    
                    if (toDelete.length > 0) {
                        const deleted = await interaction.channel.bulkDelete(toDelete, true);
                        deletedCount = deleted.size;
                    }
                } else {
                    const deleted = await interaction.channel.bulkDelete(cantidad, true);
                    deletedCount = deleted.size;
                }

                const embed = new EmbedBuilder()
                    .setTitle('🧹 Mensajes eliminados')
                    .setDescription(`Se eliminaron **${deletedCount} mensajes** ${targetUser ? `de ${targetUser} ` : ''}por ${user}.`)
                    .setColor(config.COLOR_GENERAL);

                await interaction.editReply({ embeds: [embed] });

            } catch (error: any) {
                console.error('Error purging messages:', error);
                const embed = new EmbedBuilder()
                    .setTitle('❌ Error')
                    .setDescription('No pude eliminar los mensajes. Puede que sean muy antiguos (más de 14 días).')
                    .setColor(0xFF0000);
                await interaction.editReply({ embeds: [embed] });
            }
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            cantidad = parseInt(prefixArgs[0]);
            targetUser = message.mentions.users.first();
            user = message.author;

            if (!cantidad || cantidad < 1 || cantidad > 100) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Especifica un número entre 1 y 100.').setColor(0xFF0000);
                return message.reply({ embeds: [errorEmbed] });
            }

            try {
                await message.delete().catch(() => { }); // Try delete command msg
                
                let deletedCount = 0;
                const fetchLimit = targetUser ? 100 : cantidad;
                const fetched = await message.channel.messages.fetch({ limit: fetchLimit });
                
                if (targetUser) {
                    const userMessages = fetched.filter((m: any) => m.author.id === targetUser.id);
                    const toDelete = Array.from(userMessages.values()).slice(0, cantidad);
                    
                    if (toDelete.length > 0) {
                        const deleted = await message.channel.bulkDelete(toDelete, true);
                        deletedCount = deleted.size;
                    }
                } else {
                    const deleted = await message.channel.bulkDelete(cantidad, true);
                    deletedCount = deleted.size;
                }
                
                const embed = new EmbedBuilder().setDescription(`🧹 Se eliminaron ${deletedCount} mensajes${targetUser ? ` de ${targetUser}` : ''}.`).setColor(config.COLOR_GENERAL);
                const reply = await message.channel.send({ embeds: [embed] });

                setTimeout(() => reply.delete().catch(() => { }), 5000);
            } catch (error: any) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ No pude eliminar los mensajes (¿Son mayores a 14 días?).').setColor(0xFF0000);
                message.channel.send({ embeds: [errorEmbed] });
            }
        }
    },

    // Metadatos del comando de prefijo
    name: 'purge',
    description: '🚮 Elimina una cantidad de mensajes del canal',
    category: '🛡️ Moderación'
};
