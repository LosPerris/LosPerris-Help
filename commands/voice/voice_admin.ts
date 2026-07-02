import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { t } from '../../utils/i18n';
import { Colors } from '../../utils/colors';

export default {
    category: '🗣️ Voz',
    data: new SlashCommandBuilder()
        .setName('voz_admin')
        .setDescription('🛡️ Configuración administrativa del sistema de Texto a Voz')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('canal_texto')
                .setDescription('Configura el canal de texto que el bot va a vigilar')
                .addChannelOption(option =>
                    option.setName('canal')
                        .setDescription('El canal de texto a leer')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('canal_voz')
                .setDescription('Configura el canal de voz al que el bot se conectará')
                .addChannelOption(option =>
                    option.setName('canal')
                        .setDescription('El canal de voz a conectar')
                        .addChannelTypes(ChannelType.GuildVoice)
                        .setRequired(true)
                )
        ),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';

        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: await t(guildId, 'common.onlyAdmin'), flags: MessageFlags.Ephemeral });
        }
        await interaction.deferReply();

        if (interaction.options.getSubcommand() === 'canal_texto') {
            const canalTexto = interaction.options.getChannel('canal');
            await db.setGuildConfig(interaction.guildId, 'tts_text_channel', canalTexto.id);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.voice_admin.textChannelSet'))
                .setDescription(await t(guildId, 'commands.voice_admin.textChannelConfigured', { channel: canalTexto.toString() }))
                .setColor(Colors.SUCCESS);
            
            await interaction.editReply({ embeds: [embed] });
        } else if (interaction.options.getSubcommand() === 'canal_voz') {
            const canalVoz = interaction.options.getChannel('canal');
            await db.setGuildConfig(interaction.guildId, 'tts_voice_channel', canalVoz.id);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.voice_admin.voiceChannelSet'))
                .setDescription(await t(guildId, 'commands.voice_admin.voiceChannelConfigured', { channel: canalVoz.toString() }))
                .setColor(Colors.SUCCESS);
            
            await interaction.editReply({ embeds: [embed] });
        }
    }
};
