import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    MessageFlags,
    ChannelType,
    TextChannel,
    NewsChannel,
    VoiceChannel,
} from 'discord.js';
import config from '../../config/config';
import { slashDesc, slashOpt } from '../../utils/slashI18n';
import { t } from '../../utils/i18n';

type InviteChannel = TextChannel | NewsChannel | VoiceChannel;

export default {
    category: '🔧 Utilidad',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('invite')
            .addChannelOption((option) =>
                slashOpt(
                    option
                        .setName('canal')
                        .setRequired(false)
                        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice),
                    'invite',
                    'canal'
                )
            )
            .addIntegerOption((option) =>
                slashOpt(
                    option.setName('usos').setRequired(false).setMinValue(1).setMaxValue(100),
                    'invite',
                    'usos'
                )
            )
            .addIntegerOption((option) =>
                slashOpt(
                    option
                        .setName('horas')
                        .setRequired(false)
                        .setMinValue(0)
                        .setMaxValue(168),
                    'invite',
                    'horas'
                )
            )
            .setDefaultMemberPermissions(PermissionFlagsBits.CreateInstantInvite),
        'invite'
    ),

    async execute(interaction: any) {
        const guildId = interaction.guildId || 'es';

        if (interaction.user.id !== config.OWNER_ID) {
            return interaction.reply({
                content: await t(guildId, 'commands.invite.errOwnerOnly'),
                flags: MessageFlags.Ephemeral,
            });
        }

        const channel = (interaction.options.getChannel('canal') || interaction.channel) as InviteChannel | null;
        if (!channel || !('createInvite' in channel)) {
            return interaction.reply({
                content: await t(guildId, 'commands.invite.errChannel'),
                flags: MessageFlags.Ephemeral,
            });
        }

        const maxUses = interaction.options.getInteger('usos') ?? 1;
        const hours = interaction.options.getInteger('horas');
        const maxAge = hours == null ? 86_400 : hours === 0 ? 0 : hours * 3600;

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const invite = await channel.createInvite({
                maxUses,
                maxAge,
                unique: true,
                temporary: false,
                reason: `Private invite by owner ${interaction.user.tag}`,
            });

            await interaction.editReply({
                content: await t(guildId, 'commands.invite.success', {
                    url: invite.url,
                    uses: maxUses,
                    age: maxAge === 0 ? await t(guildId, 'commands.invite.ageNever') : `${Math.round(maxAge / 3600)}h`,
                }),
            });
        } catch {
            await interaction.editReply({ content: await t(guildId, 'commands.invite.errCreate') });
        }
    },
};
