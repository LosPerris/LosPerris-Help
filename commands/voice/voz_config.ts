import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';

export default {
    category: '🗣️ Voz',
    data: new SlashCommandBuilder()
        .setName('voz_config')
        .setDescription('🎙️ Configura el sistema automático de Texto a Voz')
        .addSubcommand(subcommand =>
            subcommand
                .setName('set')
                .setDescription('Elige tu voz personal para cuando el bot lea tus mensajes')
                .addStringOption(option => 
                    option.setName('locutor')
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
                .setName('set_canal_texto')
                .setDescription('🛡️ (Admins) Configura el canal de texto que el bot va a vigilar')
                .addChannelOption(option =>
                    option.setName('canal_texto')
                        .setDescription('El canal de texto a leer')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('set_canal_voz')
                .setDescription('🛡️ (Admins) Configura el canal de voz al que el bot se conectará')
                .addChannelOption(option =>
                    option.setName('canal_voz')
                        .setDescription('El canal de voz a conectar')
                        .addChannelTypes(ChannelType.GuildVoice)
                        .setRequired(true)
                )
        ),

    async execute(interaction: any) {
        if (interaction.options.getSubcommand() === 'set') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const voz = interaction.options.getString('locutor');
            
            await db.setUserData(interaction.user.id, interaction.guildId, 'tts_voice', voz);

            const embed = new EmbedBuilder()
                .setTitle('🗣️ Voz Guardada')
                .setDescription(`Tu voz personal ha sido configurada a \`${voz}\`.\nAhora el bot usará esta voz cada vez que lea tus mensajes.`)
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        } else if (interaction.options.getSubcommand() === 'set_canal_texto') {
            if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
                return interaction.reply({ content: '❌ Necesitas ser Administrador para usar esto.', ephemeral: true });
            }
            await interaction.deferReply();

            const canalTexto = interaction.options.getChannel('canal_texto');
            await db.setGuildConfig(interaction.guildId, 'tts_text_channel', canalTexto.id);

            const embed = new EmbedBuilder()
                .setTitle('⚙️ Canal de Texto Configurado')
                .setDescription(`El bot ahora vigilará y leerá todos los mensajes enviados en ${canalTexto}.`)
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        } else if (interaction.options.getSubcommand() === 'set_canal_voz') {
            if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
                return interaction.reply({ content: '❌ Necesitas ser Administrador para usar esto.', ephemeral: true });
            }
            await interaction.deferReply();

            const canalVoz = interaction.options.getChannel('canal_voz');
            await db.setGuildConfig(interaction.guildId, 'tts_voice_channel', canalVoz.id);

            const embed = new EmbedBuilder()
                .setTitle('⚙️ Canal de Voz Configurado')
                .setDescription(`El bot ahora se conectará automáticamente a ${canalVoz} cuando se active el TTS.`)
                .setColor(config.COLOR_GENERAL);
            
            await interaction.editReply({ embeds: [embed] });
        }
    }
};
