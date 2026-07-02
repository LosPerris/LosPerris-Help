import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';

export default {
    category: '🎫 Tickets',
    data: new SlashCommandBuilder()
        .setName('ticket_panel')
        .setDescription('🎫 Crea un panel interactivo para abrir tickets')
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
                .setDescription('Color del embed (Hex, ej: #2ecc71)'))
        .addBooleanOption(option =>
            option.setName('pedir_valoracion')
                .setDescription('¿Enviar menú de valoración de 5 estrellas por DM al cerrar?')),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const panelCount = await db.countGuildConfigsByPrefix(interaction.guild.id, 'ticket_panel_');
        if (panelCount >= 3) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_panel.errLimit')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        const rol_staff1 = interaction.options.getRole('rol_staff1');
        const rol_staff2 = interaction.options.getRole('rol_staff2');
        const canal_logs = interaction.options.getChannel('canal_logs');
        const color_embed = interaction.options.getString('color_embed') || '#2ecc71';
        const pedir_valoracion = interaction.options.getBoolean('pedir_valoracion') ?? false;

        const hexRegex = /^#([0-9A-F]{3}){1,2}$/i;
        if (!hexRegex.test(color_embed)) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_panel.errInvalidColor')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        const config = {
            rol_staff1: rol_staff1.id,
            rol_staff2: rol_staff2 ? rol_staff2.id : null,
            canal_logs: canal_logs ? canal_logs.id : null,
            color_embed: color_embed,
            canal_panel_id: interaction.channel.id,
            canal_panel_nombre: interaction.channel.name,
            pedir_valoracion: pedir_valoracion
        };

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.ticket_panel.title'))
            .setDescription(await t(guildId, 'commands.ticket_panel.desc', { guild: interaction.guild.name }))
            .setColor(color_embed)
            .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL() });

        const row = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('ticket_create_btn')
                    .setLabel(await t(guildId, 'commands.ticket_panel.btnCreate'))
                    .setStyle(ButtonStyle.Success)
            );

        let msg;
        try {
            msg = await interaction.channel.send({ embeds: [embed], components: [row] });
        } catch (error: any) {
            console.error(error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_panel.errSend')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        try {
            await db.setGuildConfig(interaction.guild.id, `ticket_panel_${msg.id}`, JSON.stringify(config));
            const successEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_panel.success')).setColor(Colors.SUCCESS);
            await interaction.editReply({ embeds: [successEmbed], content: null });
        } catch (error: any) {
            console.error('Database Error:', error);
            await msg.delete().catch(() => { });
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_panel.errDb')).setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    }
};
