import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';

export default {
    data: new SlashCommandBuilder()
        .setName('ticket_panel')
        .setDescription('📨 Crear panel de tickets')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addRoleOption(option =>
            option.setName('rol_staff1')
                .setDescription('Rol principal del staff')
                .setRequired(true))
        .addRoleOption(option =>
            option.setName('rol_staff2')
                .setDescription('Rol secundario del staff (opcional)'))
        .addChannelOption(option =>
            option.setName('canal_logs')
                .setDescription('Canal de logs'))
        .addStringOption(option =>
            option.setName('color_embed')
                .setDescription('Color del embed (Hex, ej: #2ecc71)')),

    async execute(interaction: any, client: any) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        // Límite de paneles (solo contamos los que tienen prefijo 'ticket_panel_')
        const panelCount = await db.countGuildConfigsByPrefix(interaction.guild.id, 'ticket_panel_');
        if (panelCount >= 3) {
            return interaction.editReply({ content: '❌ Has alcanzado el límite máximo de **3 paneles de tickets activos** en este servidor. Borra los mensajes de paneles viejos usando `/ticket_list` para liberar espacio.' });
        }

        const rol_staff1 = interaction.options.getRole('rol_staff1');
        const rol_staff2 = interaction.options.getRole('rol_staff2');
        const canal_logs = interaction.options.getChannel('canal_logs');
        const color_embed = interaction.options.getString('color_embed') || '#2ecc71';

        const hexRegex = /^#([0-9A-F]{3}){1,2}$/i;
        if (!hexRegex.test(color_embed)) {
            return interaction.editReply({ content: '❌ Color inválido. Usa formato HEX (ej: #2ecc71).' });
        }

        const config = {
            rol_staff1: rol_staff1.id,
            rol_staff2: rol_staff2 ? rol_staff2.id : null,
            canal_logs: canal_logs ? canal_logs.id : null,
            color_embed: color_embed,
            canal_panel_id: interaction.channel.id,
            canal_panel_nombre: interaction.channel.name
        };

        const embed = new EmbedBuilder()
            .setTitle('🎫 Sistema de Tickets')
            .setDescription(`¡Bienvenido al panel de soporte de ${interaction.guild.name}!\n\nHaga clic en el botón a continuación si desea hablar con el equipo de soporte.`)
            .setColor(color_embed)
            .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL() });

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('ticket_create_btn')
                    .setLabel('🎫 Crear Ticket')
                    .setStyle(ButtonStyle.Success)
            );

        // Send message first
        let msg;
        try {
            msg = await interaction.channel.send({ embeds: [embed], components: [row] });
        } catch (error: any) {
            console.error(error);
            return interaction.editReply({ content: '❌ No se pudo enviar el panel. Revisa mis permisos.' });
        }

        // Save config to Supabase
        try {
            await db.setGuildConfig(interaction.guild.id, `ticket_panel_${msg.id}`, JSON.stringify(config));
            await interaction.editReply({ content: '✅ Panel de tickets enviado correctamente.' });
        } catch (error: any) {
            console.error('Database Error:', error);
            // Rollback: delete the message if DB save fails
            await msg.delete().catch(() => { });
            await interaction.editReply({ content: '❌ Error de base de datos. El panel fue eliminado por seguridad.' });
        }
    }
};
