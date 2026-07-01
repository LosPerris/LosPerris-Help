import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ComponentType, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../../utils/colors';

export default {
    category: '🎫 Tickets',
    data: new SlashCommandBuilder()
        .setName('ticket_list')
        .setDescription('📋 Lista todos los paneles de tickets activos')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction: any, client: any) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let configs = [];
        try {
            const newPanels = await db.getGuildConfigsByPrefix(interaction.guild.id, 'ticket_panel_');
            const oldConfigs = await db.getGuildConfigsByPrefix(interaction.guild.id, 'ticket_config_');
            configs = [...newPanels, ...oldConfigs];
        } catch (err: any) {
            console.error(err);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Error al conectar con la base de datos.').setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        if (configs.length === 0) {
            const infoEmbed = new EmbedBuilder().setDescription('ℹ️ No hay paneles de tickets configurados en este servidor.').setColor(Colors.INFO);
            return interaction.editReply({ embeds: [infoEmbed], content: null });
        }

        const embed = new EmbedBuilder()
            .setTitle('📋 Gestión de Paneles de Tickets')
            .setDescription('Esta es la lista de paneles activos. Si borraste el mensaje en Discord, elimínalo aquí para liberar tu cuota (Límite: 3).')
            .setColor(Colors.INFO)
            .setTimestamp();

        const rows: any[] = [];
        let currentRow = new ActionRowBuilder();
        let buttonCount = 0;

        configs.forEach((config, index) => {
            try {
                const data = JSON.parse(config.config_value);
                const isLegacy = config.config_key.startsWith('ticket_config_');
                const msgId = config.config_key.replace('ticket_panel_', '').replace('ticket_config_', '');
                
                const canalNombre = data.canal_panel_nombre ? `#${data.canal_panel_nombre}` : (isLegacy ? '⚠️ Configuración Antigua' : 'Desconocido');
                const staffStr = `<@&${data.rol_staff1}>${data.rol_staff2 ? ` / <@&${data.rol_staff1}>` : ''}`;

                embed.addFields({
                    name: `Panel #${index + 1}${isLegacy ? ' [Legacy]' : ''}`,
                    value: `**Ubicación:** ${canalNombre}\n**ID Mensaje:** \`${msgId}\`\n**Staff:** ${staffStr}`,
                    inline: false
                });

                const btn = new ButtonBuilder()
                    .setCustomId(`delete_panel_${config.config_key}`)
                    .setLabel(`Borrar #${index + 1}`)
                    .setStyle(ButtonStyle.Danger);

                if (buttonCount > 0 && buttonCount % 5 === 0) {
                    rows.push(currentRow);
                    currentRow = new ActionRowBuilder();
                }
                
                currentRow.addComponents(btn);
                buttonCount++;
            } catch (jsonErr: any) {
                console.warn(`Error procesando config ${config.config_key}:`, jsonErr.message);
            }
        });

        if (currentRow.components.length > 0) {
            rows.push(currentRow);
        }

        const responseVisible = await interaction.editReply({
            embeds: [embed],
            components: rows
        });

        const collector = responseVisible.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 120000 
        });

        collector.on('collect', async (i: any) => {
            const fullKey = i.customId.replace('delete_panel_', '');
            
            try {
                await db.deleteGuildConfig(interaction.guild.id, fullKey);
                
                const finalRows = rows.map(row => {
                    const newRow = new ActionRowBuilder();
                    row.components.forEach((comp: any) => {
                        const btn = ButtonBuilder.from(comp);
                        btn.setDisabled(true);
                        if (comp.data.custom_id === i.customId) {
                            btn.setLabel('BORRADO').setStyle(ButtonStyle.Secondary);
                        }
                        newRow.addComponents(btn);
                    });
                    return newRow;
                });

                const successEmbed = new EmbedBuilder().setDescription(`✅ La configuración del panel ha sido eliminada correctamente.`).setColor(Colors.SUCCESS);
                await i.update({ 
                    embeds: [successEmbed],
                    content: null,
                    components: finalRows 
                });
                
                collector.stop();
            } catch (error: any) {
                console.error("Error al borrar panel:", error);
                const errorEmbed = new EmbedBuilder().setDescription('❌ Error al intentar borrar la configuración de la base de datos.').setColor(Colors.ERROR);
                await i.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
            }
        });
    }
};
