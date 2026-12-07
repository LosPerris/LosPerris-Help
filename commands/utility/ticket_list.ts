import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ComponentType, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc } from '../../utils/slashI18n';

export default {
    category: '🎫 Tickets',
    _data: null,

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let configs = [];
        try {
            const newPanels = await db.getGuildConfigsByPrefix(interaction.guild.id, 'ticket_panel_');
            const oldConfigs = await db.getGuildConfigsByPrefix(interaction.guild.id, 'ticket_config_');
            configs = [...newPanels, ...oldConfigs];
        } catch (err: any) {
            console.error(err);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_list.errDb')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        if (configs.length === 0) {
            const infoEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_list.empty')).setColor(Colors.INFO);
            return interaction.editReply({ embeds: [infoEmbed], content: null });
        }

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.ticket_list.title'))
            .setDescription(await t(guildId, 'commands.ticket_list.desc'))
            .setColor(Colors.INFO)
            .setTimestamp();

        const rows: any[] = [];
        let currentRow = new ActionRowBuilder();
        let buttonCount = 0;

        for (let index = 0; index < configs.length; index++) {
            const config = configs[index];
            try {
                const data =
                    typeof config.config_value === 'string'
                        ? JSON.parse(config.config_value)
                        : config.config_value;
                if (!data || typeof data !== 'object') continue;
                const isLegacy = config.config_key.startsWith('ticket_config_');
                const msgId = config.config_key.replace('ticket_panel_', '').replace('ticket_config_', '');
                
                const canalNombre = data.canal_panel_nombre
                    ? `#${data.canal_panel_nombre}`
                    : (isLegacy ? await t(guildId, 'commands.ticket_list.legacyConfig') : await t(guildId, 'common.unknown'));
                const staffStr = `<@&${data.rol_staff1}>${data.rol_staff2 ? ` / <@&${data.rol_staff2}>` : ''}`;

                embed.addFields({
                    name: await t(guildId, 'commands.ticket_list.panelName', {
                        index: index + 1,
                        legacy: isLegacy ? await t(guildId, 'commands.ticket_list.legacyTag') : ''
                    }),
                    value: await t(guildId, 'commands.ticket_list.panelValue', { channel: canalNombre, msgId, staff: staffStr }),
                    inline: false
                });

                const btn = new ButtonBuilder()
                    .setCustomId(`delete_panel_${config.config_key}`)
                    .setLabel(await t(guildId, 'commands.ticket_list.btnDelete', { index: index + 1 }))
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
        }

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
                
                const deletedLabel = await t(guildId, 'commands.ticket_list.btnDeleted');
                const finalRows = rows.map(row => {
                    const newRow = new ActionRowBuilder();
                    row.components.forEach((comp: any) => {
                        const btn = ButtonBuilder.from(comp);
                        btn.setDisabled(true);
                        if (comp.data.custom_id === i.customId) {
                            btn.setLabel(deletedLabel).setStyle(ButtonStyle.Secondary);
                        }
                        newRow.addComponents(btn);
                    });
                    return newRow;
                });

                const successEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_list.successDelete')).setColor(Colors.SUCCESS);
                await i.update({ 
                    embeds: [successEmbed],
                    content: null,
                    components: finalRows 
                });
                
                collector.stop();
            } catch (error: any) {
                console.error("Error al borrar panel:", error);
                const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.ticket_list.errDelete')).setColor(Colors.ERROR);
                await i.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
            }
        });
    }
};
