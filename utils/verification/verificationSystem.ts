import {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    Collection,
    ButtonInteraction,
    TextChannel,
    Role,
    CommandInteraction,
    MessageActionRowComponentBuilder,
    ColorResolvable
} from 'discord.js';
import { Colors } from '../colors';
import axios from 'axios';
import config from '../../config/config';
import db from '../../config/database';
import { t } from '../i18n';
import { resolveVerificationPanelText, resolveEmbedColor, EMBED_COLOR_DEFAULTS } from '../customMessages';
import {
    getMessageStyle,
    resolveStyleFooterText,
    resolveStyleImageUrl,
    withOptionalThumbnail,
} from '../embedStyle';

interface CaptchaSession {
    captchaId: string;
    roleId: string;
    removeRoleId?: string;
    createdAt: number;
}

const captchaSessions = new Collection<string, CaptchaSession>();

// Interval para cleanup
let verificationInterval: NodeJS.Timeout | null = null;

async function createSession(provider = 'cloudflare') {
    try {
        const color = config.COLOR_THEME.replace('#', '%23');
        const url = `https://api.cookie-api.com/api/security/captcha/create?captcha_provider=${provider}&font=Poppins&color=${color}`;

        const response = await axios.post(url, {}, {
            headers: { 'Authorization': config.API_COOKIE }
        });
        return response.data;
    } catch (error: any) {
        console.error('❌ [Cookie-API] Error al crear sesión:', error.response?.data || error.message);
        return null;
    }
}


async function checkStatus(captchaId: string) {
    try {
        const response = await axios.get(`https://api.cookie-api.com/api/security/captcha/get-captcha?captcha_id=${captchaId}`, {
            headers: { 'Authorization': config.API_COOKIE }
        });
        return response.data;
    } catch (error: any) {
        console.error('❌ [Cookie-API] Error al verificar estado:', error.response?.data || error.message);
        return null;
    }
}

async function deleteSession(captchaId: string) {
    try {
        await axios.delete(`https://api.cookie-api.com/api/security/captcha/delete?captcha_id=${captchaId}`, {
            headers: { 'Authorization': config.API_COOKIE }
        });
        return true;
    } catch (error: any) {
        console.error('❌ [Cookie-API] Error al borrar sesión:', error.response?.data || error.message);
        return false;
    }
}

export async function setupVerification(interaction: CommandInteraction, channel: TextChannel, role: Role, provider: string, removeRoleId?: string) {
    if (!interaction.guild) return;
    const guildId = interaction.guildId || 'es';

    const panelText = await resolveVerificationPanelText(guildId);
    const style = await getMessageStyle(guildId, 'verification');
    const panelColor = await resolveEmbedColor(guildId, 'verification_color', EMBED_COLOR_DEFAULTS.verification_color);
    const iconUrl = interaction.guild.iconURL({ forceStatic: false });
    const imageUrl = await resolveStyleImageUrl(guildId, 'verification');
    const footerText = await resolveStyleFooterText(
        guildId,
        'verification',
        await t(guildId, 'verification.footerReq', {
            provider: provider === 'cloudflare' ? 'Cloudflare' : 'Google',
        })
    );

    const safeRemoveId = removeRoleId || 'none';
    const row = new ActionRowBuilder<MessageActionRowComponentBuilder>()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`verify_start_${role.id}_${provider}_${safeRemoveId}`)
                .setLabel(await t(guildId, 'verification.btnVerify'))
                .setEmoji('🔐')
                .setStyle(ButtonStyle.Primary)
        );

    const payload = !style.asEmbed
        ? {
            content: [
                panelText.title ? `**${panelText.title}**` : '',
                panelText.description || '',
                style.footerText && footerText ? `_${footerText}_` : '',
            ].filter(Boolean).join('\n').slice(0, 2000),
            components: [row],
            embeds: [],
        }
        : {
            content: null,
            components: [row],
            embeds: [(() => {
                const embed = new EmbedBuilder()
                    .setTitle(panelText.title)
                    .setDescription(panelText.description)
                    .setColor(panelColor as ColorResolvable);
                if (style.footerText || style.footerIcon) {
                    embed.setFooter({
                        text: style.footerText ? footerText : '\u200b',
                        iconURL: style.footerIcon ? iconUrl || undefined : undefined,
                    });
                }
                withOptionalThumbnail(embed, iconUrl, style.thumbnail);
                if (imageUrl) embed.setImage(imageUrl);
                return embed;
            })()],
        };

    const savedId = await db.getGuildConfig(guildId, 'verification_message_id');
    const existing = typeof savedId === 'string' && /^\d{17,20}$/.test(savedId)
        ? await channel.messages.fetch(savedId).catch(() => null)
        : null;
    const edited = existing ? await existing.edit(payload).catch(() => null) : null;
    const msg = edited || await channel.send({ ...payload, content: payload.content ?? undefined });

    await db.setGuildConfig(guildId, 'verification_channel', channel.id);
    await db.setGuildConfig(guildId, 'verification_role', role.id);
    await db.setGuildConfig(guildId, 'verification_provider', provider);
    await db.setGuildConfig(guildId, 'verification_remove_role', removeRoleId || null);
    await db.setGuildConfig(guildId, 'verification_message_id', msg.id);

    return interaction.editReply({ content: await t(guildId, 'verification.successSetup', { channel: channel.toString() }) });
}

