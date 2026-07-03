import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';

export default {
    category: '🗣️ TTS',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('tts_admin')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addSubcommand(subcommand =>
                slashSubDesc(
                    slashSubName(subcommand.setName('text'), 'tts_admin', 'text'),
                    'tts_admin', 'text'
                )
                .addChannelOption(option =>
                    slashSubOpt(
                        option.setName('channel')
                            .addChannelTypes(ChannelType.GuildText)
                            .setRequired(true),
                        'tts_admin', 'text', 'channel'
                    )
                )
        )
        .addSubcommand(subcommand =>
            slashSubDesc(
                slashSubName(subcommand.setName('voice'), 'tts_admin', 'voice'),
                'tts_admin', 'voice'
            )
            .addChannelOption(option =>
                slashSubOpt(
                    option.setName('channel')
                        .addChannelTypes(ChannelType.GuildVoice)
                        .setRequired(true),
                    'tts_admin', 'voice', 'channel'
                )
            )
        ),
        'tts_admin'
    ),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';

        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: await t(guildId, 'common.onlyAdmin'), flags: MessageFlags.Ephemeral });
        }
        await interaction.deferReply();

        if (interaction.options.getSubcommand() === 'text') {
            const textChannel = interaction.options.getChannel('channel');
            await db.setGuildConfig(interaction.guildId, 'tts_text_channel', textChannel.id);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.voice_admin.textChannelSet'))
                .setDescription(await t(guildId, 'commands.voice_admin.textChannelConfigured', { channel: textChannel.toString() }))
                .setColor(Colors.SUCCESS);
            
            await interaction.editReply({ embeds: [embed] });
        } else if (interaction.options.getSubcommand() === 'voice') {
            const voiceChannel = interaction.options.getChannel('channel');
            await db.setGuildConfig(interaction.guildId, 'tts_voice_channel', voiceChannel.id);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.voice_admin.voiceChannelSet'))
                .setDescription(await t(guildId, 'commands.voice_admin.voiceChannelConfigured', { channel: voiceChannel.toString() }))
                .setColor(Colors.SUCCESS);
            
            await interaction.editReply({ embeds: [embed] });
        }
    }
};
