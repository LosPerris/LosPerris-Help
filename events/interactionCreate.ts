import { Events, MessageFlags, Interaction, Collection } from 'discord.js';
import ticketSystem from '../utils/tickets/ticketSystem';
import giveawaySystem from '../utils/giveaways/giveawaySystem';
import pollSystem from '../utils/polls/pollSystem';
import db from '../config/database';
import tempVoiceUI from '../utils/tempvoice/tempVoiceSystem';
import verificationSystem from '../utils/verification/verificationSystem';
import confessionSystem from '../utils/confessions/confessionSystem';
import embedBuilderSystem from '../utils/embeds/embedBuilderSystem';

// Helper to load config from Supabase
async function getTicketConfig(guildId: string, id: string) {
    const configStr = await db.getGuildConfig(guildId, `ticket_config_${id}`);
    if (!configStr) return null;
    try {
        return JSON.parse(configStr);
    } catch (e) {
        console.error('Error parsing ticket config:', e);
        return null;
    }
}

export default {
    name: 'interactionCreate',
    async execute(interaction: any, client: any) {
        // Handle slash commands
        if (interaction.isChatInputCommand()) {
            const command = client.slashCommands.get(interaction.commandName);

            if (!command) {
                return interaction.reply({
                    content: '❌ Este comando no existe.',
                    flags: MessageFlags.Ephemeral
                });
            }

            // --- Cooldown Logic ---
            const { cooldowns } = client;
            if (!cooldowns.has(command.data.name)) {
                cooldowns.set(command.data.name, new Collection());
            }

            const now = Date.now();
            const timestamps = cooldowns.get(command.data.name);
            const defaultCooldownDuration = 3;
            const cooldownAmount = (command.cooldown ?? defaultCooldownDuration) * 1000;

            if (timestamps.has(interaction.user.id)) {
                const expirationTime = timestamps.get(interaction.user.id) + cooldownAmount;

                if (now < expirationTime) {
                    const expiredTimestamp = Math.round(expirationTime / 1000);
                    return interaction.reply({
                        content: `⏳ Por favor espera, estás en cooldown para el comando \`${command.data.name}\`. Podrás usarlo de nuevo <t:${expiredTimestamp}:R>.`,
                        flags: MessageFlags.Ephemeral
                    });
                }
            }

            timestamps.set(interaction.user.id, now);
            setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount);
            // ---------------------

            try {
                await command.execute(interaction, client);
            } catch (error) {
                console.error(`Error executing slash command ${interaction.commandName}:`, error);

                const errorMessage = {
                    content: '❌ Hubo un error al ejecutar este comando.',
                    flags: MessageFlags.Ephemeral
                };

                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp(errorMessage);
                } else {
                    await interaction.reply(errorMessage);
                }
            }
        }

        // Handle button interactions
        else if (interaction.isButton()) {
            const { customId } = interaction;

            // Route to Giveaway System
            if (customId.startsWith('giveaway_')) {
                await giveawaySystem.handleInteraction(client, interaction);
            }

            // Route to Ticket System (includes create, close, confirm and reason buttons)
            else if (customId.startsWith('ticket_') || customId.startsWith('close_reason_') || customId.startsWith('confirm_')) {
                await ticketSystem.handleInteraction(interaction);
            }

            // Route to Poll System
            else if (customId.startsWith('poll_vote_')) {
                await pollSystem.handleInteraction(client, interaction);
            }

            // Route to Temp Voice
            else if (customId.startsWith('tempvoice_')) {
                await tempVoiceUI.handleInteraction(interaction);
            }

            // Route to Verification
            else if (customId.startsWith('verify_')) {
                await verificationSystem.handleInteraction(interaction);
            }

            // Route to Embed Builder
            else if (customId.startsWith('embed_builder_')) {
                await embedBuilderSystem.handleInteraction(interaction);
            }
        }

        // Handle autocomplete interactions
        else if (interaction.isAutocomplete()) {
            const command = client.slashCommands.get(interaction.commandName);

            if (!command) {
                console.error(`No command matching ${interaction.commandName} found.`);
                return;
            }

            try {
                await command.autocomplete(interaction);
            } catch (error) {
                console.error(error);
            }
        }

        // Handle Modal Submits
        else if (interaction.isModalSubmit()) {
            if (interaction.customId.startsWith('tempvoice_modal_')) {
                await tempVoiceUI.handleModal(interaction);
            }
            else if (interaction.customId.startsWith('confesion_modal_')) {
                await confessionSystem.handleModal(interaction);
            }
            else if (interaction.customId.startsWith('ticket_modal_')) {
                await ticketSystem.handleInteraction(interaction);
            }
            else if (interaction.customId.startsWith('embed_builder_modal_')) {
                await embedBuilderSystem.handleInteraction(interaction);
            }
        }
        
        // Handle Select Menus
        else if (interaction.isUserSelectMenu()) {
            if (interaction.customId === 'ticket_invite_select') {
                await ticketSystem.handleInteraction(interaction);
            }
            else if (interaction.customId === 'tempvoice_kick_select') {
                await tempVoiceUI.handleInteraction(interaction as any);
            }
        }

        // Handle Channel Select Menus
        else if (interaction.isChannelSelectMenu()) {
            if (interaction.customId === 'embed_builder_select_channel') {
                await embedBuilderSystem.handleInteraction(interaction);
            }
        }
    }
};
