import { 
    joinVoiceChannel, 
    createAudioPlayer, 
    createAudioResource, 
    StreamType, 
    AudioPlayerStatus, 
    VoiceConnectionStatus, 
    AudioPlayer,
    VoiceConnection,
    entersState
} from '@discordjs/voice';
import { Message, Guild, TextChannel, EmbedBuilder } from 'discord.js';
import axios from 'axios';
import config from '../../config/config';
import db from '../../config/database';
import { Colors } from '../colors';
import { t } from '../i18n';
import { convertEmojisToText, containsOnlyEmojis } from './emojiToText';
import { expandAbbreviations } from './ttsAbbreviations';

interface QueueItem {
    text: string;
    voiceName: string;
}

interface GuildTTSState {
    voiceChannelId: string;
    textChannelId: string;
    textChannel: TextChannel;
    queue: QueueItem[];
    isPlaying: boolean;
    player: AudioPlayer;
    connection: VoiceConnection;
    idleTimeout: NodeJS.Timeout | null;
    lastSpeakerId?: string;
    lastSpeakTime?: number;
}

const activeTTS = new Map<string, GuildTTSState>();
const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutos de inactividad
const URL_REGEX = /https?:\/\/\S+/gi;

export function unbindTTS(guildId: string) {
    const state = activeTTS.get(guildId);
    if (state) {
        if (state.idleTimeout) clearTimeout(state.idleTimeout);
        state.player.stop();
        try { state.connection.destroy(); } catch (e) {}
        activeTTS.delete(guildId);
        console.log(`TTS Desconectado en guild ${guildId}`);
    }
}

export function isBound(guildId: string): boolean {
    return activeTTS.has(guildId);
}

function resetIdleTimeout(guildId: string, state: GuildTTSState) {
    if (state.idleTimeout) clearTimeout(state.idleTimeout);
    state.idleTimeout = setTimeout(async () => {
        if (state.textChannel) {
            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'tts.inactivityTitle'))
                .setDescription(await t(guildId, 'tts.inactivityDesc'))
                .setColor(Colors.INFO);
            
            state.textChannel.send({ embeds: [embed] }).catch(() => null);
        }
        unbindTTS(guildId);
    }, IDLE_TIMEOUT_MS);
}

// Conectar mediante comando /entrar
export async function bindTTS(guild: Guild): Promise<{success: boolean, message: string}> {
    if (activeTTS.has(guild.id)) {
        return { success: false, message: await t(guild.id, 'tts.alreadyConnected') };
    }

    const configuredVoiceChannelId = await db.getGuildConfig(guild.id, 'tts_voice_channel');
    const configuredTextChannelId = await db.getGuildConfig(guild.id, 'tts_text_channel');
    if (!configuredVoiceChannelId || !configuredTextChannelId) {
        return { success: false, message: await t(guild.id, 'tts.missingConfig') };
    }

    try {
        const voiceChannel = await guild.channels.fetch(configuredVoiceChannelId).catch(() => null);
        if (!voiceChannel || !voiceChannel.isVoiceBased()) {
             return { success: false, message: await t(guild.id, 'tts.invalidVoiceChannel') };
        }

        const textChannel = await guild.channels.fetch(configuredTextChannelId).catch(() => null) as TextChannel;
        if (!textChannel || !textChannel.isTextBased()) {
             return { success: false, message: await t(guild.id, 'tts.invalidTextChannel') };
        }

        const connection = joinVoiceChannel({
            channelId: voiceChannel.id,
            guildId: guild.id,
            adapterCreator: guild.voiceAdapterCreator,
        });

        // Asegurar que realmente pudo entrar al canal (validación de permisos/estado)
        try {
            await entersState(connection, VoiceConnectionStatus.Ready, 10_000);
        } catch (error) {
            connection.destroy();
            return { success: false, message: await t(guild.id, 'tts.connectionFailed') };
        }

        const player = createAudioPlayer();
        connection.subscribe(player);

        const state: GuildTTSState = {
            voiceChannelId: voiceChannel.id,
            textChannelId: configuredTextChannelId,
            textChannel: textChannel,
            queue: [],
            isPlaying: false,
            player: player,
            connection: connection,
            idleTimeout: null,
            lastSpeakerId: undefined,
            lastSpeakTime: 0
        };

        resetIdleTimeout(guild.id, state);

        player.on(AudioPlayerStatus.Idle, () => {
            state.isPlaying = false;
            resetIdleTimeout(guild.id, state);
            processQueue(guild.id);
        });

        player.on('error', (error) => {
            console.error('Error crítico en el reproductor de audio:', error.message);
            // Si el stream falla, saltamos al siguiente mensaje
            state.isPlaying = false;
            processQueue(guild.id);
        });

        connection.on(VoiceConnectionStatus.Disconnected, async () => {
            try {
                await Promise.race([
                    entersState(connection, VoiceConnectionStatus.Signalling, 5000),
                    entersState(connection, VoiceConnectionStatus.Connecting, 5000),
                ]);
                // Se reconectó exitosamente tras una caída de red
            } catch (error) {
                // Desconexión real (ej. expulsado del canal)
                unbindTTS(guild.id);
            }
        });

        activeTTS.set(guild.id, state);
        return { success: true, message: await t(guild.id, 'tts.connectedSuccess', { channelId: voiceChannel.id }) };
    } catch (e) {
        console.error('Error conectando TTS:', e);
        return { success: false, message: await t(guild.id, 'tts.internalError') };
    }
}

