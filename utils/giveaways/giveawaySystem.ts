import db from '../../config/database';
import UI from './giveawayUI';
import config from '../../config/config';
import { MessageFlags, EmbedBuilder, Client, CommandInteraction, ButtonInteraction, TextChannel, Message } from 'discord.js';
import { Colors } from '../colors';
import { t } from '../i18n';

// Helper to wait
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Intervals para cleanup
let giveawayInterval: NodeJS.Timeout | null = null;
let cleanupInterval: NodeJS.Timeout | null = null;

// Cooldown para evitar múltiples clicks rápidos
const joinCooldowns = new Set<string>();

export async function startGiveaway(interaction: CommandInteraction, durationMs: number, winnersCount: number, prize: string, requiredRoleId?: string) {
    const endTime = Date.now() + durationMs;
    const hostId = interaction.user.id;
    const guildId = interaction.guildId || 'es';

    // Initial Data
    const giveawayData = {
        prize,
        end_time: endTime,
        host_id: hostId,
        winners_count: winnersCount,
        participants: [],
        required_role_id: requiredRoleId
    };

    // Send Message
    const embed = await UI.getGiveawayEmbed(guildId, giveawayData);
    const row = await UI.getJoinButton(guildId);
    const channel = interaction.channel as TextChannel;
    if (!channel) return;
    const message = await channel.send({ embeds: [embed], components: [row] });

    // Guardar en Base de Datos
    const dbData = {
        message_id: message.id,
        channel_id: message.channel.id,
        guild_id: message.guild?.id,
        prize: prize,
        end_time: endTime,
        winners_count: winnersCount,
        host_id: hostId,
        participants: [], // Supabase JSONB
        required_role_id: requiredRoleId,
        ended: false
    };

    await db.createGiveaway(dbData);

    // UPDATE: Add Admin Controls directly to the public message (ACTIVE STATE)
    const activeComponents = await UI.getActiveGiveawayComponents(guildId, message.id);
    await message.edit({ components: activeComponents });

    await interaction.editReply({ content: await t(guildId, 'giveaways.successStarted', { url: message.url }) });
}

export async function joinGiveaway(interaction: ButtonInteraction) {
    const messageId = interaction.message.id;
    const userId = interaction.user.id;
    const member = interaction.member as any;
    const guildId = interaction.guildId || 'es';

    // Cooldown para evitar spam de clicks
    const cooldownKey = `${messageId}_${userId}`;
    if (joinCooldowns.has(cooldownKey)) {
        return interaction.reply({ content: await t(guildId, 'giveaways.errCooldown'), flags: MessageFlags.Ephemeral });
    }
    joinCooldowns.add(cooldownKey);
    setTimeout(() => joinCooldowns.delete(cooldownKey), 2000);

    const giveaway = await db.getGiveaway(messageId);
    if (!giveaway) {
        return interaction.reply({ content: await t(guildId, 'giveaways.errNotFound'), flags: MessageFlags.Ephemeral });
    }

    // Role Requirement Check
    if (giveaway.required_role_id) {
        if (!member.roles.cache.has(giveaway.required_role_id)) {
            return interaction.reply({
                content: await t(guildId, 'giveaways.errMissingRole', { role: giveaway.required_role_id }),
                flags: MessageFlags.Ephemeral
            });
        }
    }

    // Toggle logic
    let action = 'joined';
    const success = await db.addGiveawayParticipant(messageId, userId);

    if (!success) {
        // If false, they already joined, so we remove them
        const removed = await db.removeGiveawayParticipant(messageId, userId);
        if (removed) {
            action = 'left';
        } else {
            return interaction.reply({ content: await t(guildId, 'giveaways.errSync'), flags: MessageFlags.Ephemeral });
        }
    }

    // Update Embed Participant Count
    const updatedGiveaway = await db.getGiveaway(messageId);
    if (updatedGiveaway) {
        const embed = await UI.getGiveawayEmbed(guildId, updatedGiveaway);
        await (interaction.message as Message).edit({ embeds: [embed] });
    }

    if (action === 'joined') {
        await interaction.reply({ content: await t(guildId, 'giveaways.successJoined'), flags: MessageFlags.Ephemeral });
    } else {
        await interaction.reply({ content: await t(guildId, 'giveaways.successLeft'), flags: MessageFlags.Ephemeral });
    }
}

