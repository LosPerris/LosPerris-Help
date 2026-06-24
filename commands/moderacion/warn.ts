import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import { sendModLog } from '../../utils/logger';

export default {
    // Slash command data
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('❌ Advierte a un usuario. A las 3 advertencias será baneado automáticamente.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario a advertir')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo de la advertencia')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    // Unified execution
    async execute(interactionOrMessage: any, ...args: any[]) {
        // Permissions Check
        if (interactionOrMessage.member && !interactionOrMessage.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            const replyContent = { content: '❌ No tienes permisos para usar este comando.' };
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ ...replyContent, flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply(replyContent);
            }
        }

        let usuario;
        let motivo;
        let author;
        let guild;

        // Check if it's a Slash Command
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario');
            motivo = interaction.options.getString('motivo') || 'Sin motivo';
            author = interaction.user;
            guild = interaction.guild;
        }

        // Prefix Command
        else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            usuario = message.mentions.members.first();
            if (!usuario) {
                return message.reply('❌ Debes mencionar a un usuario para advertir.');
            }
            motivo = prefixArgs.slice(1).join(' ') || 'Sin motivo';
            author = message.author;
            guild = message.guild;
        }

        try {
            // Add warning to database
            await db.addWarning(usuario.id, guild.id, author.id, motivo);

            // Get total warnings
            const warnings = await db.getWarnings(usuario.id, guild.id);
            const count = warnings.length;

            if (interactionOrMessage.isChatInputCommand?.()) {
                // Public embed
                const embedPublico = new EmbedBuilder()
                    .setTitle('⚠️ Advertencia emitida')
                    .setDescription(`${usuario} ha sido advertido.\nMotivo: \`${motivo}\`\nTotal de warns: \`${count}\``)
                    .setThumbnail(usuario.displayAvatarURL())
                    .setFooter({ text: `Moderador: ${author.tag}`, iconURL: author.displayAvatarURL() })
                    .setColor(0xFFA500);

                await interactionOrMessage.reply({ embeds: [embedPublico], flags: MessageFlags.Ephemeral });
            } else {
                interactionOrMessage.reply(`⚠️ ${usuario} ha sido advertido. Total de warns: ${count}`);
            }

            // Private DM embed logic
            const embedPrivado = new EmbedBuilder()
                .setTitle('⚠️ Has sido advertido')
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
            } catch {
                // User has DMs disabled
            }

            // Auto-ban at 3 warnings
            if (count >= 3) {
                const embedBan = new EmbedBuilder()
                    .setTitle('🚫 Has sido baneado')
                    .setDescription(`Fuiste baneado de **${guild.name}** por acumular 3 advertencias.`)
                    .setThumbnail(guild.iconURL())
                    .setColor(0xFF0000);

                try {
                    await usuario.send({ embeds: [embedBan] });
                } catch { }

                await guild.members.ban(usuario, { reason: '3 advertencias acumuladas' });

                if (interactionOrMessage.isChatInputCommand?.()) {
                    await interactionOrMessage.followUp({ content: `🚫 ${usuario} ha sido baneado por 3 warns.` });
                } else {
                    interactionOrMessage.channel.send(`🚫 ${usuario} ha sido baneado por 3 warns.`);
                }
            }

            // MOD LOG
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
            const errorMsg = '❌ Hubo un error al advertir al usuario.';
            if (interactionOrMessage.isChatInputCommand?.()) {
                return interactionOrMessage.reply({ content: errorMsg, flags: MessageFlags.Ephemeral });
            } else {
                return interactionOrMessage.reply(errorMsg);
            }
        }
    },

    // Prefix command metadata
    name: 'warn',
    description: '⚠️ Advierte a un usuario. A las 3 advertencias será baneado.',
    category: '🛡️ Moderación'
};