/**
 * Procesa el contenido del mensaje para TTS, detectando tipos especiales
 */
async function processMessageContent(message: Message, guildId: string): Promise<string> {
    let text = message.cleanContent;

    // Detectar mensaje de voz de Discord (voice message)
    if (message.flags.has('IsVoiceMessage')) {
        return await t(guildId, 'tts.voiceMessageSent');
    }

    // Detectar encuestas/polls
    if (message.poll) {
        return await t(guildId, 'tts.pollSent');
    }

    // Detectar bloques de código (```code```)
    if (text.includes('```')) {
        return await t(guildId, 'tts.codeBlockSent');
    }

    // Detectar spoilers (||spoiler||)
    if (text.includes('||')) {
        return await t(guildId, 'tts.spoilerSent');
    }

    // Detectar citas (> quote)
    if (text.startsWith('>') || text.includes('\n>')) {
        return await t(guildId, 'tts.quoteSent');
    }

    // Detectar enlaces
    const urls = text.match(URL_REGEX) ?? [];
    const textWithoutUrls = text.replace(URL_REGEX, '').trim();

    if (urls.length > 0 && textWithoutUrls === '') {
        if (urls.length > 1) {
            return await t(guildId, 'tts.multipleLinks', { count: urls.length });
        }
        return await t(guildId, 'tts.linkSent');
    }

    if (urls.length > 0) {
        const linkWord = await t(guildId, 'tts.linkWord');
        text = text.replace(URL_REGEX, linkWord);
    }

    // Procesar menciones (@usuario) - reemplazar con "mencionó a [nombre]"
    const mentionRegex = /<@!?\d+>/g;
    const mentions = text.match(mentionRegex);
    if (mentions) {
        for (const mention of mentions) {
            const userId = mention.replace(/[<@!>]/g, '');
            const mentionedUser = await message.guild?.members.fetch(userId).catch(() => null);
            const mentionedName = mentionedUser?.displayName || mentionedUser?.user?.username || 'alguien';
            text = text.replace(mention, await t(guildId, 'tts.mentioned', { user: mentionedName }));
        }
    }

    // Procesar emojis personalizados <:name:id>
    text = text.replace(/<a?:([a-zA-Z0-9_]+):\d+>/g, '$1');

    // Detectar si solo hay emojis (Unicode)
    if (containsOnlyEmojis(text.trim()) && text.trim().length > 0) {
        // Convertir emojis a texto descriptivo
        text = convertEmojisToText(text.trim());
        return text;
    }

    // Convertir emojis Unicode a texto descriptivo en mensajes normales
    text = convertEmojisToText(text);

    // Limitar longitud del texto
    text = text.substring(0, 250);

    // Si no hay texto, verificar archivos adjuntos
    if (text.trim() === '') {
        return await processAttachments(message, guildId);
    }

    return text;
}

/**
 * Procesa archivos adjuntos y retorna el mensaje apropiado
 */
async function processAttachments(message: Message, guildId: string): Promise<string> {
    // Stickers
    if (message.stickers.size > 0) {
        return await t(guildId, 'tts.stickerSent');
    }

    // Archivos adjuntos
    if (message.attachments.size === 0) {
        return '';
    }

    // Contar tipos de archivos
    let imageCount = 0;
    let videoCount = 0;
    let audioCount = 0;
    let otherCount = 0;

    for (const attachment of message.attachments.values()) {
        const contentType = attachment.contentType || '';
        const fileName = attachment.name || '';
        const extension = fileName.split('.').pop()?.toLowerCase() || '';

        if (contentType.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(extension)) {
            imageCount++;
        } else if (contentType.startsWith('video/') || ['mp4', 'mov', 'avi', 'mkv', 'webm', 'flv', 'wmv'].includes(extension)) {
            videoCount++;
        } else if (contentType.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'wma'].includes(extension)) {
            audioCount++;
        } else {
            otherCount++;
        }
    }

    const totalFiles = imageCount + videoCount + audioCount + otherCount;

    // Si hay múltiples imágenes
    if (imageCount > 1 && videoCount === 0 && audioCount === 0 && otherCount === 0) {
        return await t(guildId, 'tts.multipleImages', { count: imageCount });
    }

    // Si hay múltiples archivos mixtos
    if (totalFiles > 1) {
        return await t(guildId, 'tts.multipleFiles', { count: totalFiles });
    }

    // Un solo archivo - determinar tipo
    const attachment = message.attachments.first();
    const contentType = attachment?.contentType || '';
    const fileName = attachment?.name || '';
    const extension = fileName.split('.').pop()?.toLowerCase() || '';

    if (contentType.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(extension)) {
        return await t(guildId, 'tts.imageSent');
    } else if (contentType.startsWith('video/') || ['mp4', 'mov', 'avi', 'mkv', 'webm', 'flv', 'wmv'].includes(extension)) {
        return await t(guildId, 'tts.videoSent');
    } else if (contentType.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'wma'].includes(extension)) {
        return await t(guildId, 'tts.audioSent');
    } else {
        return await t(guildId, 'tts.fileSent');
    }
}