export async function endGiveaway(client: Client, messageId: string, reroll = false) {
    const giveaway = await db.getGiveaway(messageId);
    if (!giveaway) return;
    if (giveaway.ended && !reroll) return; // Already ended

    const guildId = giveaway.guild_id || 'es';
    const guild = client.guilds.cache.get(guildId);
    if (!guild) return;
    const channel = guild.channels.cache.get(giveaway.channel_id) as TextChannel;
    if (!channel) return;
    const message = await channel.messages.fetch(messageId).catch(() => null);
    if (!message) return;

    // Pick Winners
    const participants = giveaway.participants || [];
    if (participants.length === 0) {
        const endEmbed = await UI.getGiveawayEndedEmbed(guildId, giveaway, []);
        // SWITCH TO ENDED COMPONENTS (Reroll + Close) even if no winner
        const endedComponents = await UI.getEndedGiveawayComponents(guildId, messageId);
        await message.edit({ embeds: [endEmbed], components: endedComponents });
        await message.reply(await t(guildId, 'giveaways.endedNoParts'));
        if (!reroll) await db.endGiveaway(messageId);
        return;
    }

    // Anti-Ghosting & Winner Selection
    const shuffled = participants.sort(() => 0.5 - Math.random());
    const winnerIds: string[] = [];
    
    for (const uid of shuffled) {
        if (winnerIds.length >= giveaway.winners_count) break;
        // Verify user is still in the server
        try {
            const memberCheck = await guild.members.fetch(uid).catch(() => null);
            if (memberCheck) {
                winnerIds.push(uid);
            }
        } catch (e) { }
    }

    if (winnerIds.length === 0) {
        const endEmbed = await UI.getGiveawayEndedEmbed(guildId, giveaway, []);
        const endedComponents = await UI.getEndedGiveawayComponents(guildId, messageId);
        await message.edit({ embeds: [endEmbed], components: endedComponents });
        await message.reply(await t(guildId, 'giveaways.endedNoValidParts'));
        if (!reroll) await db.endGiveaway(messageId);
        return;
    }

    const endEmbed = await UI.getGiveawayEndedEmbed(guildId, giveaway, winnerIds);
    // SWITCH TO ENDED COMPONENTS (Reroll + Close)
    const endedComponents = await UI.getEndedGiveawayComponents(guildId, messageId);
    await message.edit({ embeds: [endEmbed], components: endedComponents });

    const winnerMentions = winnerIds.map((id: string) => `<@${id}>`).join(', ');

    // Create detailed Winner Embed
    const winEmbed = new EmbedBuilder()
        .setTitle(await t(guildId, 'giveaways.winTitle'))
        .setDescription(await t(guildId, 'giveaways.winDesc', { winners: winnerMentions, prize: giveaway.prize }))
        .setColor(Colors.WARNING)
        .setThumbnail('https://cdn-icons-png.flaticon.com/512/744/744922.png') // Trophy Icon
        .setFooter({ text: await t(guildId, 'giveaways.winFooter') })
        .setTimestamp();

    if (reroll) {
        // Try to find ALL previous winner messages (replies to the original Giveaway msg)
        try {
            const messages = await channel.messages.fetch({ limit: 50 });

            // Find all messages that are replies to our giveaway ID
            const previousWinMsgs = messages.filter(m =>
                m.author.id === client.user?.id &&
                m.reference &&
                m.reference.messageId === messageId
            );

            // Delete ALL of them to ensure clean chat (in case they spammed reroll)
            const deletePromises = previousWinMsgs.map(msg => msg.delete().catch(() => null));
            await Promise.all(deletePromises);

            // Send fresh message as a REPLY so it can be found later
            winEmbed.setTitle(await t(guildId, 'giveaways.rerollTitle'));
            await message.reply({ content: winnerMentions, embeds: [winEmbed] });

        } catch (e) {
            console.error('Error en reroll:', e);
            // Fallback: Just reply
            await message.reply({ content: winnerMentions, embeds: [winEmbed] });
        }
    } else {
        await message.reply({ content: winnerMentions, embeds: [winEmbed] });
    }

    if (!reroll) await db.endGiveaway(messageId);
}

// System Loop (Call this in ready.js)
export function initGiveawaySystem(client: Client) {
    console.log('🎰 Sistema de Sorteos Inicializado');

    // Check Active Giveaways (Fast Loop)
    giveawayInterval = setInterval(async () => {
        try {
            const activeGiveaways = await db.getActiveGiveaways();
            if (!activeGiveaways) return;

            const now = Date.now();
            for (const gw of activeGiveaways) {
                if (gw.end_time <= now) {
                    await endGiveaway(client, gw.message_id);
                }
            }
        } catch (error) {
            console.error('Error en giveaway check loop:', error);
        }
    }, config.GIVEAWAY_CHECK_INTERVAL);

    // Cleanup Old Giveaways (Slow Loop - Every 1 Hour)
    cleanupInterval = setInterval(async () => {
        try {
            console.log('🧹 Ejecutando limpieza de sorteos...');
            await db.deleteOldGiveaways(config.OLD_DATA_RETENTION);
        } catch (error) {
            console.error('Error en cleanup de sorteos:', error);
        }
    }, 60 * 60 * 1000);
}

// Cleanup function para detener intervals
export const stopGiveawaySystem = () => {
    if (giveawayInterval) {
        clearInterval(giveawayInterval);
        giveawayInterval = null;
    }
    if (cleanupInterval) {
        clearInterval(cleanupInterval);
        cleanupInterval = null;
    }
    console.log('🎰 Sistema de Sorteos detenido');
};

