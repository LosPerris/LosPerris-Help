import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import config from '../../config/config';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

function parseTime(input: string): number | null {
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

const MAX_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('recordar')
            .addStringOption(opt =>
                slashOpt(
                    opt.setName('duracion').setRequired(true),
                    'recordar', 'duracion'))
            .addStringOption(opt =>
                slashOpt(
                    opt.setName('mensaje').setRequired(true).setMaxLength(500),
                    'recordar', 'mensaje')),
        'recordar'
    ),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) return;

        const guildId = interaction.guildId || 'es';
        const durationInput = interaction.options.getString('duracion');
        const message = interaction.options.getString('mensaje');

        const msDuration = parseTime(durationInput);
        if (!msDuration) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.remind.errInvalidFormat')).setColor(Colors.ERROR);
            return interaction.reply({
                embeds: [errorEmbed],
                flags: MessageFlags.Ephemeral
            });
        }
        if (msDuration > MAX_DURATION_MS) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.remind.errMaxDuration')).setColor(Colors.ERROR);
            return interaction.reply({
                embeds: [errorEmbed],
                flags: MessageFlags.Ephemeral
            });
        }

        const remindAt = Date.now() + msDuration;
        await db.addReminder(
            interaction.user.id,
            interaction.guild.id,
            interaction.channel.id,
            message,
            remindAt
        );

        const remindTimestamp = Math.floor(remindAt / 1000);

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.remind.successTitle'))
            .setDescription(await t(guildId, 'commands.remind.successDesc', { message }))
            .setColor(config.COLOR_GENERAL)
            .addFields(
                { name: await t(guildId, 'commands.remind.whenLabel'), value: `<t:${remindTimestamp}:R> (<t:${remindTimestamp}:f>)`, inline: false }
            )
            .setFooter({ text: await t(guildId, 'commands.remind.footer') })
            .setTimestamp();

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    },

    name: 'recordar',
    description: '⏰ Programa un recordatorio por DM',
    category: '🛠️ Utilidad'
};
