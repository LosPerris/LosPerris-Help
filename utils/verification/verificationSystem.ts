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
    MessageActionRowComponentBuilder
} from 'discord.js';
import axios from 'axios';
import config from '../../config/config';
import db from '../../config/database';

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

    const embed = new EmbedBuilder()
        .setTitle('🛡️ Verificación Requerida')
        .setThumbnail(interaction.guild.iconURL({ forceStatic: false }))
        .setDescription('Para acceder al servidor completo, por favor completa la verificación de seguridad haciendo clic en el botón de abajo.')
        .setColor(config.COLOR_THEME as any)
        .setFooter({ text: `Protección por ${provider === 'cloudflare' ? 'Cloudflare' : 'Google'}` });

    const safeRemoveId = removeRoleId || 'none';
    const row = new ActionRowBuilder<MessageActionRowComponentBuilder>()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`verify_start_${role.id}_${provider}_${safeRemoveId}`)
                .setLabel('Verificarme')
                .setEmoji('🔐')
                .setStyle(ButtonStyle.Primary)
        );

    await channel.send({ embeds: [embed], components: [row] });
    return interaction.editReply({ content: `✅ Panel de verificación enviado a ${channel}.` });
}

async function handleVerifyStart(interaction: ButtonInteraction) {
    const args = interaction.customId.split('_');
    const roleId = args[2];
    const provider = args[3] || 'cloudflare';
    const removeRoleId = args[4] !== 'none' ? args[4] : undefined;

    const member = interaction.member as any;
    if (member && member.roles.cache.has(roleId)) {
        return interaction.reply({ content: '✅ Ya estás verificado.', flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const oldSession = captchaSessions.get(interaction.user.id);
    if (oldSession) {
        await deleteSession(oldSession.captchaId);
    }

    const session = await createSession(provider);
    if (!session || !session.success) {
        return interaction.editReply({ content: '❌ Hubo un error al generar el enlace de verificación. Inténtalo más tarde.' });
    }

    captchaSessions.set(interaction.user.id, {
        captchaId: session.captcha_id,
        roleId: roleId,
        removeRoleId: removeRoleId,
        createdAt: Date.now()
    });

    const embed = new EmbedBuilder()
        .setTitle('🔗 Paso de Verificación')
        .setThumbnail(interaction.guild?.iconURL({ forceStatic: false }) || null)
        .setDescription('Haz clic en el botón "Ir a Verificación" para completar el captcha en tu navegador.\n\nUna vez completado, regresa aquí y pulsa el botón **"Ya me verifiqué"**.')
        .setColor(config.COLOR_THEME as any);

    const row = new ActionRowBuilder<MessageActionRowComponentBuilder>()
        .addComponents(
            new ButtonBuilder()
                .setLabel('Ir a Verificación')
                .setURL(session.url)
                .setStyle(ButtonStyle.Link),
            new ButtonBuilder()
                .setCustomId('verify_check_btn')
                .setLabel('Ya me verifiqué')
                .setStyle(ButtonStyle.Success)
        );

    await interaction.editReply({ embeds: [embed], components: [row] });
}

async function handleVerifyCheck(interaction: ButtonInteraction) {
    const session = captchaSessions.get(interaction.user.id);
    if (!session) {
        return interaction.reply({ content: '❌ No tienes una sesión activa. Pulsa "Verificarme" de nuevo.', flags: MessageFlags.Ephemeral });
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
                            .setTitle('🛡️ Nuevo Usuario Verificado')
                            .setDescription(`El usuario ${interaction.user} (\`${interaction.user.id}\`) ha completado el CAPTCHA exitosamente.`)
                            .addFields({ name: 'Rol Asignado', value: `<@&${role.id}>` })
                            .setColor(0x00FF00)
                            .setTimestamp();
                        logChannel.send({ embeds: [logEmbed] }).catch(() => null);
                    }
                }

                // DM Bienvenida
                const dmEmbed = new EmbedBuilder()
                    .setTitle(`¡Bienvenido a ${interaction.guild!.name}! 🎉`)
                    .setDescription(`Has completado la verificación de seguridad exitosamente y ya tienes acceso al servidor. ¡Esperamos que disfrutes tu estancia!`)
                    .setColor(config.COLOR_THEME as any)
                    .setThumbnail(interaction.guild!.iconURL({ forceStatic: false }) || null);
                await interaction.user.send({ embeds: [dmEmbed] }).catch(() => null);

                // UI Respuesta
                const successEmbed = new EmbedBuilder()
                    .setTitle('✅ Verificación Completada')
                    .setDescription(`¡Has sido verificado con éxito! Ya tienes el rol **${role.name}**.\nYa puedes cerrar este mensaje.`)
                    .setThumbnail(interaction.guild?.iconURL({ forceStatic: false }) || null)
                    .setColor(config.COLOR_THEME as any);

                return interaction.editReply({ embeds: [successEmbed], components: [] });
            } catch (err: any) {
                console.error(`❌ [Discord] Error al asignar rol "${role.name}" a ${interaction.user.tag}:`, err.message);
                return interaction.editReply({ content: '❌ Error al asignar el rol. Revisa mis permisos (jerarquía y permisos de Admin).', embeds: [], components: [] });
            }
        } else {
            return interaction.editReply({ content: '❌ El rol configurado ya no existe.', embeds: [], components: [] });
        }
    } else {
        return interaction.followUp({ content: '❌ Todavía no has completado la verificación o el captcha expiró. Inténtalo de nuevo.', flags: MessageFlags.Ephemeral });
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
