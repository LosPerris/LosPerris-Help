const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    AttachmentBuilder,
    MessageFlags,
    Collection
} = require('discord.js');
const { createCanvas } = require('@napi-rs/canvas');
const db = require('../../config/database');

// Temporary cache for captcha codes: Map<UserId, { code: string, expires: number }>
const captchaCache = new Collection();

/**
 * Generates a distored captcha image and code
 */
async function generateCaptcha() {
    const canvas = createCanvas(300, 100);
    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = '#232323';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Random Code
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I, 1, O, 0 to avoid confusion
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    // Add excessive noise (lines)
    for (let i = 0; i < 25; i++) {
        ctx.strokeStyle = `rgba(${Math.random() * 255}, ${Math.random() * 255}, ${Math.random() * 255}, 0.5)`;
        ctx.lineWidth = Math.random() * 3;
        ctx.beginPath();
        ctx.moveTo(Math.random() * canvas.width, Math.random() * canvas.height);
        ctx.lineTo(Math.random() * canvas.width, Math.random() * canvas.height);
        ctx.stroke();
    }

    // Draw Text with rotation and distortion
    ctx.font = 'bold 50px Sans';
    ctx.textBaseline = 'middle';
    const startX = 20;

    for (let i = 0; i < code.length; i++) {
        ctx.save();
        // Position
        const x = startX + (i * 45);
        const y = 50 + (Math.random() * 20 - 10);

        // Rotation
        const angle = (Math.random() * 0.5) - 0.25; // +/- 0.25 radians roughly
        ctx.translate(x, y);
        ctx.rotate(angle);

        ctx.fillStyle = '#ffffff';
        ctx.fillText(code[i], 0, 0);
        ctx.restore();
    }

    // Add dots noise
    for (let i = 0; i < 100; i++) {
        ctx.fillStyle = `rgba(${Math.random() * 255}, ${Math.random() * 255}, ${Math.random() * 255}, 0.8)`;
        ctx.beginPath();
        ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, Math.random() * 3, 0, Math.PI * 2);
        ctx.fill();
    }

    const buffer = await canvas.encode('png');
    return { buffer, code };
}

/**
 * Sends the verification panel (Command)
 */
async function setupVerification(interaction, channel, role) {
    const embed = new EmbedBuilder()
        .setTitle('🛡️ Verificación Requerida')
        .setDescription('Para acceder al servidor, por favor completa el captcha de seguridad.\nEsto ayuda a mantener el servidor libre de bots y spam.')
        .setColor('#2ecc71')
        .setFooter({ text: 'Sistema de Seguridad', iconURL: interaction.guild.iconURL() });

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`verify_start_${role.id}`)
                .setLabel('Verificarme')
                .setEmoji('🔐')
                .setStyle(ButtonStyle.Success)
        );

    await channel.send({ embeds: [embed], components: [row] });
    return interaction.editReply({ content: `✅ Panel de verificación enviado a ${channel}.` });
}

/**
 * Handles 'Verificarme' click -> Sends Captcha Image
 */
async function handleVerifyStart(interaction) {
    const roleId = interaction.customId.split('_')[2];

    // Check if user already has the role
    if (interaction.member.roles.cache.has(roleId)) {
        return interaction.reply({ content: '✅ Ya estás verificado.', flags: MessageFlags.Ephemeral });
    }

    const { buffer, code } = await generateCaptcha();

    // Store code in cache (expires in 5 mins)
    captchaCache.set(interaction.user.id, {
        code: code,
        roleId: roleId,
        expires: Date.now() + 5 * 60 * 1000
    });

    const attachment = new AttachmentBuilder(buffer, { name: 'captcha.png' });

    const embed = new EmbedBuilder()
        .setTitle('🧩 Resuelve el Captcha')
        .setDescription('Escribe el código que ves en la imagen (Ignora las líneas de ruido).')
        .setImage('attachment://captcha.png')
        .setColor('#FFA500');

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('verify_answer')
                .setLabel('Responder Captcha')
                .setStyle(ButtonStyle.Primary)
        );

    await interaction.reply({
        embeds: [embed],
        files: [attachment],
        components: [row],
        flags: MessageFlags.Ephemeral
    });
}

/**
 * Handles 'Responder' click -> Opens Modal
 */
async function handleVerifyAnswer(interaction) {
    const data = captchaCache.get(interaction.user.id);
    if (!data || Date.now() > data.expires) {
        return interaction.reply({ content: '❌ El captcha ha expirado. Por favor dale a "Verificarme" de nuevo.', flags: MessageFlags.Ephemeral });
    }

    const modal = new ModalBuilder()
        .setCustomId('verify_modal_submit')
        .setTitle('Verificación de Seguridad');

    const codeInput = new TextInputBuilder()
        .setCustomId('verify_code_input')
        .setLabel('Ingresa el código de la imagen')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Ej: A7B2X9')
        .setRequired(true)
        .setMinLength(6)
        .setMaxLength(6);

    const firstActionRow = new ActionRowBuilder().addComponents(codeInput);
    modal.addComponents(firstActionRow);

    await interaction.showModal(modal);
}

/**
 * Handles Modal Submit -> Validates Code
 */
async function handleVerifySubmit(interaction) {
    const inputCode = interaction.fields.getTextInputValue('verify_code_input').toUpperCase();
    const data = captchaCache.get(interaction.user.id);

    if (!data || Date.now() > data.expires) {
        return interaction.reply({ content: '❌ La sesión expiró. Intenta de nuevo.', flags: MessageFlags.Ephemeral });
    }

    if (inputCode === data.code) {
        // Success
        try {
            const role = interaction.guild.roles.cache.get(data.roleId);
            if (role) {
                await interaction.member.roles.add(role);
                captchaCache.delete(interaction.user.id); // Clear cache
                return interaction.reply({ content: `✅ **¡Verificado!** Has recibido el rol ${role.name}.`, flags: MessageFlags.Ephemeral });
            } else {
                return interaction.reply({ content: '❌ El rol de verificación no existe. Contacta a un admin.', flags: MessageFlags.Ephemeral });
            }
        } catch (err) {
            console.error(err);
            return interaction.reply({ content: '❌ Hubo un error al darte el rol. Revisa mis permisos.', flags: MessageFlags.Ephemeral });
        }
    } else {
        // Fail
        return interaction.reply({ content: '❌ Código incorrecto. Inténtalo de nuevo.', flags: MessageFlags.Ephemeral });
    }
}

/**
 * Main Handler Router
 */
async function handleInteraction(interaction) {
    if (interaction.isButton()) {
        if (interaction.customId.startsWith('verify_start_')) {
            await handleVerifyStart(interaction);
        } else if (interaction.customId === 'verify_answer') {
            await handleVerifyAnswer(interaction);
        }
    } else if (interaction.isModalSubmit()) {
        if (interaction.customId === 'verify_modal_submit') {
            await handleVerifySubmit(interaction);
        }
    }
}

module.exports = { setupVerification, handleInteraction };
