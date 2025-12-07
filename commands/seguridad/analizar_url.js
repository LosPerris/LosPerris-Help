const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../../config/config');

module.exports = {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('analizar_url')
        .setDescription('🔍 Analiza una URL para verificar su seguridad')
        .addStringOption(option =>
            option.setName('url')
                .setDescription('URL a analizar')
                .setRequired(true)),

    // Slash command execution
    async execute(interaction, client) {
        const url = interaction.options.getString('url');

        // Basic URL validation
        let isValid = false;
        try {
            new URL(url);
            isValid = true;
        } catch (error) {
            isValid = false;
        }

        if (!isValid) {
            const embed = new EmbedBuilder()
                .setTitle('❌ URL inválida')
                .setDescription('La URL proporcionada no es válida.')
                .setColor(0xFF0000);

            return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }

        // Basic security checks
        const warnings = [];
        const urlLower = url.toLowerCase();

        // Check for suspicious patterns
        if (urlLower.includes('bit.ly') || urlLower.includes('tinyurl') || urlLower.includes('t.co')) {
            warnings.push('⚠️ URL acortada - Puede ocultar el destino real');
        }

        if (!urlLower.startsWith('https://')) {
            warnings.push('⚠️ No usa HTTPS - La conexión no es segura');
        }

        if (urlLower.includes('@')) {
            warnings.push('🚨 Contiene @ - Posible intento de phishing');
        }

        if (/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(url)) {
            warnings.push('⚠️ Usa dirección IP - Sitios legítimos suelen usar dominios');
        }

        const suspiciousKeywords = ['login', 'verify', 'account', 'secure', 'update', 'confirm', 'password'];
        const hasSuspiciousKeywords = suspiciousKeywords.some(keyword => urlLower.includes(keyword));
        if (hasSuspiciousKeywords) {
            warnings.push('⚠️ Contiene palabras sospechosas - Posible phishing');
        }

        // Create embed
        const embed = new EmbedBuilder()
            .setTitle('🔍 Análisis de URL')
            .setDescription(`**URL:** ${url}`)
            .setColor(warnings.length > 0 ? 0xFFA500 : 0x00FF00)
            .setTimestamp();

        if (warnings.length > 0) {
            embed.addFields({
                name: '⚠️ Advertencias encontradas',
                value: warnings.join('\n'),
                inline: false
            });
            embed.addFields({
                name: '💡 Recomendación',
                value: 'Ten precaución al visitar esta URL. Verifica que sea legítima antes de ingresar información personal.',
                inline: false
            });
        } else {
            embed.addFields({
                name: '✅ Análisis básico',
                value: 'No se detectaron señales obvias de peligro, pero siempre verifica la autenticidad del sitio.',
                inline: false
            });
        }

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    },

    category: '🔐 Seguridad'
};
