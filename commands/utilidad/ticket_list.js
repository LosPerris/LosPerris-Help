const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ComponentType, MessageFlags } = require('discord.js');
const db = require('../../config/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket_list')
        .setDescription('📋 Listar y gestionar los paneles de tickets activos')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const configs = await db.getGuildConfigsByPrefix(interaction.guild.id, 'ticket_config_');

        if (!configs || configs.length === 0) {
            return interaction.editReply({ content: 'ℹ️ No hay paneles de tickets configurados en este servidor.' });
        }

        const embed = new EmbedBuilder()
            .setTitle('📋 Paneles de Tickets Detectados')
            .setDescription('A continuación se muestran las configuraciones de tickets guardadas en la base de datos. Si borraste los mensajes en Discord, puedes eliminarlos aquí para liberar espacio.')
            .setColor('#3498db')
            .setTimestamp();

        const row = new ActionRowBuilder();

        configs.forEach((config, index) => {
            const data = JSON.parse(config.config_value);
            const msgId = config.config_key.replace('ticket_config_', '');
            
            embed.addFields({
                name: `Panel #${index + 1}`,
                value: `**ID Mensaje:** \`${msgId}\`\n**Staff Principal:** <@&${data.rol_staff1}>\n**Logs:** <@#${data.canal_logs || 'No configurado'}>`,
                inline: false
            });

            row.addComponents(
                new ButtonBuilder()
                    .setCustomId(`delete_panel_${msgId}`)
                    .setLabel(`Borrar #${index + 1}`)
                    .setStyle(ButtonStyle.Danger)
            );
        });

        const responseVisible = await interaction.editReply({
            embeds: [embed],
            components: [row]
        });

        const collector = responseVisible.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 60000 // 1 minuto
        });

        collector.on('collect', async i => {
            const targetMsgId = i.customId.replace('delete_panel_', '');
            
            try {
                await db.deleteGuildConfig(interaction.guild.id, `ticket_config_${targetMsgId}`);
                
                // Deshabilitar todos los botones tras borrar
                const disabledRow = new ActionRowBuilder();
                row.components.forEach(comp => {
                    const btn = ButtonBuilder.from(comp);
                    btn.setDisabled(true);
                    if (comp.data.custom_id === i.customId) {
                        btn.setLabel('Borrado').setStyle(ButtonStyle.Secondary);
                    }
                    disabledRow.addComponents(btn);
                });

                await i.update({ 
                    content: `✅ La configuración del panel (\`${targetMsgId}\`) ha sido eliminada. El límite de paneles se ha actualizado.`, 
                    components: [disabledRow] 
                });
                
                collector.stop();
            } catch (error) {
                console.error(error);
                await i.reply({ content: '❌ Hubo un error al intentar borrar la configuración.', flags: MessageFlags.Ephemeral });
            }
        });
    }
};
