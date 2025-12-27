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

// Cache to store userId -> captchaId mapping
const captchaSessions = new Collection();

/**
 * Creates a verification session using Cookie-API
 */
async function createSession() {
    try {
        const response = await axios.post('https://api.cookie-api.com/api/security/captcha/create?captcha_provider=cloudflare', {}, {
            headers: { 'Authorization': config.API_COOKIE }
        });
        return response.data; // { status: true, captcha_id: "...", url: "..." }
    } catch (error) {
        console.error('Cookie-API Create Error:', error.response?.data || error.message);
        return null;
    }
}

/**
 * Checks verification status
 */
async function checkStatus(captchaId) {
    try {
        const response = await axios.get(`https://api.cookie-api.com/api/security/captcha/get-captcha?captcha_id=${captchaId}`, {
            headers: { 'Authorization': config.API_COOKIE }
        });
        return response.data; // { status: true, data: { ... verified: true/false ... } }
    } catch (error) {
        console.error('Cookie-API Status Error:', error.response?.data || error.message);
        return null;
    }
}

/**
 * Sends the setup panel
 */
async function setupVerification(interaction, channel, role) {
    const embed = new EmbedBuilder()
        .setTitle('🛡️ Verificación Requerida')
        .setDescription('Para acceder al servidor completo, por favor completa la verificación de seguridad haciendo clic en el botón de abajo.')
        .setColor('#5865F2')
        .setFooter({ text: 'Protección contra bots' });

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`verify_start_${role.id}`)
                .setLabel('Verificarme')
                .setEmoji('🔐')
                .setStyle(ButtonStyle.Primary)
        );

    await channel.send({ embeds: [embed], components: [row] });
    return interaction.editReply({ content: `✅ Panel de verificación enviado a ${channel}.` });
}

/**
 * Handles "Verificarme" button -> Sends link
 */
async function handleVerifyStart(interaction) {
    const roleId = interaction.customId.split('_')[2];

    if (interaction.member.roles.cache.has(roleId)) {
        return interaction.reply({ content: '✅ Ya estás verificado.', flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const session = await createSession();
    if (!session || !session.status) {
        return interaction.editReply({ content: '❌ Hubo un error al generar el enlace de verificación. Inténtalo más tarde.' });
    }

    captchaSessions.set(interaction.user.id, {
        captchaId: session.captcha_id,
        roleId: roleId
    });

    const embed = new EmbedBuilder()
        .setTitle('🔗 Paso de Verificación')
        .setDescription('Haz clic en el botón "Ir a Verificación" para completar el captcha en tu navegador.\n\nUna vez completado, regresa aquí y pulsa el botón **"Ya me verifiqué"**.')
        .setColor('#FFA500');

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

/**
 * Handles "Ya me verifiqué" button -> Checks API
 */
async function handleVerifyCheck(interaction) {
    const session = captchaSessions.get(interaction.user.id);
    if (!session) {
        return interaction.reply({ content: '❌ No tienes una sesión activa. Pulsa "Verificarme" de nuevo.', flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const result = await checkStatus(session.captchaId);

    if (result && result.status && result.data && result.data.verified) {
        const role = interaction.guild.roles.cache.get(session.roleId);
        if (role) {
            try {
                await interaction.member.roles.add(role);
                captchaSessions.delete(interaction.user.id);
                return interaction.editReply({ content: `✅ **¡Verificado correctamente!** Has recibido el rol **${role.name}**.` });
            } catch (err) {
                return interaction.editReply({ content: '❌ Error al asignar el rol. Revisa mis permisos.' });
            }
        } else {
            return interaction.editReply({ content: '❌ El rol configurado ya no existe.' });
        }
    } else {
        return interaction.editReply({ content: '❌ Todavía no has completado la verificación o el captcha expiró. Inténtalo de nuevo.' });
    }
}

/**
 * Router
 */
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
