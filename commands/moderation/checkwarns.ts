import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('warn_check')
            .addUserOption(option =>
                slashOpt(
                    option.setName('usuario').setRequired(false),
                    'warn_check', 'usuario')),
        'warn_check'
    ),

    async execute(interactionOrMessage: any, ...args: any[]) {
        const guildId = interactionOrMessage.guildId || interactionOrMessage.guild?.id || 'es';

        if (interactionOrMessage.isChatInputCommand?.()) {
            const usuario = interactionOrMessage.options.getMember('usuario') || interactionOrMessage.member;
            const guild = interactionOrMessage.guild;

            try {
                const warnings = await db.getWarnings(usuario.id, guild.id);
                const count = warnings.length;
                const noReason = await t(guildId, 'commands.checkwarns.noReason');

                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.checkwarns.title', { user: usuario.user.tag }))
                    .setThumbnail(usuario.displayAvatarURL())
                    .setColor(config.COLOR_GENERAL);

                embed.addFields({
                    name: await t(guildId, 'commands.checkwarns.totalLabel'),
                    value: await t(guildId, 'commands.checkwarns.totalValue', { count }),
                    inline: false
                });

                if (count === 0) {
                    embed.setDescription(await t(guildId, 'commands.checkwarns.noWarnings'));
                } else {
                    let lista = '';
                    for (let index = 0; index < warnings.length; index++) {
                        const warn = warnings[index];
                        const fecha = new Date(warn.timestamp).toISOString().split('T')[0];
                        lista += await t(guildId, 'commands.checkwarns.entry', {
                            index: index + 1,
                            reason: warn.reason || noReason,
                            date: fecha
                        }) + '\n';
                    }

                    if (lista.length > 1024) {
                        lista = lista.substring(0, 1021) + '...';
                    }

                    embed.addFields({ name: await t(guildId, 'commands.checkwarns.historyLabel'), value: lista, inline: false });
                }

                return interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            } catch (error: any) {
                console.error(error);
                const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.checkwarns.errGeneric')).setColor(Colors.ERROR);
                return interactionOrMessage.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
            }
        } else {
            const message = interactionOrMessage;
            const usuario = message.mentions.members.first() || message.member;
            const guild = message.guild;

            try {
                const warnings = await db.getWarnings(usuario.id, guild.id);
                const count = warnings.length;
                const noReason = await t(guildId, 'commands.checkwarns.noReason');

                if (count === 0) {
                    const embed = new EmbedBuilder().setDescription(await t(guildId, 'commands.checkwarns.prefixNoWarnings', { user: usuario.toString() })).setColor(Colors.SUCCESS);
                    return message.reply({ embeds: [embed] });
                }

                let lista = await t(guildId, 'commands.checkwarns.prefixTitle', { user: usuario.user.tag, count }) + '\n\n';
                for (let index = 0; index < warnings.length; index++) {
                    const warn = warnings[index];
                    const fecha = new Date(warn.timestamp).toISOString().split('T')[0];
                    lista += await t(guildId, 'commands.checkwarns.entry', {
                        index: index + 1,
                        reason: warn.reason || noReason,
                        date: fecha
                    }) + '\n';
                }

                const finalEmbed = new EmbedBuilder().setDescription(lista).setColor(config.COLOR_GENERAL);
                message.reply({ embeds: [finalEmbed] });
            } catch (error: any) {
                console.error(error);
                const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.checkwarns.errGeneric')).setColor(Colors.ERROR);
                message.reply({ embeds: [errorEmbed] });
            }
        }
    },

    name: 'warn_check',
    category: '🛡️ Moderación'
};
