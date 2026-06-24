import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import config from '../../config/config';

export default {
    // Slash command data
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

        // Generate secure password
        const caracteres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=[]{}|;:,.<>?';
        let password = '';

        for (let i = 0; i < longitud; i++) {
            const randomIndex = Math.floor(Math.random() * caracteres.length);
            password += caracteres[randomIndex];
        }

        try {
            // Send password via DM
            const embedDM = new EmbedBuilder()
                .setTitle('🔐 Tu contraseña segura')
                .setDescription(`||\`\`\`${password}\`\`\`||\n*Selecciona y copia la contraseña.*`)
                .setColor(config.COLOR_GENERAL)
                .setFooter({ text: 'Mantén esta contraseña segura' });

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
