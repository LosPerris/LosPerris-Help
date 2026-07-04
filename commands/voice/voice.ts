import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';

export default {
    category: '🗣️ TTS',
    _data: slashDesc(
        new SlashCommandBuilder()
            .setName('tts')
            .addSubcommand(subcommand =>
                slashSubDesc(
                    slashSubName(subcommand.setName('voice'), 'tts', 'voice'),
                    'tts', 'voice'
                )
                .addStringOption(option =>
                    slashSubOpt(
                        option.setName('voice')
                            .setRequired(true)
                            .addChoices(
                                { name: '👩 Dalia (México)', value: 'es-MX-DaliaNeural' },
                                { name: '👨 Jorge (México)', value: 'es-MX-JorgeNeural' },
                                { name: '👩 Elvira (España)', value: 'es-ES-ElviraNeural' },
                                { name: '👨 Alvaro (España)', value: 'es-ES-AlvaroNeural' },
                                { name: '👩 Paloma (USA Hispano)', value: 'es-US-PalomaNeural' },
                                { name: '👨 Alonso (USA Hispano)', value: 'es-US-AlonsoNeural' }
                            ),
                        'tts', 'voice', 'voice'
                    )
                )
        )
        .addSubcommand(subcommand =>
            slashSubDesc(
                slashSubName(subcommand.setName('nickname'), 'tts', 'nickname'),
                'tts', 'nickname'
            )
            .addStringOption(option =>
                slashSubOpt(
                    option.setName('nickname')
                        .setRequired(false)
                        .setMaxLength(32),
                    'tts', 'nickname', 'nickname'
                )
            )
        ),
        'tts'
    ),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';

        if (interaction.options.getSubcommand() === 'voice') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const voice = interaction.options.getString('voice');
            
            await db.setUserData(interaction.user.id, interaction.guildId, 'tts_voice', voice);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.voice.voiceSet'))
                .setDescription(await t(guildId, 'commands.voice.voiceSetDesc', { voice }))
                .setColor(Colors.SUCCESS);
            
            await interaction.editReply({ embeds: [embed] });
        } else if (interaction.options.getSubcommand() === 'nickname') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const nickname = interaction.options.getString('nickname');
            
            if (nickname) {
                await db.setUserData(interaction.user.id, interaction.guildId, 'tts_alias', nickname);

                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.voice.nicknameSet'))
                    .setDescription(await t(guildId, 'commands.voice.nicknameSetDesc', { nickname }))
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
