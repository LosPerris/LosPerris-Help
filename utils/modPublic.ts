import { TextChannel } from 'discord.js';
import db from '../config/database';

/** Canal para anuncios públicos de ban/kick/timeout/unban/unwarn. */
export async function resolveModPublicChannel(guild: any, fallbackChannel: any): Promise<any> {
    const channelId = await db.getGuildConfig(guild.id, 'mod_public_channel');
    if (!channelId) return fallbackChannel;

    try {
        const channel = await guild.channels.fetch(channelId).catch(() => null);
        if (channel?.isTextBased?.()) return channel as TextChannel;
    } catch {
        // fall through
    }
    return fallbackChannel;
}

/** Envía el embed público si hay canal; ignora errores de permisos. */
export async function sendPublicModEmbed(guild: any, fallbackChannel: any, embed: any): Promise<any> {
    const channel = await resolveModPublicChannel(guild, fallbackChannel);
    if (!channel) return null;
    try {
        return await channel.send({ embeds: [embed] });
    } catch (e) {
        console.error('Error enviando anuncio de moderación público:', e);
        return null;
    }
}
