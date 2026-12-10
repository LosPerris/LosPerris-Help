import { replyUseDashboard } from './dashboardLink';

/** Old Discord config panels redirect to the web dashboard. */
export async function showConfigPanel(interaction: any) {
    return replyUseDashboard(interaction);
}

export async function handleConfigInteraction(interaction: any) {
    const customId: string = interaction.customId;
    if (!customId.startsWith('cfg:')) return false;

    try {
        if (typeof interaction.update === 'function' && !interaction.replied && !interaction.deferred) {
            await interaction.update({ content: null, embeds: [], components: [] });
        }
    } catch {
        /* panel may already be gone */
    }

    await replyUseDashboard(interaction);
    return true;
}

export async function buildSettingsListEmbed() {
    return null;
}
