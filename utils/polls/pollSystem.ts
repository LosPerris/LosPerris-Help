import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ChatInputCommandInteraction, ButtonInteraction, Client, ColorResolvable } from 'discord.js';
import { Colors } from '../colors';
import db from '../../config/database';
import config from '../../config/config';
import { t } from '../i18n';

// Interval para cleanup
let pollInterval: NodeJS.Timeout | null = null;

// Función de ayuda: Barra de progreso en texto
function generateProgressBar(votes: number, totalVotes: number) {
    const totalBars = 12; // Slightly wider
    const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
    const filledBars = Math.round((percentage / 100) * totalBars);
    const emptyBars = totalBars - filledBars;

    // Bloques Premium
    const filledChar = '█';
    const emptyChar = '░';

    return `\`${filledChar.repeat(filledBars)}${emptyChar.repeat(emptyBars)}\` **${percentage}%**`;
}

export const createPollCommand = async (interaction: ChatInputCommandInteraction) => {
    const question = interaction.options.getString('pregunta');
    const optionsInput = interaction.options.getString('opciones') || '';
    const duration = interaction.options.getInteger('duracion');
    const rawOptions = optionsInput.split(',').map(s => s.trim()).filter(s => s.length > 0);

    const guildId = interaction.guildId || 'es';

    if (rawOptions.length < 2 || rawOptions.length > 5) {
        return interaction.reply({ content: await t(guildId, 'polls.errOptionsLimit'), flags: MessageFlags.Ephemeral });
    }

    // Formatear opciones para BD e Interfaz
    const pollOptions = rawOptions.map((label, index) => ({
        id: index,
        label: label.substring(0, 80), // Limitar longitud
        votes: 0
    }));

    // Construir pie de página dinámico
    let footerText = await t(guildId, 'polls.footerInitial');
    if (duration) footerText += await t(guildId, 'polls.footerEndsIn', { duration });
    footerText += await t(guildId, 'polls.footerAuthor', { author: interaction.user.username });

    // Crear Interfaz de Usuario
    const embed = new EmbedBuilder()
        .setTitle(await t(guildId, 'polls.title'))
        .setDescription(await t(guildId, 'polls.desc', { question }))
        .setColor(config.COLOR_THEME as ColorResolvable) // Azul Vibrante
        .setTimestamp()
        // Avatar del cliente para el pie de página
        .setFooter({ text: footerText, iconURL: interaction.client.user?.displayAvatarURL() });

    // Añadir campos para las opciones
    pollOptions.forEach((opt, idx) => {
        embed.addFields({ name: `${idx + 1}️⃣ ${opt.label}`, value: generateProgressBar(0, 0), inline: false });
    });

    const components = [];
    const mainRow = new ActionRowBuilder<ButtonBuilder>();
    
    pollOptions.forEach((opt, idx) => {
        mainRow.addComponents(
            new ButtonBuilder()
                .setCustomId(`poll_vote_${idx}`)
                .setLabel(`${idx + 1}️⃣ ${opt.label.substring(0, 15)}`) // Botones más descriptivos
                .setStyle(ButtonStyle.Primary) // Botones azules
        );
    });

    const btnEndLabel = await t(guildId, 'common.btnEnd');

    if (pollOptions.length < 5) {
        // Añadir botón de finalizar en la misma fila si hay espacio
        mainRow.addComponents(
            new ButtonBuilder()
                .setCustomId('poll_end_btn')
                .setLabel(btnEndLabel)
                .setStyle(ButtonStyle.Danger)
        );
        components.push(mainRow);
    } else {
        // Si hay 5 opciones, no cabe el botón de finalizar, se añade a otra fila
        const endRow = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('poll_end_btn')
                    .setLabel(btnEndLabel)
                    .setStyle(ButtonStyle.Danger)
            );
        components.push(mainRow, endRow);
    }

    await interaction.reply({ content: await t(guildId, 'polls.successSent'), ephemeral: true });
    
    const channel: any = interaction.channel;
    const message = await channel.send({ embeds: [embed], components });

    // Guardar en Base de Datos
    await db.createPoll({
        message_id: message.id,
        channel_id: interaction.channelId,
        guild_id: interaction.guildId,
        question: question,
        options: pollOptions,
        voters: {}, // Ahora es un objeto/diccionario
        created_at: Date.now(),
        expires_at: duration ? Date.now() + (duration * 60 * 1000) : null,
        ended: false
    });
};

