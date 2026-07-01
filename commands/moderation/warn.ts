import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';

export default {
    data: new SlashCommandBuilder()
        .setName('warn_add')
        .setDescription('⚠️ Advierte a un usuario por romper una regla')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a advertir')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo de la advertencia')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    async execute(interactionOrMessage: any, ...args: any[]) {
        // Verificación de permisos
        const member = Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        let usuario;
        let motivo;
        let author;
        let guild;

        if (interactionOrMessage.isChatInputCommand?.()) {
            usuario = interactionOrMessage.options.getMember('usuario');
            motivo = interactionOrMessage.options.getString('motivo') || 'Sin motivo';
            author = interactionOrMessage.user;
            guild = interactionOrMessage.guild;
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply({ embeds: [Permissions.noPermissionEmbed('Debes mencionar a un usuario para advertir.')] });
            }
            motivo = prefixArgs.slice(1).join(' ') || 'Sin motivo';
            author = message.author;
            guild = message.guild;
        }

        // No advertirse a sí mismo
        if (usuario.id === author.id) {
            return interactionOrMessage.isChatInputCommand?.() 
                ? interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed('No puedes advertirte a ti mismo.')], flags: MessageFlags.Ephemeral })
                : interactionOrMessage.reply({ embeds: [Permissions.noPermissionEmbed('No puedes advertirte a ti mismo.')] });
        }

        // Jerarquía
        if (!Permissions.checkHierarchy(interactionOrMessage, usuario, guild)) return;

        try {
            await db.addWarning(usuario.id, guild.id, author.id, motivo);
            const warnings = await db.getWarnings(usuario.id, guild.id);
            const count = warnings.length;

            const embedPublico = new EmbedBuilder()
                .setTitle('⚠️ Advertencia emitida')
                .setDescription(`${usuario} ha sido advertido.\nMotivo: \`${motivo}\`\nTotal de warns: \`${count}\``)
                .setThumbnail(usuario.displayAvatarURL())
                .setFooter({ text: `Moderador: ${author.tag}`, iconURL: author.displayAvatarURL() })
                .setColor(0xFFA500);

            if (interactionOrMessage.isChatInputCommand?.()) {
                await interactionOrMessage.reply({ embeds: [embedPublico], flags: MessageFlags.Ephemeral });
            } else {
                interactionOrMessage.reply({ embeds: [embedPublico] });
            }

            // DM privado
            const embedPrivado = new EmbedBuilder()
                .setTitle('⚠️ Has sido averti')
                .setDescription(`Has recibido una advertencia en **${guild.name}**.`)
                .setThumbnail(guild.iconURL())
                .addFields(
                    { name: 'Motivo', value: motivo, inline: false },
                    { name: 'Total de advertencias', value: count.toString(), inline: false }
                )
                .setFooter({ text: 'Evita seguir incumpliendo las normas.' })
                .setColor(0xFFA500);

            try {
                await usuario.send({ embeds: [embedPrivado] });
            } catch (error) {
                console.error('Error enviando DM al usuario:', error);
            }

            // Auto-ban
            if (count >= config.AUTO_BAN_THRESHOLD) {
                const embedBan = new EmbedBuilder()
                    .setTitle('🚫 Has sido baneado')
                    .setDescription(`Fuiste baneado de **${guild.name}** por acumular ${config.AUTO_BAN_THRESHOLD} advertencias.`)
                    .setThumbnail(guild.iconURL())
                    .setColor(0xFF0000);

                try {
                    await usuario.send({ embeds: [embedBan] });
                } catch (error) {
                    console.error('Error enviando DM de ban:', error);
                }

                await guild.members.ban(usuario, { reason: `${config.AUTO_BAN_THRESHOLD} advertencias acumuladas` });

                const banEmbed = new EmbedBuilder()
                    .setDescription(`🚫 ${usuario} ha sido baneado por ${config.AUTO_BAN_THRESHOLD} warns.`)
                    .setColor(0xFF0000);

                if (interactionOrMessage.isChatInputCommand?.()) {
                    await interactionOrMessage.followUp({ embeds: [banEmbed] });
                } else {
                    interactionOrMessage.channel.send({ embeds: [banEmbed] });
                }
            }

            // Log
            const client = interactionOrMessage.client;
            const logEmbed = new EmbedBuilder()
                .setTitle('⚠️ Advertencia (Warn)')
                .setColor(0xFFA500)
                .addFields(
                    { name: 'Usuario', value: `${usuario.user?.tag || usuario.tag} (<@${usuario.id}>)`, inline: true },
                    { name: 'Moderador', value: `${author.tag} (<@${author.id}>)`, inline: true },
                    { name: 'Advertencias Totales', value: count.toString(), inline: true },
                    { name: 'Motivo', value: motivo, inline: false }
                )
                .setTimestamp();
            await sendModLog(client, guild.id, logEmbed);

        } catch (error: any) {
            console.error('Error warning user:', error);
            const errorEmbed = new EmbedBuilder().setDescription('❌ Hubo un error interno al intentar advertir al usuario.').setColor(0xFF0000);
            
            if (interactionOrMessage.isChatInputCommand?.()) {
                if (interactionOrMessage.replied || interactionOrMessage.deferred) {
                    return interactionOrMessage.followUp({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral }).catch(() => null);
                } else {
                    return interactionOrMessage.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral }).catch(() => null);
                }
            } else {
                return interactionOrMessage.reply({ embeds: [errorEmbed] }).catch(() => null);
            }
        }
    },

    name: 'warn_add',
    description: `⚠️ Advierte a un usuario. A las ${config.AUTO_BAN_THRESHOLD} advertencias será baneado.`,
    category: '🛡️ Moderación'
};
