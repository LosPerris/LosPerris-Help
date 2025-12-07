const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../../config/config');

module.exports = {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('analizar_archivo')
        .setDescription('🔍 Analiza un archivo adjunto para verificar su seguridad')
        .addAttachmentOption(option =>
            option.setName('archivo')
                .setDescription('Archivo a analizar')
                .setRequired(true)),

    // Slash command execution
    async execute(interaction, client) {
        const archivo = interaction.options.getAttachment('archivo');

        // File analysis
        const warnings = [];
        const info = [];

        // Check file size (warn if > 10MB)
        const sizeMB = (archivo.size / (1024 * 1024)).toFixed(2);
        info.push(`📦 Tamaño: ${sizeMB} MB`);

        if (archivo.size > 10 * 1024 * 1024) {
            warnings.push('⚠️ Archivo grande (>10MB) - Verifica antes de descargar');
        }

        // Check file extension
        const extension = archivo.name.split('.').pop().toLowerCase();
        info.push(`📄 Extensión: .${extension}`);

        const dangerousExtensions = ['exe', 'bat', 'cmd', 'com', 'pif', 'scr', 'vbs', 'js', 'jar', 'msi', 'dll'];
        const suspiciousExtensions = ['zip', 'rar', '7z', 'tar', 'gz', 'apk'];

        if (dangerousExtensions.includes(extension)) {
            warnings.push('🚨 Extensión peligrosa - Puede ejecutar código malicioso');
        } else if (suspiciousExtensions.includes(extension)) {
            warnings.push('⚠️ Archivo comprimido - Verifica el contenido antes de extraer');
        }

        // Check for double extensions
        const nameParts = archivo.name.split('.');
        if (nameParts.length > 2) {
            warnings.push('⚠️ Múltiples extensiones - Posible intento de ocultar tipo real');
        }

        // Check content type
        info.push(`🏷️ Tipo MIME: ${archivo.contentType || 'Desconocido'}`);

        // Create embed
        const embed = new EmbedBuilder()
            .setTitle('🔍 Análisis de Archivo')
            .setDescription(`**Archivo:** ${archivo.name}`)
            .setColor(warnings.length > 0 ? 0xFFA500 : 0x00FF00)
            .setTimestamp();

        if (info.length > 0) {
            embed.addFields({
                name: 'ℹ️ Información',
                value: info.join('\n'),
                inline: false
            });
        }

        if (warnings.length > 0) {
            embed.addFields({
                name: '⚠️ Advertencias',
                value: warnings.join('\n'),
                inline: false
            });
            embed.addFields({
                name: '💡 Recomendación',
                value: 'Ten precaución con este archivo. No lo ejecutes si no confías en la fuente.',
                inline: false
            });
        } else {
            embed.addFields({
                name: '✅ Análisis básico',
                value: 'No se detectaron señales obvias de peligro, pero siempre verifica archivos de fuentes desconocidas.',
                inline: false
            });
        }

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    },

    category: '🔐 Seguridad'
};
