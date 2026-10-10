import { SlashCommandBuilder, EmbedBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import config from '../../config/config';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc } from '../../utils/slashI18n';

/** Solo se registra y usa en este servidor */
export const INVITE_GUILD_ID = '1158802490561667103';

export default {
    category: '⚙️ Configuración',
    /** Deploy: solo como comando de guild, nunca global */
    guildOnlyId: INVITE_GUILD_ID,
    ownerOnly: true,

    data: slashDesc(
        new SlashCommandBuilder()
            .setName('invite')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .setDMPermission(false),
        'invite'
    ),

    async execute(interaction: any) {
        const guildId = interaction.guildId;

        if (guildId !== INVITE_GUILD_ID) {
            return interaction.reply({
                content: await t(guildId || 'es', 'commands.invite.errWrongGuild'),
                flags: MessageFlags.Ephemeral
            });
        }

        if (interaction.user.id !== config.OWNER_ID) {
            return interaction.reply({
                content: await t(guildId, 'commands.invite.errNotOwner'),
                flags: MessageFlags.Ephemeral
            });
        }

        const clientId = interaction.client.user.id;
        const url = `https://discord.com/api/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`;

        const embed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.invite.title'))
            .setDescription(await t(guildId, 'commands.invite.desc', { url }))
            .setColor(Colors.GENERAL)
            .setFooter({ text: await t(guildId, 'common.requestedBy', { user: interaction.user.tag }), iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
};
