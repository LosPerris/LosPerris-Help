import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ChatInputCommandInteraction, ButtonInteraction, Client, MessageActionRowComponentBuilder } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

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

    if (rawOptions.length < 2 || rawOptions.length > 5) {
        return interaction.reply({ content: '❌ Por favor, proporciona entre 2 y 5 opciones separadas por comas.', flags: MessageFlags.Ephemeral });
    }

    // Formatear opciones para BD e Interfaz
    const pollOptions = rawOptions.map((label, index) => ({
        id: index,
        label: label.substring(0, 80), // Limitar longitud
        votes: 0
    }));

    // Crear Interfaz de Usuario
    const embed = new EmbedBuilder()
        .setTitle('📊 Encuesta Pública')
        .setDescription(`### ${question}\n\n*Selecciona una opción abajo para votar.*`)
        .setColor(config.COLOR_THEME as any) // Azul Vibrante
        .setTimestamp()
        // Avatar del cliente para el pie de página
        .setFooter({ text: `LosPerris - Votos Totales: 0${duration ? ` • Termina en ${duration} min` : ''} • Autor: ${interaction.user.username}`, iconURL: interaction.client.user?.displayAvatarURL() });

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

    if (pollOptions.length < 5) {
        // Añadir botón de finalizar en la misma fila si hay espacio
        mainRow.addComponents(
            new ButtonBuilder()
                .setCustomId('poll_end_btn')
                .setLabel('Finalizar 🛑')
                .setStyle(ButtonStyle.Danger)
        );
        components.push(mainRow);
    } else {
        // Si hay 5 opciones, no cabe el botón de finalizar, se añade a otra fila
        const endRow = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('poll_end_btn')
                    .setLabel('Finalizar 🛑')
                    .setStyle(ButtonStyle.Danger)
            );
        components.push(mainRow, endRow);
    }

    await interaction.reply({ content: '✅ Encuesta enviada.', ephemeral: true });
    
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
    
    // --- Lógica del Botón Finalizar ---
    if (customId === 'poll_end_btn') {
        const hasAdmin = (member?.permissions as any)?.has('ManageMessages') || false;
        const authorText = message.embeds[0]?.footer?.text || '';
        
        // Comprobar si es el autor original
        const isAuthor = authorText.includes(`Autor: ${interaction.user.username}`);
        
        if (!hasAdmin && !isAuthor) {
            return interaction.reply({ content: '❌ Solo el creador de la encuesta o un Moderador puede finalizarla.', ephemeral: true });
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

    newEmbed.setColor(config.COLOR_THEME as any);
    newEmbed.setFields([]); // Limpiar campos antiguos

    const oldFooterText = oldEmbed.footer?.text || '';
    newEmbed.setFooter({ text: `LosPerris - Votos Totales: ${totalVotes} • Autor: ${oldFooterText.split('• Autor: ')[1] || 'Unknown'}`, iconURL: client.user?.displayAvatarURL() });

    newOptions.forEach((opt: any, idx: number) => {
        newEmbed.addFields({
            name: `${idx + 1}️⃣ ${opt.label}`,
            value: `${generateProgressBar(opt.votes, totalVotes)} (${opt.votes} votos)`,
            inline: false
        });
    });

    // Enviar feedback efímero según la acción
    let feedback = '✅ Votaste exitosamente.';
    if (result.action === 'removed') feedback = '🗑️ Has retirado tu voto de la encuesta.';
    if (result.action === 'changed') feedback = '🔄 Has cambiado tu voto a otra opción.';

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

        const options = poll.options || [];
        const totalVotes = options.reduce((acc: number, curr: any) => acc + curr.votes, 0);

        const sortedOptions = [...options].sort((a, b) => b.votes - a.votes);
        const winner = sortedOptions[0];
        const tie = sortedOptions.length > 1 && sortedOptions[0].votes === sortedOptions[1].votes;

        const oldEmbed = message.embeds[0];
        const newEmbed = EmbedBuilder.from(oldEmbed);
        newEmbed.setColor('Gold'); 

        if (totalVotes === 0) {
            newEmbed.setDescription(`### 📊 Encuesta Finalizada\n\n❌ **Nadie votó en esta encuesta.**`);
        } else if (tie) {
            newEmbed.setDescription(`### 📊 Encuesta Finalizada\n\n🤝 **¡Es un Empate!**`);
        } else {
            newEmbed.setDescription(`### 📊 Encuesta Finalizada\n\n🏆 **Ganador:** ${winner.label} (${winner.votes} votos)`);
        }

        newEmbed.setFooter({ text: `LosPerris - Encuesta Finalizada • Total: ${totalVotes}`, iconURL: client.user?.displayAvatarURL() });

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

let isProcessingPolls = false;
export const initPollSystem = (client: Client) => {
    console.log('📊 Sistema de Encuestas Inicializado');

    pollInterval = setInterval(async () => {
        if (isProcessingPolls) return;
        isProcessingPolls = true;
        try {
            const deletedCount = await db.deleteOldPolls(config.OLD_DATA_RETENTION);

            if (deletedCount > 0) {
                console.log(`🧹 ${deletedCount} encuestas antiguas eliminadas.`);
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
