import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

export default {
    category: '🗣️ Voz',
    data: new SlashCommandBuilder()
        .setName('voz')
        .setDescription('🎙️ Configura tu perfil personal de Texto a Voz')
        .addSubcommand(subcommand =>
            subcommand
                .setName('locutor')
                .setDescription('Elige tu voz personal para cuando el bot lea tus mensajes')
                .addStringOption(option => 
                    option.setName('voz')
                        .setDescription('Elige la voz')
                        .setRequired(true)
                        .addChoices(
                            { name: '👩 Dalia (México)', value: 'es-MX-DaliaNeural' },
                            { name: '👨 Jorge (México)', value: 'es-MX-JorgeNeural' },
                            { name: '👩 Elvira (España)', value: 'es-ES-ElviraNeural' },
                            { name: '👨 Alvaro (España)', value: 'es-ES-AlvaroNeural' },
                            { name: '👩 Paloma (USA Hispano)', value: 'es-US-PalomaNeural' },
                            { name: '👨 Alonso (USA Hispano)', value: 'es-US-AlonsoNeural' }
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('apodo')
                .setDescription('🏷️ Configura un apodo personalizado para que el bot diga tu nombre en voz alta')
                .addStringOption(option => 
                    option.setName('apodo')
                        .setDescription('El nombre que quieres (ej: Marcus). Déjalo vacío para borrarlo.')
                        .setRequired(false)
                        .setMaxLength(32)
                )
        ),

    async execute(interaction: any) {
        if (interaction.options.getSubcommand() === 'locutor') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const voz = interaction.options.getString('voz');
            
            await db.setUserData(interaction.user.id, interaction.guildId, 'tts_voice', voz);

            const embed = new EmbedBuilder()
                .setTitle('🗣️ Voz Guardada')
                .setDescription(`Tu voz personal ha sido configurada a \`${voz}\`.\nAhora el bot usará esta voz cada vez que lea tus mensajes.`)
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        } else if (interaction.options.getSubcommand() === 'apodo') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const apodo = interaction.options.getString('apodo');
            
            if (apodo) {
                await db.setUserData(interaction.user.id, interaction.guildId, 'tts_alias', apodo);

                const embed = new EmbedBuilder()
                    .setTitle('🏷️ Apodo Guardado')
                    .setDescription(`Tu apodo para el bot de voz ha sido guardado.\nAhora, cuando hables, el bot dirá:\n🗣️ **"${apodo} dice, ..."**`)
                    .setColor(config.COLOR_GENERAL);
                
                await interaction.editReply({ embeds: [embed] });
            } else {
                await db.setUserData(interaction.user.id, interaction.guildId, 'tts_alias', '');

                const embed = new EmbedBuilder()
                    .setTitle('🗑️ Apodo Eliminado')
                    .setDescription('Tu apodo personalizado ha sido eliminado.\nEl bot volverá a llamarte por tu nombre de Discord.')
                    .setColor(config.COLOR_GENERAL);
                
                await interaction.editReply({ embeds: [embed] });
            }
        }
    }
};
