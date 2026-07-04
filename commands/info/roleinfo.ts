import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, PermissionsBitField, Role } from 'discord.js';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    category: '❓ Información',
    _data: slashDesc(
        new SlashCommandBuilder()
            .setName('roleinfo')
            .addRoleOption(option =>
                slashOpt(
                    option.setName('rol').setRequired(true),
                    'roleinfo', 'rol')
            )
            .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageRoles),
        'roleinfo'
    ),

    async execute(interaction: ChatInputCommandInteraction) {
        const rol = interaction.options.getRole('rol') as Role;
        const guildId = interaction.guildId || 'es';

        if (!rol) {
            return interaction.reply({ content: await t(guildId, 'commands.roleinfo.errNotFound'), ephemeral: true });
        }

        const createdAt = `<t:${Math.floor(rol.createdTimestamp / 1000)}:F>`;
        const isHoist = rol.hoist ? await t(guildId, 'commands.roleinfo.yes') : await t(guildId, 'commands.roleinfo.no');
        const isMentionable = rol.mentionable ? await t(guildId, 'commands.roleinfo.yes') : await t(guildId, 'commands.roleinfo.no');
        const isManaged = rol.managed ? await t(guildId, 'commands.roleinfo.managedYes') : await t(guildId, 'commands.roleinfo.no');

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.roleinfo.title', { role: rol.name }))
            .setColor(rol.color || '#2b2d31')
            .addFields(
                { name: await t(guildId, 'commands.roleinfo.id'), value: `\`${rol.id}\``, inline: true },
                { name: await t(guildId, 'commands.roleinfo.colorHex'), value: `\`${rol.hexColor}\``, inline: true },
                { name: await t(guildId, 'commands.roleinfo.members'), value: `${rol.members.size}`, inline: true },
                { name: await t(guildId, 'commands.roleinfo.creation'), value: createdAt, inline: false },
                { name: await t(guildId, 'commands.roleinfo.hoist'), value: isHoist, inline: true },
                { name: await t(guildId, 'commands.roleinfo.mentionable'), value: isMentionable, inline: true },
                { name: await t(guildId, 'commands.roleinfo.managed'), value: isManaged, inline: true }
            )
            .setFooter({ text: await t(guildId, 'common.requestedBy', { user: interaction.user.tag }), iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        // Si el rol tiene un ícono (solo servidores nivel 2+), lo mostramos
        if (rol.iconURL()) {
            embed.setThumbnail(rol.iconURL());
        }

        await interaction.reply({ embeds: [embed] });
    }
};
