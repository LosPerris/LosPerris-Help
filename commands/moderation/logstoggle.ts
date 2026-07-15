import { EmbedBuilder } from 'discord.js';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { setLogEnabled, isLogEnabled, LOG_TYPES, LogType } from '../../utils/logs/logSystem';

const LOG_TYPE_NAMES: Record<LogType, string> = {
    role_add: 'Rol añadido',
    role_remove: 'Rol quitado',
    message_delete: 'Mensaje borrado',
    message_edit: 'Mensaje editado',
    voice_join: 'Entrada a voz',
    voice_leave: 'Salida de voz'
};

export default {
    category: '⚙️ Configuración',

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';
        const member = await Permissions.checkAdmin(interaction);
        if (!member) return;

        await interaction.deferReply({ ephemeral: true });

        const tipo = interaction.options.getString('tipo') as LogType;

        if (!Object.values(LOG_TYPES).includes(tipo)) {
            const errorEmbed = new EmbedBuilder()
                .setDescription('Tipo de log inválido. Usa el autocompletado para seleccionar uno.')
                .setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed] });
            return;
        }

        try {
            const currentState = await isLogEnabled(guildId, tipo);
            const newState = !currentState;
            
            await setLogEnabled(guildId, tipo, newState);

            const statusEmoji = newState ? '✅' : '❌';
            const statusText = newState ? 'activado' : 'desactivado';

            const embed = new EmbedBuilder()
                .setTitle('⚙️ Log actualizado')
                .setDescription(`El log **${LOG_TYPE_NAMES[tipo]}** ha sido ${statusText} ${statusEmoji}`)
                .setColor(newState ? Colors.SUCCESS : Colors.ERROR)
                .addFields({
                    name: 'Tipo',
                    value: LOG_TYPE_NAMES[tipo],
                    inline: true
                }, {
                    name: 'Estado',
                    value: newState ? 'Activado' : 'Desactivado',
                    inline: true
                });

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error toggleando log:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription('Error al actualizar el log.')
                .setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed] });
        }
    }
};
