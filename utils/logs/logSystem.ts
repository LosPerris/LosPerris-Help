import { EmbedBuilder } from 'discord.js';
import db from '../../config/database';

/**
 * Función central para enviar un embed de log al canal configurado.
 * @param guild El servidor de Discord
 * @param embed El EmbedBuilder con la información del evento
 */
export async function sendLog(guild: any, embed: EmbedBuilder) {
    if (!guild) return;

    try {
        const logChannelId = await db.getGuildConfig(guild.id, 'logs_channel');
        if (!logChannelId) return; // No hay canal configurado

        const channel = await guild.channels.fetch(logChannelId).catch(() => null);
        if (!channel || !channel.isTextBased()) return;

        // Agregar la fecha actual al footer si no tiene uno
        if (!embed.data.timestamp) {
            embed.setTimestamp();
        }

        await channel.send({ embeds: [embed] });
    } catch (error) {
        // Silencioso para no saturar la consola si borran el canal
    }
}
