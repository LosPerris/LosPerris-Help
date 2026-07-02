import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';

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
        const guildId = interaction.guildId || 'es';

        if (interaction.options.getSubcommand() === 'locutor') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const voz = interaction.options.getString('voz');
            
            await db.setUserData(interaction.user.id, interaction.guildId, 'tts_voice', voz);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.voice.voiceSet'))
                .setDescription(await t(guildId, 'commands.voice.voiceSetDesc', { voice: voz }))
                .setColor(Colors.SUCCESS);
            
            await interaction.editReply({ embeds: [embed] });
        } else if (interaction.options.getSubcommand() === 'apodo') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const apodo = interaction.options.getString('apodo');
            
            if (apodo) {
                await db.setUserData(interaction.user.id, interaction.guildId, 'tts_alias', apodo);

                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.voice.nicknameSet'))
                    .setDescription(await t(guildId, 'commands.voice.nicknameSetDesc', { nickname: apodo }))
                    .setColor(Colors.SUCCESS);
                
                await interaction.editReply({ embeds: [embed] });
            } else {
                await db.setUserData(interaction.user.id, interaction.guildId, 'tts_alias', '');

                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.voice.nicknameRemoved'))
                    .setDescription(await t(guildId, 'commands.voice.nicknameRemovedDesc'))
                    .setColor(Colors.WARNING);
                
                await interaction.editReply({ embeds: [embed] });
            }
        }
    }
};
