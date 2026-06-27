import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import axios from 'axios';

export default {
    category: '🎉 Diversión',
    data: new SlashCommandBuilder()
        .setName('beso')
        .setDescription('💋 Dale un dulce beso a otro usuario')
        .addUserOption(option => 
            option.setName('usuario')
                .setDescription('El usuario al que quieres besar')
                .setRequired(true)
        ),

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();

        const targetUser = interaction.options.getUser('usuario', true);

        if (targetUser.id === interaction.user.id) {
            return interaction.editReply({ content: 'No puedes besarte a ti mismo... Bueno, supongo que sí, pero es un poco triste.' });
        }

        if (targetUser.id === interaction.client.user!.id) {
            return interaction.editReply({ content: '¡O-oye! Yo solo soy un bot... 😳' });
        }

        try {
            // Usamos otakugifs.xyz, una API rápida y confiable
            const response = await axios.get('https://api.otakugifs.xyz/gif?reaction=kiss');
            const gifUrl = response.data.url;

            const mensajes = [
                `💖 **${interaction.user}** le dio un tierno beso a **${targetUser}**`,
                `💋 **${interaction.user}** besó apasionadamente a **${targetUser}**`,
                `💕 **${interaction.user}** le plantó un beso enorme a **${targetUser}**`,
                `✨ **${interaction.user}** le dio un besito a **${targetUser}**`
            ];
            
            const mensajeAleatorio = mensajes[Math.floor(Math.random() * mensajes.length)];

            const embed = new EmbedBuilder()
                .setColor('#FF69B4') // Pink
                .setDescription(mensajeAleatorio)
                .setImage(gifUrl)
                .setTimestamp();

            await interaction.editReply({ content: `${targetUser}`, embeds: [embed] });
        } catch (error) {
            console.error('Error al obtener gif de beso:', error);
            await interaction.editReply({ content: '❌ Hubo un error al intentar obtener el GIF. Inténtalo más tarde.' });
        }
    }
};