export async function handleIncomingMessage(message: Message): Promise<boolean> {
    if (!message.guild || message.author.bot) return false;
    const { getCommandPrefix } = await import('../guildSettings');
    if (message.content.startsWith(await getCommandPrefix(message.guild.id))) return false; 

    // Solo leer si el bot fue encendido con /entrar
    const state = activeTTS.get(message.guild.id);
    if (!state) return false;

    // Validar en memoria si es el canal oficial (mejora masiva de rendimiento)
    if (message.channel.id !== state.textChannelId) return false;

    // Voz del usuario → voz por defecto del servidor → Dalia
    let voiceName = await db.getUserData(message.author.id, message.guild.id, 'tts_voice');
    if (!voiceName) {
        const guildDefault = await db.getGuildConfig(message.guild.id, 'tts_default_voice');
        voiceName = typeof guildDefault === 'string' && guildDefault.trim() ? guildDefault.trim() : 'es-MX-DaliaNeural';
    }

    // Obtener el apodo
    let alias = await db.getUserData(message.author.id, message.guild.id, 'tts_alias');
    const nameToRead = alias || message.member?.displayName || message.author.username;

    // Limpiar y procesar el texto
    let cleanText = await processMessageContent(message, message.guild.id);

    // Lógica Anti-Spam: Solo decimos el nombre si es una nueva persona o si pasaron más de 60 segundos
    const now = Date.now();
    const isNewSpeaker = state.lastSpeakerId !== message.author.id;
    const isTimeExpired = state.lastSpeakTime ? (now - state.lastSpeakTime > 60000) : true;

    if (isNewSpeaker || isTimeExpired) {
        cleanText = await t(message.guild.id, 'tts.says', { name: nameToRead, text: cleanText });
    }

    // Actualizar estado del locutor
    state.lastSpeakerId = message.author.id;
    state.lastSpeakTime = now;

    // Prevención de ataques DOS (Spam excesivo que llene la RAM)
    if (state.queue.length > 30) {
        return false; // Ignorar si la cola está saturada
    }

    // Encolar y reproducir
    state.queue.push({ text: cleanText, voiceName });
    if (!state.isPlaying) {
        processQueue(message.guild.id);
    }

    return true; 
}

async function processQueue(guildId: string) {
    const state = activeTTS.get(guildId);
    if (!state || state.queue.length === 0 || state.isPlaying) return;

    state.isPlaying = true;
    if (state.idleTimeout) clearTimeout(state.idleTimeout);

    const item = state.queue.shift();
    if (!item) {
        state.isPlaying = false;
        resetIdleTimeout(guildId, state);
        return;
    }

    const key = config.AZURE_SPEECH_KEY;
    const region = config.AZURE_SPEECH_REGION;
    if (!key || !region) {
        state.isPlaying = false;
        resetIdleTimeout(guildId, state);
        return;
    }

    const url = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;
    const safeText = expandAbbreviations(item.text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    
    // Extraer el idioma del nombre de la voz (ej: "es-ES" de "es-ES-ElviraNeural")
    const lang = item.voiceName.substring(0, 5); 
    
    const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${lang}'>
        <voice xml:lang='${lang}' name='${item.voiceName}'>
            ${safeText}
        </voice>
    </speak>`;

    // console.log(`[TTS DEBUG] Voz: ${item.voiceName} | Lang: ${lang} | Texto: ${item.text}`);

    try {
        const response = await axios.post(url, ssml, {
            headers: {
                'Ocp-Apim-Subscription-Key': key,
                'Content-Type': 'application/ssml+xml',
                'X-Microsoft-OutputFormat': 'webm-24khz-16bit-mono-opus'
            },
            responseType: 'stream',
            timeout: 10000 // 10 segundos máximo para evitar que el bot se congele
        });

        const resource = createAudioResource(response.data, {
            inputType: StreamType.WebmOpus,
        });

        state.player.play(resource);
    } catch (e: any) {
        console.error('Error reproduciendo TTS:', e.response ? e.response.data : e.message);
        state.isPlaying = false;
        processQueue(guildId);
    }
}