export const handleInteraction = async (client: Client, interaction: ButtonInteraction) => {
    const { customId, message, member } = interaction;
    const guildId = interaction.guildId || 'es';
    
    // --- Lógica del Botón Finalizar ---
    if (customId === 'poll_end_btn') {
        const hasAdmin = (member?.permissions as any)?.has('ManageMessages') || false;
        const authorText = message.embeds[0]?.footer?.text || '';
        
        // Comprobar si es el autor original (usar author como substring since translated)
        const isAuthor = authorText.includes(interaction.user.username);
        
        if (!hasAdmin && !isAuthor) {
            return interaction.reply({ content: await t(guildId, 'polls.errNotAdmin'), ephemeral: true });
        }

        // Deferir interacción para evitar que Discord marque "Interacción fallida"
        await interaction.deferUpdate();

        // Forzar cierre invocando checkExpiredPolls para este mensaje
        await db.endPoll(message.id);
        
        // Reutilizar la lógica de checkExpiredPolls creando un mock de "poll"
        const poll = await db.getPoll(message.id);
        if (poll) await processPollEnd(client, poll, message);
        
        return;
    }

    // --- Lógica de Votar ---
    if (!customId.startsWith('poll_vote_')) return;

    const optionIndex = parseInt(customId.split('_').pop() || '0');
    const messageId = message.id;

    // Ejecutar voto (La BD maneja los cambios)
    const result = await db.votePoll(messageId, interaction.user.id, optionIndex);

    if (!result.success) {
        return interaction.reply({ content: `❌ ${result.message}`, ephemeral: true });
    }

    // Actualizar interfaz
    const newOptions = result.options || [];
    const totalVotes = newOptions.reduce((acc: number, curr: any) => acc + curr.votes, 0);

    // Reconstruir Embed
    const oldEmbed = message.embeds[0];
    const newEmbed = EmbedBuilder.from(oldEmbed);

    newEmbed.setColor(config.COLOR_THEME as ColorResolvable);
    newEmbed.setFields([]); // Limpiar campos antiguos

    const oldFooterText = oldEmbed.footer?.text || '';
    // Intentar extraer el autor
    const authorMatches = oldFooterText.match(/Autor: (.*)|Author: (.*)/);
    const authorMatch = authorMatches ? (authorMatches[1] || authorMatches[2]) : 'Unknown';

    newEmbed.setFooter({ text: await t(guildId, 'polls.footerTotal', { votes: totalVotes, author: authorMatch }), iconURL: client.user?.displayAvatarURL() });

    for (let idx = 0; idx < newOptions.length; idx++) {
        const opt = newOptions[idx];
        const votesCountText = await t(guildId, 'polls.votesCount', { votes: opt.votes });
        newEmbed.addFields({
            name: `${idx + 1}️⃣ ${opt.label}`,
            value: `${generateProgressBar(opt.votes, totalVotes)} ${votesCountText}`,
            inline: false
        });
    }

    // Enviar feedback efímero según la acción
    let feedback = await t(guildId, 'polls.voteSuccess');
    if (result.action === 'removed') feedback = await t(guildId, 'polls.voteRemoved');
    if (result.action === 'changed') feedback = await t(guildId, 'polls.voteChanged');

    // Actualizar el mensaje original de forma invisible
    await message.edit({ embeds: [newEmbed] });
    
    // Responder a la interacción con el feedback
    await interaction.reply({ content: feedback, ephemeral: true });
};

// Helper function para cerrar encuestas
async function processPollEnd(client: Client, poll: any, fetchedMessage?: any) {
    try {
        let message = fetchedMessage;
        if (!message) {
            const channel: any = await client.channels.fetch(poll.channel_id).catch(() => null);
            if (!channel) return;
            message = await channel.messages.fetch(poll.message_id).catch(() => null);
        }
        if (!message) return;

        const guildId = poll.guild_id || 'es';

        const options = poll.options || [];
        const totalVotes = options.reduce((acc: number, curr: any) => acc + curr.votes, 0);

        const sortedOptions = [...options].sort((a, b) => b.votes - a.votes);
        const winner = sortedOptions[0];
        const tie = sortedOptions.length > 1 && sortedOptions[0].votes === sortedOptions[1].votes;

        const oldEmbed = message.embeds[0];
        const newEmbed = EmbedBuilder.from(oldEmbed);
        newEmbed.setColor(Colors.WARNING);

        if (totalVotes === 0) {
            newEmbed.setDescription(await t(guildId, 'polls.endNoVotes'));
        } else if (tie) {
            newEmbed.setDescription(await t(guildId, 'polls.endTie'));
        } else {
            newEmbed.setDescription(await t(guildId, 'polls.endWinner', { label: winner.label, votes: winner.votes }));
        }

        newEmbed.setFooter({ text: await t(guildId, 'polls.footerEnded', { votes: totalVotes }), iconURL: client.user?.displayAvatarURL() });

        await message.edit({ embeds: [newEmbed], components: [] });
        await db.endPoll(poll.message_id);

    } catch (error) {
        console.error(`Error processing expired poll ${poll.message_id}:`, error);
    }
}

export const checkExpiredPolls = async (client: Client) => {
    try {
        const expiredPolls = await db.getExpiredActivePolls();

        for (const poll of expiredPolls) {
            await processPollEnd(client, poll);
        }
    } catch (error) {
        console.error('Error checking expired polls:', error);
    }
};

const POLL_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
let lastPollCleanup = 0;
let isProcessingPolls = false;
export const initPollSystem = (client: Client) => {
    console.log('📊 Sistema de Encuestas Inicializado');

    pollInterval = setInterval(async () => {
        if (isProcessingPolls) return;
        isProcessingPolls = true;
        try {
            if (Date.now() - lastPollCleanup >= POLL_CLEANUP_INTERVAL_MS) {
                lastPollCleanup = Date.now();
                const deletedCount = await db.deleteOldPolls(Date.now() - config.OLD_DATA_RETENTION);
                if (deletedCount > 0) {
                    console.log(`🧹 ${deletedCount} encuestas antiguas eliminadas.`);
                }
            }

            await checkExpiredPolls(client);
        } catch (error) {
            console.error('Error en poll check loop:', error);
        } finally {
            isProcessingPolls = false;
        }
    }, config.POLL_CHECK_INTERVAL);
};

// Cleanup function para detener interval
export const stopPollSystem = () => {
    if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
    }
    console.log('📊 Sistema de Encuestas detenido');
};

export default { createPollCommand, handleInteraction, checkExpiredPolls, initPollSystem, stopPollSystem };
