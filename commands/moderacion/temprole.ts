import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import config from '../../config/config';
import db from '../../config/database';

// Reuse time parser (also used in timeout.ts)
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

const MAX_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 días máximo

export default {
    data: new SlashCommandBuilder()
        .setName('temprole')
        .setDescription('🎭 Asigna un rol temporal a un usuario que se quitará automáticamente')
        .addUserOption(opt =>
            opt.setName('usuario').setDescription('Usuario al que asignar el rol').setRequired(true))
        .addRoleOption(opt =>
            opt.setName('rol').setDescription('Rol a asignar temporalmente').setRequired(true))
        .addStringOption(opt =>
            opt.setName('duracion').setDescription('Duración (ej: 10m, 1h, 7d)').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    async execute(interaction: any, client: any) {
        if (!interaction.isChatInputCommand?.()) return;

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const member = interaction.options.getMember('usuario');
        const role = interaction.options.getRole('rol');
        const durationInput = interaction.options.getString('duracion');

        if (!member) return interaction.editReply('❌ No se encontró al usuario en el servidor.');

        const msDuration = parseTime(durationInput);
        if (!msDuration) return interaction.editReply('❌ Formato inválido. Usa formatos como: `10m`, `1h`, `7d`.');
        if (msDuration > MAX_DURATION_MS) return interaction.editReply('❌ La duración máxima es **30 días**.');

        // Check role hierarchy
        if (role.position >= interaction.guild.members.me.roles.highest.position) {
            return interaction.editReply('❌ No puedo asignar ese rol porque está por encima del mío en la jerarquía.');
        }

        try {
            await member.roles.add(role);
            const expiresAt = Date.now() + msDuration;
            await db.addTempRole(interaction.guild.id, member.id, role.id, expiresAt);

            const expiresTimestamp = Math.floor(expiresAt / 1000);

            const embed = new EmbedBuilder()
                .setTitle('🎭 Rol Temporal Asignado')
                .setColor(config.COLOR_GENERAL)
                .addFields(
                    { name: 'Usuario', value: `${member.user.tag} (<@${member.id}>)`, inline: true },
                    { name: 'Rol', value: `${role}`, inline: true },
                    { name: 'Expira', value: `<t:${expiresTimestamp}:R> (<t:${expiresTimestamp}:f>)`, inline: false }
                )
                .setFooter({ text: `Asignado por ${interaction.user.tag}` })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error in temprole command:', error);
            await interaction.editReply('❌ Hubo un error al asignar el rol. Revisa la jerarquía de permisos.');
        }
    },

    name: 'temprole',
    description: '🎭 Asigna un rol temporal a un usuario',
    category: '🛡️ Moderación'
};
