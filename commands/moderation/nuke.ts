import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionsBitField, ChannelType, TextChannel, MessageFlags } from 'discord.js';

export default {
    category: '🛡️ Moderación',
    data: new SlashCommandBuilder()
        .setName('nuke')
        .setDescription('☢️ Borra y recrea el canal actual para limpiarlo totalmente')
        .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageChannels),

    async execute(interaction: ChatInputCommandInteraction) {
        if (!interaction.guild || !interaction.channel) {
            return interaction.reply({ content: 'Este comando solo se puede usar en un servidor.', flags: MessageFlags.Ephemeral });
        }

        const channel = interaction.channel as TextChannel;

        // Comprobar si el bot tiene permisos para manejar canales
        const botMember = interaction.guild.members.cache.get(interaction.client.user!.id);
        if (!botMember?.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
            return interaction.reply({ content: '❌ Necesito permisos de `Gestionar Canales` para usar este comando.', flags: MessageFlags.Ephemeral });
        }

        // Evitar que nukeen un canal que no es de texto (como hilos)
        if (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement) {
            return interaction.reply({ content: '❌ Solo puedo nukear canales de texto normales.', flags: MessageFlags.Ephemeral });
        }

        try {
            // Guardar posición
            const position = channel.position;

            // Clonar canal
            const newChannel = await channel.clone();

            // Borrar el viejo
            await channel.delete();

            // Restaurar la posición original
            await newChannel.setPosition(position);

            // Mandar mensaje al nuevo canal
            await newChannel.send('https://media.giphy.com/media/HhTXt43pk1I1W/giphy.gif');
            await newChannel.send(`🧨 **Canal Nukeado exitosamente por ${interaction.user}**`);
            
        } catch (error) {
            console.error('Error al nukear el canal:', error);
            // Si falla después de borrar o durante el clonado, puede que no haya donde responder.
            // Respondemos si la interacción todavía existe (no se borró el canal todavía)
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: '❌ Hubo un error al intentar nukear el canal.', flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        }
    }
};
