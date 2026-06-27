import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, AttachmentBuilder, MessageFlags } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';

export default {
    data: new SlashCommandBuilder()
        .setName('analizar_usuarios')
        .setDescription('🔍 Escanea el servidor en busca de cuentas sospechosas (posibles bots o raiders)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) {
            const errorEmbed = new EmbedBuilder()
                .setDescription('❌ Este comando solo funciona como Slash Command.')
                .setColor(0xFF0000); // Rojo
            return interaction.reply({ embeds: [errorEmbed] });
        }

        const loadingEmbed = new EmbedBuilder()
            .setTitle('🔍 Analizando el servidor...')
            .setDescription('Obteniendo lista de usuarios y aplicando métodos de seguridad. Por favor espera unos segundos.')
            .setColor(0x3498db); // Azul
        
        await interaction.reply({ embeds: [loadingEmbed], flags: MessageFlags.Ephemeral });

        try {
            if (interaction.guild.memberCount > 1000) {
                const warningEmbed = new EmbedBuilder()
                    .setTitle('⚠️ Servidor Grande Detectado')
                    .setDescription('Este servidor tiene demasiados usuarios. Por protección de memoria (RAM), el escáner analizará únicamente una muestra máxima de 1000 usuarios recientes.')
                    .setColor(0xFFA500); // Naranja
                await interaction.followUp({ embeds: [warningEmbed], flags: MessageFlags.Ephemeral });
            }

            // Cargar miembros en lotes para no saturar la RAM en VPS de 1GB
            const members = await interaction.guild.members.fetch({ limit: 1000 });

            // Cargar todas las advertencias del servidor
            const allWarnings = await db.getAllWarnings(interaction.guild.id);
            const userWarningsCount: Record<string, number> = {};
            allWarnings.forEach((w: any) => {
                userWarningsCount[w.user_id] = (userWarningsCount[w.user_id] || 0) + 1;
            });

            // Agrupar fechas de creación para detectar granjas (clusters)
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

            // Escanear heurísticamente
            members.forEach((member: any) => {
                if (member.user.bot) return; // Ignorar bots

                let score = 0;
                let reasons: string[] = [];

                // 1. Cuenta muy nueva (< 7 días) -> +2 pts
                if (now - member.user.createdTimestamp < SEVEN_DAYS_MS) {
                    score += 2;
                    reasons.push('Cuenta nueva (< 7 días)');
                }

                // 2. Ingreso reciente (< 24 hrs) -> +1 pt
                if (member.joinedTimestamp && now - member.joinedTimestamp < ONE_DAY_MS) {
                    score += 1;
                    reasons.push('Se unió hace < 24h');
                }

                // 3. Sin avatar personalizado -> +1 pt
                if (!member.user.avatar) {
                    score += 1;
                    reasons.push('Sin foto de perfil');
                }

                // 4. Sin roles (solo @everyone) -> +1 pt
                if (member.roles.cache.size <= 1) {
                    score += 1;
                    reasons.push('Sin roles');
                }

                // 5. Nombres Sospechosos -> +2 pts
                if (SUSPICIOUS_REGEX.test(member.user.username)) {
                    score += 2;
                    reasons.push('Nombre sospechoso');
                }

                // 6. Historial Penal -> +1 pt por warn
                const warns = userWarningsCount[member.id] || 0;
                if (warns > 0) {
                    score += warns;
                    reasons.push(`Historial penal (${warns} advertencias)`);
                }

                // 7. Granja de cuentas (Cluster de creación) -> +2 pts
                const dateStr = new Date(member.user.createdTimestamp).toISOString().split('T')[0];
                if (creationDatesCount[dateStr] >= 5) {
                    score += 2;
                    reasons.push(`Posible granja (creada el mismo día que otros ${creationDatesCount[dateStr]-1} usuarios)`);
                }

                // Umbral de sospecha aumentado a 4
                if (score >= 4) {
                    suspiciousUsers.push({ member, score, reasons });
                }
            });

            // Ordenar por puntaje (mayor a menor)
            suspiciousUsers.sort((a, b) => b.score - a.score);

            if (suspiciousUsers.length === 0) {
                const embed = new EmbedBuilder()
                    .setTitle('🔍 Análisis Completado')
                    .setDescription('✅ El servidor está limpio. No se detectaron usuarios sospechosos o posibles bots/raiders bajo los parámetros actuales.')
                    .setColor(0x00FF00); // Verde
                return interaction.editReply({ embeds: [embed] });
            }

            // Si hay muchos usuarios, usar un archivo txt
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
                    .setColor(0xFF0000);

                return interaction.editReply({ embeds: [embed], files: [attachment] });
            }

            // Si son pocos (< 20), mostrar en embed
            const embed = new EmbedBuilder()
                .setTitle('⚠️ Reporte de Usuarios Sospechosos')
                .setDescription(`Se analizaron ${members.size} usuarios y se detectaron **${suspiciousUsers.length} cuentas dudosas**. Por favor revísalas manualmente:\n\n`)
                .setColor(0xFF0000);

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
                .setColor(0xFF0000); // Rojo
            await interaction.editReply({ embeds: [errorEmbed], content: null });
        }
    },

    name: 'analizar_usuarios',
    description: '🔍 Escanea el servidor en busca de cuentas sospechosas (posibles bots o raiders)',
    category: '🛡️ Moderación'
};
