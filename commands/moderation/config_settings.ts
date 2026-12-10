import { replyUseDashboard } from '../../utils/dashboardLink';

/** Settings live in the web dashboard. Kept so old imports keep working. */
export async function executeWarnConfig(interaction: any) {
    return replyUseDashboard(interaction, 'warn');
}

export async function executeBanConfig(interaction: any) {
    return replyUseDashboard(interaction, 'moderation');
}

export async function executeKickConfig(interaction: any) {
    return replyUseDashboard(interaction, 'moderation');
}

export async function executeTimeoutConfig(interaction: any) {
    return replyUseDashboard(interaction, 'moderation');
}

export async function executeUnwarnConfig(interaction: any) {
    return replyUseDashboard(interaction, 'warn');
}

export async function executeUnbanConfig(interaction: any) {
    return replyUseDashboard(interaction, 'moderation');
}

export async function executeAntispamConfig(interaction: any) {
    return replyUseDashboard(interaction, 'antispam');
}
