import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';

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
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('⏱️ Aísla (timeout) a un usuario temporalmente')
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

    async execute(interactionOrMessage: any, ...args: any[]) {
        const member = Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let duracionInput;
        let motivo;
        let user;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getMember('usuario');
            duracionInput = interactionOrMessage.options.getString('duracion');
            motivo = interactionOrMessage.options.getString('motivo') || 'Sin motivo especificado';
            user = interactionOrMessage.user;

            await interactionOrMessage.deferReply({ flags: MessageFlags.Ephemeral });

            if (!usuario) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ No se encontró al usuario en el servidor.').setColor(Colors.ERROR);
                return interactionOrMessage.editReply({ embeds: [errorEmbed], content: null });
            }

            const msDuration = parseTime(duracionInput);
            if (!msDuration) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Formato de duración inválido. Usa formatos como: `10m`, `1h`, `1d`.').setColor(Colors.ERROR);
                return interactionOrMessage.editReply({ embeds: [errorEmbed], content: null });
            }

            if (!usuario.moderatable) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ No tengo permisos para aislar a este usuario. Revisa la jerarquía de roles.').setColor(Colors.ERROR);
                return interactionOrMessage.editReply({ embeds: [errorEmbed], content: null });
            }

            try {
                await usuario.timeout(msDuration, motivo);

                const embed = new EmbedBuilder()
                    .setTitle('🔇 Usuario Aislado')
                    .setDescription(`**${usuario.user.tag}** ha sido aislado.\n**Duración:** ${duracionInput}\n**Motivo:** ${motivo}`)
                    .setColor(Colors.WARNING)
                    .setFooter({ text: `Acción ejecutada por ${user.tag}` });

                try {
                    await usuario.send({
                        embeds: [
                            new EmbedBuilder()
                                .setTitle('🔇 Has sido aislado')
                                .setDescription(`Has sido puesto en timeout en **${interactionOrMessage.guild.name}**.`)
                                .addFields(
                                    { name: 'Duración', value: duracionInput, inline: true },
                                    { name: 'Motivo', value: motivo, inline: true }
                                )
                                .setColor(Colors.WARNING)
                        ]
                    });
                } catch (e) {
                    console.error('Error sending timeout DM:', e);
                }

                await interactionOrMessage.editReply({ embeds: [embed] });
                await interactionOrMessage.channel.send({ embeds: [embed] });

                const logEmbed = new EmbedBuilder()
                    .setTitle('🔇 Aislamiento (Timeout)')
                    .setColor(Colors.MODERATION)
                    .addFields(
                        { name: 'Usuario', value: `${usuario.user.tag} (<@${usuario.id}>)`, inline: true },
                        { name: 'Moderador', value: `${user.tag} (<@${user.id}>)`, inline: true },
                        { name: 'Duración', value: duracionInput, inline: true },
                        { name: 'Motivo', value: motivo, inline: false }
                    )
                    .setTimestamp();
                await sendModLog(interactionOrMessage.client, interactionOrMessage.guild.id, logEmbed);

            } catch (error: any) {
                console.error('Error in timeout command:', error);
                const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al intentar aislar a este usuario.').setColor(Colors.ERROR);
                await interactionOrMessage.editReply({ embeds: [errorEmbed], content: null });
            }
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            
            usuario = message.mentions.members.first();
            duracionInput = prefixArgs[1];
            motivo = prefixArgs.slice(2).join(' ') || 'Sin motivo especificado';
            user = message.author;

            if (!usuario || !duracionInput) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Uso correcto: `' + config.PREFIX + 'timeout @usuario <duracion> [motivo]').setColor(Colors.ERROR);
                return message.reply({ embeds: [errorEmbed] });
            }

            const msDuration = parseTime(duracionInput);
            if (!msDuration) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ Formato de duración inválido. Usa formatos como: `10m`, `1h`, `1d`.').setColor(Colors.ERROR);
                return message.reply({ embeds: [errorEmbed] });
            }

            if (!usuario.moderatable) {
                const errorEmbed = new EmbedBuilder().setDescription('❌ No tengo permisos para aislar a este usuario. Revisa la jerarquía de roles.').setColor(Colors.ERROR);
                return message.reply({ embeds: [errorEmbed] });
            }

            try {
                await usuario.timeout(msDuration, motivo);

                const embed = new EmbedBuilder()
                    .setTitle('🔇 Usuario Aislado')
                    .setDescription(`**${usuario.user.tag}** ha sido aislado.\n**Duración:** ${duracionInput}\n**Motivo:** ${motivo}`)
                    .setColor(Colors.WARNING)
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
                                .setColor(Colors.WARNING)
                        ]
                    });
                } catch (e) {
                    console.error('Error sending timeout DM:', e);
                }

                await message.channel.send({ embeds: [embed] });

                const logEmbed = new EmbedBuilder()
                    .setTitle('🔇 Aislamiento (Timeout)')
                    .setColor(Colors.MODERATION)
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
                const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error al intentar aislar a este usuario.').setColor(Colors.ERROR);
                await message.reply({ embeds: [errorEmbed] });
            }
        }
    },

    name: 'timeout',
    description: '🔇 Aísla a un usuario para evitar que hable o interactúe',
    category: '🛡️ Moderación'
};
