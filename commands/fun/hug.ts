import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import axios from 'axios';

export default {
    category: '🎉 Diversión',
    data: new SlashCommandBuilder()
        .setName('abrazo')
        .setDescription('🫂 Dale un cálido abrazo a otro usuario')
        .addUserOption(option => 
            option.setName('usuario')
                .setDescription('El usuario al que quieres abrazar')
                .setRequired(true)
        ),

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();

        const targetUser = interaction.options.getUser('usuario', true);

        if (targetUser.id === interaction.user.id) {
            return interaction.editReply({ content: 'Sé que a veces hace falta, ten un abrazo virtual de mi parte. 🫂' });
        }

        if (targetUser.id === interaction.client.user!.id) {
            return interaction.editReply({ content: '¡Aww, gracias por el abrazo! 💖' });
        }

        try {
            // Usamos otakugifs.xyz, una API rápida y confiable
            const response = await axios.get('https://api.otakugifs.xyz/gif?reaction=hug');
            const gifUrl = response.data.url;

            const mensajes = [
                `🫂 **${interaction.user}** le dio un fuerte abrazo a **${targetUser}**`,
                `🤗 **${interaction.user}** abrazó con mucho cariño a **${targetUser}**`,
                `💖 **${interaction.user}** saltó para darle un abrazo enorme a **${targetUser}**`,
                `✨ **${interaction.user}** le dio un abrazo reconfortante a **${targetUser}**`
            ];
            
            const mensajeAleatorio = mensajes[Math.floor(Math.random() * mensajes.length)];

            const embed = new EmbedBuilder()
                .setColor('#2ECC71') // Green/Friendly color
                .setDescription(mensajeAleatorio)
                .setImage(gifUrl)
                .setTimestamp();

            await interaction.editReply({ content: `${targetUser}`, embeds: [embed] });
        } catch (error) {
            console.error('Error al obtener gif de abrazo:', error);
            await interaction.editReply({ content: '❌ Hubo un error al intentar obtener el GIF. Inténtalo más tarde.' });
        }
    }
};
