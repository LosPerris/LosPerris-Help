import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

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
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: '❌ Necesitas ser Administrador para usar esto.', flags: MessageFlags.Ephemeral });
        }
        await interaction.deferReply();

        if (interaction.options.getSubcommand() === 'canal_texto') {
            const canalTexto = interaction.options.getChannel('canal');
            await db.setGuildConfig(interaction.guildId, 'tts_text_channel', canalTexto.id);

            const embed = new EmbedBuilder()
                .setTitle('⚙️ Canal de Texto Configurado')
                .setDescription(`El bot ahora vigilará y leerá todos los mensajes enviados en ${canalTexto}.`)
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        } else if (interaction.options.getSubcommand() === 'canal_voz') {
            const canalVoz = interaction.options.getChannel('canal');
            await db.setGuildConfig(interaction.guildId, 'tts_voice_channel', canalVoz.id);

            const embed = new EmbedBuilder()
                .setTitle('⚙️ Canal de Voz Configurado')
                .setDescription(`El bot ahora se conectará automáticamente a ${canalVoz} cuando se active el TTS.`)
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        }
    }
};
