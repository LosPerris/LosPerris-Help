import { EmbedBuilder } from 'discord.js';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { getAllLogSettings, LOG_TYPES, LogType } from '../../utils/logs/logSystem';

const LOG_TYPE_NAMES: Record<LogType, string> = {
    role_add: 'Rol añadido',
    role_remove: 'Rol quitado',
    message_delete: 'Mensaje borrado',
    message_edit: 'Mensaje editado',
    voice_join: 'Entrada a voz',
    voice_leave: 'Salida de voz'
};

const LOG_TYPE_EMOJIS: Record<LogType, string> = {
    role_add: '➕',
    role_remove: '➖',
    message_delete: '🗑️',
    message_edit: '✏️',
    voice_join: '🔊',
    voice_leave: '🔇'
};

export default {
    category: '⚙️ Configuración',

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';
        const member = await Permissions.checkAdmin(interaction);
        if (!member) return;

        await interaction.deferReply({ ephemeral: true });

        try {
            const settings = await getAllLogSettings(guildId);
            const logChannelId = await db.getGuildConfig(guildId, 'logs_channel');

            const fields = Object.entries(settings).map(([type, enabled]) => ({
                name: `${LOG_TYPE_EMOJIS[type as LogType]} ${LOG_TYPE_NAMES[type as LogType]}`,
                value: enabled ? '✅ Activado' : '❌ Desactivado',
                inline: true
            }));

            const embed = new EmbedBuilder()
                .setTitle('📋 Estado de los logs')
                .setDescription(`Canal de logs: ${logChannelId ? `<#${logChannelId}>` : 'No configurado'}`)
                .setColor(Colors.GENERAL)
                .addFields(fields)
                .setFooter({ text: 'Usa /config logs_toggle para activar/desactivar' });

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error viendo logs:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription('Error al obtener el estado de los logs.')
                .setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed] });
        }
    }
};
