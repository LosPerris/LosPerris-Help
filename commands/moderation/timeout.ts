import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import { sendModLog } from '../../utils/logger';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';
import { getModerationSettings } from '../../utils/guildSettings';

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

async function handleTimeout(
    guildId: string,
    usuario: any,
    duracionInput: string,
    motivo: string,
    user: any,
    guild: any,
    client: any,
    channel: any,
    replyFn: (embed: EmbedBuilder) => Promise<any>,
    broadcastFn?: (embed: EmbedBuilder) => Promise<any>
) {
    const msDuration = parseTime(duracionInput);
    if (!msDuration) {
        const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.timeout.errInvalidDuration')).setColor(Colors.ERROR);
        return replyFn(errorEmbed);
    }

    if (!usuario.moderatable) {
        const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.timeout.errNoPermission')).setColor(Colors.ERROR);
        return replyFn(errorEmbed);
    }

    try {
        const modSettings = await getModerationSettings(guild.id);
        await usuario.timeout(msDuration, motivo);

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.timeout.successTitle'))
            .setDescription(await t(guildId, 'commands.timeout.successDesc', { user: usuario.user.tag, duration: duracionInput, reason: motivo }))
            .setColor(Colors.WARNING)
            .setFooter({ text: await t(guildId, 'commands.timeout.actionFooter', { mod: user.tag }) });

        if (modSettings.timeout_dm) {
            try {
                await usuario.send({
                    embeds: [
                        new EmbedBuilder()
                            .setTitle(await t(guildId, 'commands.timeout.dmTitle'))
                            .setDescription(await t(guildId, 'commands.timeout.dmDesc', { guild: guild.name }))
                            .addFields(
                                { name: await t(guildId, 'commands.timeout.duration'), value: duracionInput, inline: true },
                                { name: await t(guildId, 'commands.timeout.reasonLabel'), value: motivo, inline: true }
                            )
                            .setColor(Colors.WARNING)
                    ]
                });
            } catch (e) {
                console.error('Error sending timeout DM:', e);
            }
        }

        await replyFn(embed);
        if (modSettings.timeout_public && broadcastFn) await broadcastFn(embed);

        const logEmbed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.timeout.logTitle'))
            .setColor(Colors.MODERATION)
            .addFields(
                { name: await t(guildId, 'common.logUser'), value: `${usuario.user.tag} (<@${usuario.id}>)`, inline: true },
                { name: await t(guildId, 'common.logModerator'), value: `${user.tag} (<@${user.id}>)`, inline: true },
                { name: await t(guildId, 'commands.timeout.logDurationLabel'), value: duracionInput, inline: true },
                { name: await t(guildId, 'common.logReason'), value: motivo, inline: false }
            )
            .setTimestamp();
        await sendModLog(client, guild.id, logEmbed);

    } catch (error: any) {
        console.error('Error in timeout command:', error);
        const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.timeout.errGeneric')).setColor(Colors.ERROR);
        await replyFn(errorEmbed);
    }
}

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('timeout')
            .addUserOption(option =>
                slashOpt(
                    option.setName('usuario').setRequired(true),
                    'timeout', 'usuario'))
            .addStringOption(option =>
                slashOpt(
                    option.setName('duracion').setRequired(true),
                    'timeout', 'duracion'))
            .addStringOption(option =>
                slashOpt(
                    option.setName('motivo').setRequired(false),
                    'timeout', 'motivo'))
            .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
        'timeout'
    ),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || interactionOrMessage.guild?.id || 'es';
        const member = await Permissions.checkMod(interactionOrMessage);
        if (!member) return;

        if (interactionOrMessage.isChatInputCommand?.()) {
            const usuario = interactionOrMessage.options.getMember('usuario');
            const duracionInput = interactionOrMessage.options.getString('duracion');
            const motivo = interactionOrMessage.options.getString('motivo') || await t(guildId, 'commands.timeout.noReason');
            const user = interactionOrMessage.user;

            await interactionOrMessage.deferReply({ flags: MessageFlags.Ephemeral });

            if (!usuario) {
                const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.timeout.errUserNotFound')).setColor(Colors.ERROR);
                return interactionOrMessage.editReply({ embeds: [errorEmbed], content: null });
            }

            await handleTimeout(
                guildId, usuario, duracionInput, motivo, user, interactionOrMessage.guild,
                interactionOrMessage.client, interactionOrMessage.channel,
                (embed) => interactionOrMessage.editReply({ embeds: [embed], content: null }),
                (embed) => interactionOrMessage.channel.send({ embeds: [embed] })
            );
        } else {
            const message = interactionOrMessage;
            const prefixArgs = args[0];
            
            const usuario = message.mentions.members.first();
            const duracionInput = prefixArgs[1];
            const motivo = prefixArgs.slice(2).join(' ') || await t(guildId, 'commands.timeout.noReason');
            const user = message.author;

            if (!usuario || !duracionInput) {
                const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.timeout.errUsage', { prefix: config.PREFIX })).setColor(Colors.ERROR);
                return message.reply({ embeds: [errorEmbed] });
            }

            await handleTimeout(
                guildId, usuario, duracionInput, motivo, user, message.guild,
                message.client, message.channel,
                (embed) => message.reply({ embeds: [embed] })
            );
        }
    },

    name: 'timeout',
    description: '🔇 Aísla a un usuario para evitar que hable o interactúe',
    category: '🛡️ Moderación'
};
