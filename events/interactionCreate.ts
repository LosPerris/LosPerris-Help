import { MessageFlags, Collection } from 'discord.js';
import ticketSystem from '../utils/tickets/ticketSystem';
import giveawaySystem from '../utils/giveaways/giveawaySystem';
import pollSystem from '../utils/polls/pollSystem';
import tempVoiceUI from '../utils/tempvoice/tempVoiceSystem';
import verificationSystem from '../utils/verification/verificationSystem';
import confessionSystem from '../utils/confessions/confessionSystem';
import embedBuilderSystem from '../utils/embeds/embedBuilderSystem';
import { handleConfigInteraction } from '../utils/configPanel';
import { t } from '../utils/i18n';
import { DashboardServer } from '../utils/dashboard_server';
import config from '../config/config';

export default {
    name: 'interactionCreate',
    async execute(client: any, interaction: any) {
        if (DashboardServer.instance && DashboardServer.instance.isMaintenance) {
            if (interaction.user.id !== config.OWNER_ID) {
                if (interaction.isRepliable()) {
                    return interaction.reply({ content: '🛠️ El bot se encuentra actualmente en mantenimiento temporal. Vuelve más tarde.', flags: MessageFlags.Ephemeral });
                }
                return;
            }
        }

        if (interaction.isChatInputCommand()) {
            if (DashboardServer.instance) {
                DashboardServer.instance.logDiscordCommand(interaction.user.username, interaction.commandName, interaction.guild?.name || 'MD');
            }
            
            const command = client.slashCommands.get(interaction.commandName);

            if (!command) {
                return interaction.reply({
                    content: await t(interaction.guildId, 'errors.commandNotFound'),
                    flags: MessageFlags.Ephemeral
                });
            }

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
                        content: await t(interaction.guildId, 'errors.cooldownCommand', { command: command.data.name, timestamp: expiredTimestamp }),
                        flags: MessageFlags.Ephemeral
                    });
                }
            }

            timestamps.set(interaction.user.id, now);
            setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount);

            try {
                await command.execute(interaction, client);
            } catch (error) {
                console.error(`Error executing slash command ${interaction.commandName}:`, error);

                const errorMessage = {
                    content: await t(interaction.guildId, 'errors.commandError'),
                    flags: MessageFlags.Ephemeral
                };

                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp(errorMessage);
                } else {
                    await interaction.reply(errorMessage);
                }
            }
        }

        else if (interaction.isButton()) {
            const { customId } = interaction;

            if (customId.startsWith('cfg:')) {
                await handleConfigInteraction(interaction);
                return;
            }
            else if (customId.startsWith('giveaway_')) {
                await giveawaySystem.handleInteraction(client, interaction);
            }
            else if (customId.startsWith('ticket_') || customId.startsWith('close_reason_') || customId.startsWith('confirm_')) {
                await ticketSystem.handleInteraction(interaction);
            }
            else if (customId.startsWith('poll_vote_')) {
                await pollSystem.handleInteraction(client, interaction);
            }
            else if (customId.startsWith('tempvoice_')) {
                await tempVoiceUI.handleInteraction(interaction);
            }
            else if (customId.startsWith('verify_')) {
                await verificationSystem.handleInteraction(interaction);
            }
            else if (customId.startsWith('embed_builder_')) {
                await embedBuilderSystem.handleInteraction(interaction);
            }
        }

        else if (interaction.isStringSelectMenu()) {
            if (interaction.customId.startsWith('cfg:')) {
                await handleConfigInteraction(interaction);
            }
            else if (interaction.customId.startsWith('embed_builder_')) {
                await embedBuilderSystem.handleInteraction(interaction);
            }
        }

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

        else if (interaction.isModalSubmit()) {
            if (interaction.customId.startsWith('cfg:')) {
                await handleConfigInteraction(interaction);
            }
            else if (interaction.customId.startsWith('tempvoice_modal_')) {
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
        
        else if (interaction.isUserSelectMenu()) {
            if (interaction.customId === 'ticket_invite_select') {
                await ticketSystem.handleInteraction(interaction);
            }
            else if (interaction.customId === 'tempvoice_kick_select') {
                await tempVoiceUI.handleInteraction(interaction as any);
            }
        }

        else if (interaction.isChannelSelectMenu()) {
            if (interaction.customId === 'embed_builder_select_channel') {
                await embedBuilderSystem.handleInteraction(interaction);
            }
        }
    }
};