async function handleVerifyStart(interaction: ButtonInteraction) {
    const args = interaction.customId.split('_');
    const roleId = args[2];
    const provider = args[3] || 'cloudflare';
    const removeRoleId = args[4] !== 'none' ? args[4] : undefined;
    const guildId = interaction.guildId || 'es';

    const member = interaction.member as any;
    if (member && member.roles.cache.has(roleId)) {
        return interaction.reply({ content: await t(guildId, 'verification.alreadyVerified'), flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const oldSession = captchaSessions.get(interaction.user.id);
    if (oldSession) {
        await deleteSession(oldSession.captchaId);
    }

    const session = await createSession(provider);
    if (!session || !session.success) {
        return interaction.editReply({ content: await t(guildId, 'verification.errLinkGen') });
    }

    captchaSessions.set(interaction.user.id, {
        captchaId: session.captcha_id,
        roleId: roleId,
        removeRoleId: removeRoleId,
        createdAt: Date.now()
    });

    const embed = new EmbedBuilder()
        .setTitle(await t(guildId, 'verification.stepTitle'))
        .setThumbnail(interaction.guild?.iconURL({ forceStatic: false }) || null)
        .setDescription(await t(guildId, 'verification.stepDesc'))
        .setColor(config.COLOR_THEME as ColorResolvable);

    const row = new ActionRowBuilder<MessageActionRowComponentBuilder>()
        .addComponents(
            new ButtonBuilder()
                .setLabel(await t(guildId, 'verification.btnGo'))
                .setURL(session.url)
                .setStyle(ButtonStyle.Link),
            new ButtonBuilder()
                .setCustomId('verify_check_btn')
                .setLabel(await t(guildId, 'verification.btnDone'))
                .setStyle(ButtonStyle.Success)
        );

    await interaction.editReply({ embeds: [embed], components: [row] });
}

async function handleVerifyCheck(interaction: ButtonInteraction) {
    const session = captchaSessions.get(interaction.user.id);
    const guildId = interaction.guildId || 'es';
    if (!session) {
        return interaction.reply({ content: await t(guildId, 'verification.errNoSession'), flags: MessageFlags.Ephemeral });
    }

    await interaction.deferUpdate();

    const result = await checkStatus(session.captchaId);

    if (result && result.success && result.solved === 'YES') {
        const role = interaction.guild?.roles.cache.get(session.roleId);
        const member = interaction.member as any;

        if (role && member) {
            try {
                // Dar rol
                await member.roles.add(role);
                
                // Quitar rol opcional
                if (session.removeRoleId) {
                    const removeRole = interaction.guild?.roles.cache.get(session.removeRoleId);
                    if (removeRole && member.roles.cache.has(removeRole.id)) {
                        await member.roles.remove(removeRole).catch(() => null);
                    }
                }

                // Limpiar
                captchaSessions.delete(interaction.user.id);
                await deleteSession(session.captchaId).catch(() => null);

                // Enviar Log
                const logChannelId = await db.getGuildConfig(interaction.guild!.id, 'modlogs_channel');
                if (logChannelId) {
                    const logChannel = interaction.guild!.channels.cache.get(logChannelId) as TextChannel;
                    if (logChannel) {
                        const logEmbed = new EmbedBuilder()
                            .setTitle(await t(guildId, 'verification.logTitle'))
                            .setDescription(await t(guildId, 'verification.logDesc', { user: interaction.user.toString(), id: interaction.user.id }))
                            .addFields({ name: await t(guildId, 'verification.logRole'), value: `<@&${role.id}>` })
                            .setColor(Colors.SUCCESS)
                            .setTimestamp();
                        logChannel.send({ embeds: [logEmbed] }).catch(() => null);
                    }
                }

                // DM Bienvenida
                const dmEmbed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'verification.dmTitle', { guild: interaction.guild!.name }))
                    .setDescription(await t(guildId, 'verification.dmDesc'))
                    .setColor(config.COLOR_THEME as ColorResolvable)
                    .setThumbnail(interaction.guild!.iconURL({ forceStatic: false }) || null);
                await interaction.user.send({ embeds: [dmEmbed] }).catch(() => null);

                // UI Respuesta
                const successEmbed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'verification.successTitle'))
                    .setDescription(await t(guildId, 'verification.successDesc', { role: role.name }))
                    .setThumbnail(interaction.guild?.iconURL({ forceStatic: false }) || null)
                    .setColor(config.COLOR_THEME as ColorResolvable);

                return interaction.editReply({ embeds: [successEmbed], components: [] });
            } catch (err: any) {
                console.error(`❌ [Discord] Error al asignar rol "${role.name}" a ${interaction.user.tag}:`, err.message);
                return interaction.editReply({ content: await t(guildId, 'verification.errAssign'), embeds: [], components: [] });
            }
        } else {
            return interaction.editReply({ content: await t(guildId, 'verification.errRoleGone'), embeds: [], components: [] });
        }
    } else {
        return interaction.followUp({ content: await t(guildId, 'verification.errNotSolved'), flags: MessageFlags.Ephemeral });
    }
}