// Manually Close and Delete
export async function deleteAndCloseGiveaway(client: Client, messageId: string) {
    const giveaway = await db.getGiveaway(messageId);
    if (giveaway) {
        const guild = client.guilds.cache.get(giveaway.guild_id);
        if (guild) {
            const channel = guild.channels.cache.get(giveaway.channel_id) as TextChannel;
            if (channel) {
                try {
                    const messages = await channel.messages.fetch({ limit: 100 });

                    const winnerMsgs = messages.filter(m =>
                        m.author.id === client.user?.id &&
                        m.reference &&
                        m.reference.messageId === messageId
                    );

                    // Delete Children
                    const deletePromises = winnerMsgs.map(m => m.delete().catch(() => null));
                    await Promise.all(deletePromises);

                    // B. Delete Main Giveaway Message (Parent)
                    const message = await channel.messages.fetch(messageId).catch(() => null);
                    if (message) await message.delete().catch(() => null);

                } catch (e) {
                    console.error('Error in deletion sequence:', e);
                }
            }
        }
        // C. Delete from DB
        try {
            await db.deleteGiveaway(messageId);
            console.log(`[Cleaner] Deleted giveaway ${messageId} from DB.`);
        } catch (dbErr) {
            console.error(`[Cleaner] SQL Delete Failed for ${messageId}:`, dbErr);
        }
    } else {
        // Even if not in DB, try to clean DB just in case by ID
        console.warn(`[Cleaner] Giveaway ${messageId} not found in DB fetch, blindly deleting.`);
        await db.deleteGiveaway(messageId);
    }
}

// Self-Destruct Sequence
export async function startSelfDestruct(client: Client, interaction: ButtonInteraction, messageId: string) {
    const guildId = interaction.guildId || 'es';
    // 1. Send Warning Embed
    const embed = new EmbedBuilder()
        .setTitle(await t(guildId, 'giveaways.warnTitle'))
        .setDescription(await t(guildId, 'giveaways.warnDesc'))
        .setColor(Colors.ERROR);

    await interaction.reply({
        embeds: [embed],
        flags: MessageFlags.Ephemeral
    });

    // 2. Wait 3 seconds (3000ms)
    setTimeout(async () => {
        try {
            console.log(`[SelfDestruct] Executing deletion for ${messageId}...`);
            await deleteAndCloseGiveaway(client, messageId);
            // Confirm deletion
            await interaction.editReply({
                content: await t(guildId, 'giveaways.deleted'),
                embeds: [] // Remove the warning embed
            }).catch(() => null);
        } catch (e) {
            console.error('[SelfDestruct] Failed:', e);
        }
    }, 3000);
}

export async function handleInteraction(client: Client, interaction: ButtonInteraction) {
    const { customId } = interaction;
    const guildId = interaction.guildId || 'es';

    if (customId === 'giveaway_join') {
        await joinGiveaway(interaction);
        return;
    }

    if (customId.startsWith('giveaway_force_end_') || customId.startsWith('giveaway_reroll_') || customId.startsWith('giveaway_close_panel_') || customId.startsWith('giveaway_list_')) {
        const msgId = customId.split('_').pop() as string;
        const giveaway = await db.getGiveaway(msgId);

        if (!giveaway) {
            return interaction.reply({ content: await t(guildId, 'giveaways.errDbNotFound'), flags: MessageFlags.Ephemeral });
        }

        const member = await interaction.guild?.members.fetch(interaction.user.id);
        if (giveaway.host_id !== interaction.user.id && !member?.permissions.has('Administrator')) {
            return interaction.reply({
                content: await t(guildId, 'giveaways.errNotHost'),
                flags: MessageFlags.Ephemeral
            });
        }

        if (customId.startsWith('giveaway_force_end_')) {
            await interaction.deferUpdate();
            await endGiveaway(client, msgId);
            await interaction.followUp({ content: await t(guildId, 'giveaways.successForceEnd'), flags: MessageFlags.Ephemeral });
        }
        else if (customId.startsWith('giveaway_reroll_')) {
            await interaction.deferUpdate();
            await endGiveaway(client, msgId, true);
            await interaction.followUp({ content: await t(guildId, 'giveaways.successReroll'), flags: MessageFlags.Ephemeral });
        }
        else if (customId.startsWith('giveaway_close_panel_')) {
            await startSelfDestruct(client, interaction, msgId);
        }
        else if (customId.startsWith('giveaway_list_')) {
            const parts = giveaway.participants || [];
            if (parts.length === 0) {
                return interaction.reply({ content: await t(guildId, 'giveaways.listEmpty'), flags: MessageFlags.Ephemeral });
            }
            
            // Límite de menciones para evitar texto muy grande
            const limit = Math.min(parts.length, 50);
            const userMentions = parts.slice(0, limit).map((id: string) => `<@${id}>`).join(', ');
            let text = await t(guildId, 'giveaways.listUsers', { count: parts.length, users: userMentions });
            
            if (parts.length > 50) {
                text += await t(guildId, 'giveaways.listMore', { count: parts.length - 50 });
            }

            return interaction.reply({ content: text, flags: MessageFlags.Ephemeral });
        }
    }
}

export default { startGiveaway, joinGiveaway, endGiveaway, initGiveawaySystem, stopGiveawaySystem, deleteAndCloseGiveaway, startSelfDestruct, handleInteraction };
