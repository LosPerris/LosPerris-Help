const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    Collection
} = require('discord.js');
const axios = require('axios');
const config = require('../../config/config');
const captchaSessions = new Collection();

async function createSession(provider = 'cloudflare') {
    try {
        const color = config.COLOR_THEME.replace('#', '%23');
        const url = `https://api.cookie-api.com/api/security/captcha/create?captcha_provider=${provider}&font=Poppins&color=${color}`;

        const response = await axios.post(url, {}, {
            headers: { 'Authorization': config.API_COOKIE }
        });
        return response.data;
    } catch (error) {
        console.error('❌ [Cookie-API] Error al crear sesión:', error.response?.data || error.message);
        return null;
    }
}


async function checkStatus(captchaId) {
    try {
        const response = await axios.get(`https://api.cookie-api.com/api/security/captcha/get-captcha?captcha_id=${captchaId}`, {
            headers: { 'Authorization': config.API_COOKIE }
        });
        return response.data;
    } catch (error) {
        console.error('❌ [Cookie-API] Error al verificar estado:', error.response?.data || error.message);
        return null;
    }
}

async function deleteSession(captchaId) {
    try {
        await axios.delete(`https://api.cookie-api.com/api/security/captcha/delete?captcha_id=${captchaId}`, {
            headers: { 'Authorization': config.API_COOKIE }
        });
        return true;
    } catch (error) {
        console.error('❌ [Cookie-API] Error al borrar sesión:', error.response?.data || error.message);
        return false;
    }
}

async function setupVerification(interaction, channel, role, provider) {
    const embed = new EmbedBuilder()
        .setTitle('🛡️ Verificación Requerida')
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
        .setDescription('Para acceder al servidor completo, por favor completa la verificación de seguridad haciendo clic en el botón de abajo.')
        .setColor(config.COLOR_THEME)
        .setFooter({ text: `Protección por ${provider === 'cloudflare' ? 'Cloudflare' : 'Google'}` });

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`verify_start_${role.id}_${provider}`)
                .setLabel('Verificarme')
                .setEmoji('🔐')
                .setStyle(ButtonStyle.Primary)
        );

    await channel.send({ embeds: [embed], components: [row] });
    return interaction.editReply({ content: `✅ Panel de verificación enviado a ${channel}.` });
}

async function handleVerifyStart(interaction) {
    const args = interaction.customId.split('_');
    const roleId = args[2];
    const provider = args[3] || 'cloudflare';

    if (interaction.member.roles.cache.has(roleId)) {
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
        createdAt: Date.now()
    });

    const embed = new EmbedBuilder()
        .setTitle('🔗 Paso de Verificación')
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
        .setDescription('Haz clic en el botón "Ir a Verificación" para completar el captcha en tu navegador.\n\nUna vez completado, regresa aquí y pulsa el botón **"Ya me verifiqué"**.')
        .setColor(config.COLOR_THEME);

    const row = new ActionRowBuilder()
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

async function handleVerifyCheck(interaction) {
    const session = captchaSessions.get(interaction.user.id);
    if (!session) {
        return interaction.reply({ content: '❌ No tienes una sesión activa. Pulsa "Verificarme" de nuevo.', flags: MessageFlags.Ephemeral });
    }

    await interaction.deferUpdate();

    const result = await checkStatus(session.captchaId);

    if (result && result.success && result.solved === 'YES') {
        const role = interaction.guild.roles.cache.get(session.roleId);
        if (role) {
            try {
                await interaction.member.roles.add(role);
                captchaSessions.delete(interaction.user.id);
                await deleteSession(session.captchaId);

                const successEmbed = new EmbedBuilder()
                    .setTitle('✅ Verificación Completada')
                    .setDescription(`¡Has sido verificado con éxito! Ya tienes el rol **${role.name}**.\nYa puedes cerrar este mensaje.`)
                    .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
                    .setColor(config.COLOR_THEME);

                return interaction.editReply({ embeds: [successEmbed], components: [] });
            } catch (err) {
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


async function handleInteraction(interaction) {
    if (interaction.isButton()) {
        if (interaction.customId.startsWith('verify_start_')) {
            await handleVerifyStart(interaction);
        } else if (interaction.customId === 'verify_check_btn') {
            await handleVerifyCheck(interaction);
        }
    }
}

module.exports = { setupVerification, handleInteraction };
