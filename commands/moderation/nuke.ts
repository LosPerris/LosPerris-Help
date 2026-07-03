import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionsBitField, ChannelType, TextChannel, MessageFlags, EmbedBuilder } from 'discord.js';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc } from '../../utils/slashI18n';

export default {
    category: '🛡️ Moderación',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('nuke')
            .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageChannels),
        'nuke'
    ),

    async execute(interaction: ChatInputCommandInteraction) {
        const guildId = interaction.guildId || 'es';
        const member = await Permissions.checkAdmin(interaction);
        if (!member) return;

        if (!interaction.guild || !interaction.channel) {
            return interaction.reply({ content: await t(guildId, 'commands.nuke.errOnlyServer'), flags: MessageFlags.Ephemeral });
        }

        const channel = interaction.channel as TextChannel;

        const botMember = interaction.guild.members.cache.get(interaction.client.user!.id);
        if (!botMember?.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
            return interaction.reply({ content: await t(guildId, 'commands.nuke.errNoPermission'), flags: MessageFlags.Ephemeral });
        }

        if (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement) {
            return interaction.reply({ content: await t(guildId, 'commands.nuke.errTextOnly'), flags: MessageFlags.Ephemeral });
        }

        try {
            const position = channel.position;
            const newChannel = await channel.clone();
            await channel.delete();
            await newChannel.setPosition(position);

            await newChannel.send('https://media.giphy.com/media/HhTXt43pk1I1W/giphy.gif');
            await newChannel.send({ embeds: [
                new EmbedBuilder()
                    .setDescription(await t(guildId, 'commands.nuke.success', { user: interaction.user.toString() }))
                    .setColor(Colors.SUCCESS)
            ]});
            
        } catch (error) {
            console.error('Error al nukear el canal:', error);
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: await t(guildId, 'commands.nuke.errGeneric'), flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        }
    }
};
