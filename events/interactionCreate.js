const { Events, MessageFlags } = require('discord.js');
const ticketSystem = require('../utils/tickets/ticketSystem');
const giveawaySystem = require('../utils/giveaways/giveawaySystem');
const pollSystem = require('../utils/pollSystem');
const db = require('../config/database');
const tempVoiceUI = require('../utils/tempVoiceUI');
const verificationSystem = require('../utils/verification/verificationSystem');

// Helper to load config from Supabase
async function getTicketConfig(guildId, id) {
    const configStr = await db.getGuildConfig(guildId, `ticket_config_${id}`);
    if (!configStr) return null;
    try {
        return JSON.parse(configStr);
    } catch (e) {
        console.error('Error parsing ticket config:', e);
        return null;
    }
}

module.exports = {
    name: 'interactionCreate',
    async execute(interaction, client) {
        // Handle slash commands
        if (interaction.isChatInputCommand()) {
            const command = client.slashCommands.get(interaction.commandName);

            if (!command) {
                return interaction.reply({
                    content: '❌ Este comando no existe.',
                    flags: MessageFlags.Ephemeral
                });
            }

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

            // Route to Ticket System
            else if (customId.startsWith('ticket_') || customId.startsWith('close_reason_') || customId.startsWith('confirm_')) {
                if (customId.startsWith('ticket_')) {
                    await ticketSystem.handleInteraction(interaction);
                }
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
                const confessionSystem = require('../utils/confessionSystem');
                await confessionSystem.handleModal(interaction);
            }
        }
    }
};
