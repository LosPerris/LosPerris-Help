import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import { sendModLog } from '../../utils/logger';

// Función conversora de tiempo
function parseTime(input: any) {
    const regex = /^(\d+)(s|m|h|d)$/;
    const match = input.match(regex);
    if (!match) return null;

    const value = parseInt(match[1]);
    const unit = match[2];

    if (unit === 's') return value * 1000;
    if (unit === 'm') return value * 60 * 1000;
    if (unit === 'h') return value * 60 * 60 * 1000;
    if (unit === 'd') return value * 24 * 60 * 60 * 1000;
    return null;
}

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('🔇 Aísla a un usuario para evitar que hable o interactúe')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a aislar')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('duracion')
                .setDescription('Duración del aislamiento (ej: 10m, 1h, 1d)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo del aislamiento')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Verificación de Permisos
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Permiso denegado')
                .setDescription('Necesitas permisos para aislar miembros.')
                .setColor(0xFF0000);

            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply({ embeds: [embed] });
            }
        }

        let usuario;
        let duracionInput;
        let motivo;
        let user;

        // Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario');
            duracionInput = interaction.options.getString('duracion');
            motivo = interaction.options.getString('motivo') || 'Sin motivo especificado';
            user = interaction.user;

            await interaction.deferReply({ flags: MessageFlags.Ephemeral });

            if (!usuario) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ No se encontró al usuario en el servidor.').setColor(0xFF0000);
                return interaction.editReply({ embeds: [errorEmbed], content: null });
            }

            const msDuration = parseTime(duracionInput);
            if (!msDuration) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Formato de duración inválido. Usa formatos como: `10m`, `1h`, `1d`.').setColor(0xFF0000);
                return interaction.editReply({ embeds: [errorEmbed], content: null });
            }

            // No se puede aislar a administradores
            if (!usuario.moderatable) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ No tengo permisos para aislar a este usuario. Revisa la jerarquía de roles.').setColor(0xFF0000);
                return interaction.editReply({ embeds: [errorEmbed], content: null });
            }

            try {
                await usuario.timeout(msDuration, motivo);

                const embed = new EmbedBuilder()
                    .setTitle('🔇 Usuario Aislado')
                    .setDescription(`**${usuario.user.tag}** ha sido aislado.\n**Duración:** ${duracionInput}\n**Motivo:** ${motivo}`)
                    .setColor(0xFFA500)
                    .setFooter({ text: `Acción ejecutada por ${user.tag}` });

                // Intentar enviar mensaje directo
                try {
                    await usuario.send({
                        embeds: [
                            new EmbedBuilder()
                                .setTitle('🔇 Has sido aislado')
                                .setDescription(`Has sido puesto en timeout en **${interaction.guild.name}**.`)
                                .addFields(
                                    { name: 'Duración', value: duracionInput, inline: true },
                                    { name: 'Motivo', value: motivo, inline: true }
                                )
                                .setColor(0xFFA500)
                        ]
                    });
                } catch (dmErr) {
                    // Ignorar error si tiene DMs bloqueados
                }

                await interaction.editReply({ embeds: [embed] });
                // Enviar también al canal público para que los usuarios vean
                await interaction.channel.send({ embeds: [embed] });

                const logEmbed = new EmbedBuilder()
                    .setTitle('🔇 Aislamiento (Timeout)')
                    .setColor(0xFFA500)
                    .addFields(
                        { name: 'Usuario', value: `${usuario.user.tag} (<@${usuario.id}>)`, inline: true },
                        { name: 'Moderador', value: `${user.tag} (<@${user.id}>)`, inline: true },
                        { name: 'Duración', value: duracionInput, inline: true },
                        { name: 'Motivo', value: motivo, inline: false }
                    )
                    .setTimestamp();
                await sendModLog(interaction.client, interaction.guild.id, logEmbed);

            } catch (error: any) {
                console.error('Error in timeout command:', error);
                const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al intentar aislar a este usuario.').setColor(0xFF0000);
                await interaction.editReply({ embeds: [errorEmbed], content: null });
            }
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            
            usuario = message.mentions.members.first();
            duracionInput = prefixArgs[1];
            motivo = prefixArgs.slice(2).join(' ') || 'Sin motivo especificado';
            user = message.author;

            if (!usuario || !duracionInput) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Uso correcto: `' + config.PREFIX + 'timeout @usuario <duracion> [motivo]’').setColor(0xFF0000);
                return message.reply({ embeds: [errorEmbed] });
            }

            const msDuration = parseTime(duracionInput);
            if (!msDuration) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Formato de duración inválido. Usa formatos como: `10m`, `1h`, `1d`.').setColor(0xFF0000);
                return message.reply({ embeds: [errorEmbed] });
            }

            if (!usuario.moderatable) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ No tengo permisos para aislar a este usuario. Revisa la jerarquía de roles.').setColor(0xFF0000);
                return message.reply({ embeds: [errorEmbed] });
            }

            try {
                await usuario.timeout(msDuration, motivo);

                const embed = new EmbedBuilder()
                    .setTitle('🔇 Usuario Aislado')
                    .setDescription(`**${usuario.user.tag}** ha sido aislado.\n**Duración:** ${duracionInput}\n**Motivo:** ${motivo}`)
                    .setColor(0xFFA500)
                    .setFooter({ text: `Acción ejecutada por ${user.tag}` });

                try {
                    await usuario.send({
                        embeds: [
                            new EmbedBuilder()
                                .setTitle('🔇 Has sido aislado')
                                .setDescription(`Has sido puesto en timeout en **${message.guild.name}**.`)
                                .addFields(
                                    { name: 'Duración', value: duracionInput, inline: true },
                                    { name: 'Motivo', value: motivo, inline: true }
                                )
                                .setColor(0xFFA500)
                        ]
                    });
                } catch (dmErr) {}

                await message.channel.send({ embeds: [embed] });

                const logEmbed = new EmbedBuilder()
                    .setTitle('🔇 Aislamiento (Timeout)')
                    .setColor(0xFFA500)
                    .addFields(
                        { name: 'Usuario', value: `${usuario.user.tag} (<@${usuario.id}>)`, inline: true },
                        { name: 'Moderador', value: `${user.tag} (<@${user.id}>)`, inline: true },
                        { name: 'Duración', value: duracionInput, inline: true },
                        { name: 'Motivo', value: motivo, inline: false }
                    )
                    .setTimestamp();
                await sendModLog(message.client, message.guild.id, logEmbed);

            } catch (error: any) {
                console.error('Error in timeout command:', error);
                const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al intentar aislar a este usuario.').setColor(0xFF0000);
                await message.reply({ embeds: [errorEmbed] });
            }
        }
    },

    // Metadatos del comando de prefijo
    name: 'timeout',
    description: '🔇 Aísla a un usuario para evitar que hable o interactúe',
    category: '🛡️ Moderación'
};
