import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, AttachmentBuilder, MessageFlags } from 'discord.js';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';
import { t } from '../../utils/i18n';
import { slashDesc } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('analizar_usuarios')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        'analizar_usuarios'
    ),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId;

        if (!interaction.isChatInputCommand?.()) {
            const errorEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.analyze_users.errSlashOnly'))
                .setColor(Colors.ERROR);
            return interaction.reply({ embeds: [errorEmbed] });
        }

        const member = await Permissions.checkAdmin(interaction);
        if (!member) return;

        const loadingEmbed = new EmbedBuilder()
            .setTitle(await t(guildId, 'commands.analyze_users.loadingTitle'))
            .setDescription(await t(guildId, 'commands.analyze_users.loadingDesc'))
            .setColor(Colors.INFO);
        
        await interaction.reply({ embeds: [loadingEmbed], flags: MessageFlags.Ephemeral });

        try {
            if (interaction.guild.memberCount > 1000) {
                const warningEmbed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.analyze_users.largeServerTitle'))
                    .setDescription(await t(guildId, 'commands.analyze_users.largeServerDesc'))
                    .setColor(Colors.WARNING);
                await interaction.followUp({ embeds: [warningEmbed], flags: MessageFlags.Ephemeral });
            }

            const members = await interaction.guild.members.fetch({ limit: 1000 });

            const allWarnings = await db.getAllWarnings(interaction.guild.id);
            const userWarningsCount: Record<string, number> = {};
            allWarnings.forEach((w: any) => {
                userWarningsCount[w.user_id] = (userWarningsCount[w.user_id] || 0) + 1;
            });

            const creationDatesCount: Record<string, number> = {};
            members.forEach((member: any) => {
                if (member.user.bot) return;
                const dateStr = new Date(member.user.createdTimestamp).toISOString().split('T')[0];
                creationDatesCount[dateStr] = (creationDatesCount[dateStr] || 0) + 1;
            });

            const suspiciousUsers: Array<{ member: any, score: number, reasons: string[] }> = [];

            const now = Date.now();
            const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
            const ONE_DAY_MS = 24 * 60 * 60 * 1000;
            const SUSPICIOUS_REGEX = /discord\.gg|free.?nitro|steam.?community|twitch\.tv|^[0-9]{5,}$/i;

            for (const member of members.values()) {
                if (member.user.bot) continue;

                let score = 0;
                const reasons: string[] = [];

                if (now - member.user.createdTimestamp < SEVEN_DAYS_MS) {
                    score += 2;
                    reasons.push(await t(guildId, 'commands.analyze_users.reasonNewAccount'));
                }

                if (member.joinedTimestamp && now - member.joinedTimestamp < ONE_DAY_MS) {
                    score += 1;
                    reasons.push(await t(guildId, 'commands.analyze_users.reasonJoinedRecently'));
                }

                if (!member.user.avatar) {
                    score += 1;
                    reasons.push(await t(guildId, 'commands.analyze_users.reasonNoAvatar'));
                }

                if (member.roles.cache.size <= 1) {
                    score += 1;
                    reasons.push(await t(guildId, 'commands.analyze_users.reasonNoRoles'));
                }

                if (SUSPICIOUS_REGEX.test(member.user.username)) {
                    score += 2;
                    reasons.push(await t(guildId, 'commands.analyze_users.reasonSuspiciousName'));
                }

                const warns = userWarningsCount[member.id] || 0;
                if (warns > 0) {
                    score += warns;
                    reasons.push(await t(guildId, 'commands.analyze_users.reasonWarnHistory', { count: warns }));
                }

                const dateStr = new Date(member.user.createdTimestamp).toISOString().split('T')[0];
                if (creationDatesCount[dateStr] >= 5) {
                    score += 2;
                    reasons.push(await t(guildId, 'commands.analyze_users.reasonFarm', { count: creationDatesCount[dateStr] - 1 }));
                }

                if (score >= 4) {
                    suspiciousUsers.push({ member, score, reasons });
                }
            }

            suspiciousUsers.sort((a, b) => b.score - a.score);

            if (suspiciousUsers.length === 0) {
                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.analyze_users.cleanTitle'))
                    .setDescription(await t(guildId, 'commands.analyze_users.cleanDesc'))
                    .setColor(Colors.SUCCESS);
                return interaction.editReply({ embeds: [embed] });
            }

            if (suspiciousUsers.length > 20) {
                let content = await t(guildId, 'commands.analyze_users.reportFileHeader', { count: suspiciousUsers.length });
                
                for (const u of suspiciousUsers) {
                    content += await t(guildId, 'commands.analyze_users.reportFileEntry', {
                        tag: u.member.user.tag,
                        id: u.member.id,
                        score: u.score,
                        reasons: u.reasons.join(', ')
                    });
                }

                const buffer = Buffer.from(content, 'utf-8');
                const attachment = new AttachmentBuilder(buffer, { name: 'reporte_sospechosos.txt' });

                const embed = new EmbedBuilder()
                    .setTitle(await t(guildId, 'commands.analyze_users.alertTitle'))
                    .setDescription(await t(guildId, 'commands.analyze_users.alertDesc', { count: suspiciousUsers.length }))
                    .setColor(Colors.ERROR);

                return interaction.editReply({ embeds: [embed], files: [attachment] });
            }

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.analyze_users.reportTitle'))
                .setDescription(await t(guildId, 'commands.analyze_users.reportDesc', { total: members.size, count: suspiciousUsers.length }))
                .setColor(Colors.WARNING);

            for (let index = 0; index < suspiciousUsers.length; index++) {
                const u = suspiciousUsers[index];
                embed.addFields({
                    name: `${index + 1}. ${u.member.user.tag}`,
                    value: await t(guildId, 'commands.analyze_users.fieldValue', {
                        id: u.member.id,
                        score: u.score,
                        reasons: u.reasons.join(', ')
                    }),
                    inline: false
                });
            }

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error in analyze command:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.analyze_users.errGeneric'))
                .setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    name: 'analizar_usuarios',
    description: '🔍 Escanea el servidor en busca de cuentas sospechosas (posibles bots o raiders)',
    category: '🛡️ Moderación'
};
