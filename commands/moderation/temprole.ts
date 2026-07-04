import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';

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

const MAX_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('temp')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
            .addSubcommand(subcommand => 
                slashSubDesc(slashSubName(subcommand.setName('role'), 'temp', 'role'), 'temp', 'role')
                .addUserOption(opt =>
                    slashSubOpt(
                        opt.setName('usuario').setRequired(true),
                        'temp', 'role', 'usuario'))
                .addRoleOption(opt =>
                    slashSubOpt(
                        opt.setName('rol').setRequired(true),
                        'temp', 'role', 'rol'))
                .addStringOption(opt =>
                    slashSubOpt(
                        opt.setName('duracion').setRequired(true),
                        'temp', 'role', 'duracion'))
            ),
        'temp'
    ),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) return;

        const guildId = interaction.guildId || 'es';
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const member = interaction.options.getMember('usuario');
        const role = interaction.options.getRole('rol');
        const durationInput = interaction.options.getString('duracion');

        if (!member) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.temprole.errUserNotFound')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        const msDuration = parseTime(durationInput);
        if (!msDuration) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.temprole.errInvalidDuration')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }
        if (msDuration > MAX_DURATION_MS) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.temprole.errMaxDuration')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        if (role.position >= interaction.guild.members.me.roles.highest.position) {
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.temprole.errHierarchy')).setColor(Colors.ERROR);
            return interaction.editReply({ embeds: [errorEmbed], content: null });
        }

        try {
            await member.roles.add(role);
            const expiresAt = Date.now() + msDuration;
            await db.addTempRole(interaction.guild.id, member.id, role.id, expiresAt);

            const expiresTimestamp = Math.floor(expiresAt / 1000);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.temprole.successTitle'))
                .setColor(config.COLOR_GENERAL)
                .addFields(
                    { name: await t(guildId, 'commands.temprole.userLabel'), value: `${member.user.tag} (<@${member.id}>)`, inline: true },
                    { name: await t(guildId, 'commands.temprole.roleLabel'), value: `${role}`, inline: true },
                    { name: await t(guildId, 'commands.temprole.expiresLabel'), value: `<t:${expiresTimestamp}:R> (<t:${expiresTimestamp}:f>)`, inline: false }
                )
                .setFooter({ text: await t(guildId, 'commands.temprole.footer', { user: interaction.user.tag }) })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error in temprole command:', error);
            const errorEmbed = new EmbedBuilder().setDescription(await t(guildId, 'commands.temprole.errGeneric')).setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    name: 'temprole',
    description: '🎭 Asigna un rol temporal a un usuario',
    category: '🛡️ Moderación'
};