export async function handleInteraction(interaction: any) {
    if (interaction.isButton()) {
        if (interaction.customId.startsWith('verify_start_')) {
            await handleVerifyStart(interaction);
        } else if (interaction.customId === 'verify_check_btn') {
            await handleVerifyCheck(interaction);
        }
    }
}

// Garbage Collector: Borra sesiones de captcha que llevan +15 minutos sin resolverse
export function initVerificationSystem() {
    console.log('🛡️ Sistema de Verificación Inicializado');
    verificationInterval = setInterval(() => {
        const now = Date.now();
        let deleted = 0;

        for (const [userId, session] of captchaSessions.entries()) {
            if (now - session.createdAt > config.CAPTCHA_SESSION_TTL) {
                deleteSession(session.captchaId).catch((e) => console.error('Error limpiando sesión:', e));
                captchaSessions.delete(userId);
                deleted++;
            }
        }
        
        if (deleted > 0) {
            console.log(`🧹 [Verificación] Limpiadas ${deleted} sesiones expiradas de la memoria.`);
        }
    }, config.VERIFICATION_CLEANUP_INTERVAL);
}

// Cleanup function para detener interval
export const stopVerificationSystem = () => {
    if (verificationInterval) {
        clearInterval(verificationInterval);
        verificationInterval = null;
    }
    captchaSessions.clear();
    console.log('🛡️ Sistema de Verificación detenido');
};

export default { setupVerification, handleInteraction, initVerificationSystem, stopVerificationSystem };
