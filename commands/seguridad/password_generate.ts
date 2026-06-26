import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('generar_password')
        .setDescription('🔐 Genera una contraseña segura')
        .addIntegerOption(option =>
            option.setName('longitud')
                .setDescription('Longitud de la contraseña (6 a 32 caracteres)')
                .setRequired(false)
                .addChoices(
                    { name: '6', value: 6 },
                    { name: '8', value: 8 },
                    { name: '12', value: 12 },
                    { name: '16', value: 16 },
                    { name: '24', value: 24 },
                    { name: '32', value: 32 }
                )),

    // Slash command execution
    async execute(interaction: any, client: any) {
        const longitud = interaction.options.getInteger('longitud') || 16;

        // Generar una contraseña criptográficamente segura
        const { randomInt } = require('crypto');
        
        const uppers = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const lowers = 'abcdefghijklmnopqrstuvwxyz';
        const numbers = '0123456789';
        const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
        const allChars = uppers + lowers + numbers + symbols;

        let passwordArray = [];

        // Garantizar al menos un carácter de cada tipo
        passwordArray.push(uppers[randomInt(0, uppers.length)]);
        passwordArray.push(lowers[randomInt(0, lowers.length)]);
        passwordArray.push(numbers[randomInt(0, numbers.length)]);
        passwordArray.push(symbols[randomInt(0, symbols.length)]);

        // Rellenar el resto con caracteres aleatorios
        for (let i = 4; i < longitud; i++) {
            passwordArray.push(allChars[randomInt(0, allChars.length)]);
        }

        // Mezclar el arreglo de forma segura para evitar patrones
        for (let i = passwordArray.length - 1; i > 0; i--) {
            const j = randomInt(0, i + 1);
            [passwordArray[i], passwordArray[j]] = [passwordArray[j], passwordArray[i]];
        }

        const password = passwordArray.join('');

        try {
            let nivel = '🔴 Débil (Fácil de romper)';
            if (longitud >= 16) nivel = '🛡️ Invulnerable (Nivel militar)';
            else if (longitud >= 12) nivel = '🟢 Fuerte (Muy segura)';
            else if (longitud >= 8) nivel = '🟡 Moderada (Buena para uso general)';

            // Enviar contraseña por mensaje privado
            const embedDM = new EmbedBuilder()
                .setTitle('🔐 Tu nueva contraseña segura')
                .setDescription(`Se ha generado exitosamente una contraseña de **${longitud} caracteres**.\n\n**Nivel de Seguridad:** ${nivel}\n\n||\`\`\`${password}\`\`\`||\n\n💡 *Tip: Para copiarla más fácil desde un celular, toca la caja negra para revelarla y luego mantén presionado el texto.*`)
                .setColor(config.COLOR_GENERAL)
                .setFooter({ text: 'Mantén esta contraseña en un lugar seguro y privado.' });

            await interaction.user.send({ embeds: [embedDM] });

            const embedConfirm = new EmbedBuilder()
                .setDescription('📩 Te envié la contraseña por mensaje directo.')
                .setColor(config.COLOR_GENERAL);

            return interaction.reply({ embeds: [embedConfirm], flags: MessageFlags.Ephemeral });

        } catch (error: any) {
            console.error('Error sending password DM:', error);

            const embed = new EmbedBuilder()
                .setTitle('❌ Error')
                .setDescription('No pude enviarte un mensaje directo. Asegúrate de tener los DMs habilitados.')
                .setColor(0xFF0000);

            return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    },

    category: '🔐 Seguridad'
};
