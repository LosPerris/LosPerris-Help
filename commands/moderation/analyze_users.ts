import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, AttachmentBuilder, MessageFlags } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';
import { Permissions } from '../../utils/permissions';
import { Colors } from '../../utils/colors';

export default {
    data: new SlashCommandBuilder()
        .setName('analizar_usuarios')
        .setDescription('🔍 Busca cuentas sospechosas (bots o alts)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) {
            const errorEmbed = new EmbedBuilder()
                .setDescription('❌ Este comando solo funciona como Slash Command.')
                .setColor(Colors.ERROR);
            return interaction.reply({ embeds: [errorEmbed] });
        }

        const member = Permissions.checkAdmin(interaction);
        if (!member) return;

        const loadingEmbed = new EmbedBuilder()
            .setTitle('🔍 Analizando el servidor...')
            .setDescription('Obteniendo lista de usuarios y aplicando métodos de seguridad. Por favor espera unos segundos.')
            .setColor(Colors.INFO);
        
        await interaction.reply({ embeds: [loadingEmbed], flags: MessageFlags.Ephemeral });

        try {
            if (interaction.guild.memberCount > 1000) {
                const warningEmbed = new EmbedBuilder()
                    .setTitle('⚠️ Servidor Grande Detectado')
                    .setDescription('Este servidor tiene demasiados usuarios. Por protección de memoria (RAM), el escáner analizará únicamente una muestra máxima de 1000 usuarios recientes.')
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

            members.forEach((member: any) => {
                if (member.user.bot) return;

                let score = 0;
                let reasons: string[] = [];

                if (now - member.user.createdTimestamp < SEVEN_DAYS_MS) {
                    score += 2;
                    reasons.push('Cuenta nueva (< 7 días)');
                }

                if (member.joinedTimestamp && now - member.joinedTimestamp < ONE_DAY_MS) {
                    score += 1;
                    reasons.push('Se unió hace < 24h');
                }

                if (!member.user.avatar) {
                    score += 1;
                    reasons.push('Sin foto de perfil');
                }

                if (member.roles.cache.size <= 1) {
                    score += 1;
                    reasons.push('Sin roles');
                }

                if (SUSPICIOUS_REGEX.test(member.user.username)) {
                    score += 2;
                    reasons.push('Nombre sospechoso');
                }

                const warns = userWarningsCount[member.id] || 0;
                if (warns > 0) {
                    score += warns;
                    reasons.push(`Historial penal (${warns} advertencias)`);
                }

                const dateStr = new Date(member.user.createdTimestamp).toISOString().split('T')[0];
                if (creationDatesCount[dateStr] >= 5) {
                    score += 2;
                    reasons.push(`Posible granja (creada el mismo día que otros ${creationDatesCount[dateStr]-1} usuarios)`);
                }

                if (score >= 4) {
                    suspiciousUsers.push({ member, score, reasons });
                }
            });

            suspiciousUsers.sort((a, b) => b.score - a.score);

            if (suspiciousUsers.length === 0) {
                const embed = new EmbedBuilder()
                    .setTitle('🔍 Análisis Completado')
                    .setDescription('✅ El servidor está limpio. No se detectaron usuarios sospechosos o posibles bots/raiders bajo los parámetros actuales.')
                    .setColor(Colors.SUCCESS);
                return interaction.editReply({ embeds: [embed] });
            }

            if (suspiciousUsers.length > 20) {
                let content = `--- REPORTE DE USUARIOS SOSPECHOSOS (${suspiciousUsers.length} encontrados) ---\n\n`;
                
                suspiciousUsers.forEach(u => {
                    content += `Usuario: ${u.member.user.tag} (ID: ${u.member.id})\n`;
                    content += `Puntaje: ${u.score}/5\n`;
                    content += `Razones: ${u.reasons.join(', ')}\n`;
                    content += `-------------------------------------------\n`;
                });

                const buffer = Buffer.from(content, 'utf-8');
                const attachment = new AttachmentBuilder(buffer, { name: 'reporte_sospechosos.txt' });

                const embed = new EmbedBuilder()
                    .setTitle('⚠️ Alerta de Seguridad')
                    .setDescription(`Se han detectado **${suspiciousUsers.length} usuarios sospechosos**.\nComo la lista es muy larga, adjunté un archivo de texto con el reporte detallado.`)
                    .setColor(Colors.ERROR);

                return interaction.editReply({ embeds: [embed], files: [attachment] });
            }

            const embed = new EmbedBuilder()
                .setTitle('⚠️ Reporte de Usuarios Sospechosos')
                .setDescription(`Se analizaron ${members.size} usuarios y se detectaron **${suspiciousUsers.length} cuentas dudosas**. Por favor revísalas manualmente:\n\n`)
                .setColor(Colors.WARNING);

            suspiciousUsers.forEach((u, index) => {
                embed.addFields({
                    name: `${index + 1}. ${u.member.user.tag}`,
                    value: `**ID:** \`${u.member.id}\`\n**Sospecha:** Nivel ${u.score}/5\n**Motivos:** ${u.reasons.join(', ')}`,
                    inline: false
                });
            });

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error in analyze command:', error);
            const errorEmbed = new EmbedBuilder()
                .setDescription('❌ Hubo un error al intentar escanear a los usuarios del servidor.')
                .setColor(Colors.ERROR);
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    name: 'analizar_usuarios',
    description: '🔍 Escanea el servidor en busca de cuentas sospechosas (posibles bots o raiders)',
    category: '🛡️ Moderación'
};
