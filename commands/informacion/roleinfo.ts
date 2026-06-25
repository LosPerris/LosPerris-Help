import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, PermissionsBitField, Role } from 'discord.js';

export default {
    category: '❓ Información',
    data: new SlashCommandBuilder()
        .setName('roleinfo')
        .setDescription('Muestra información detallada sobre un rol del servidor')
        .addRoleOption(option => 
            option.setName('rol')
                .setDescription('El rol del que quieres ver información')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageRoles),

    async execute(interaction: ChatInputCommandInteraction) {
        const rol = interaction.options.getRole('rol') as Role;

        if (!rol) {
            return interaction.reply({ content: '❌ No se pudo encontrar el rol.', ephemeral: true });
        }

        const createdAt = `<t:${Math.floor(rol.createdTimestamp / 1000)}:F>`;
        const isHoist = rol.hoist ? 'Sí' : 'No';
        const isMentionable = rol.mentionable ? 'Sí' : 'No';
        const isManaged = rol.managed ? 'Sí (Bot/Integración)' : 'No';

        const embed = new EmbedBuilder()
            .setTitle(`Información del Rol: ${rol.name}`)
            .setColor(rol.color || '#2b2d31')
            .addFields(
                { name: '🆔 ID', value: `\`${rol.id}\``, inline: true },
                { name: '🎨 Color Hex', value: `\`${rol.hexColor}\``, inline: true },
                { name: '👥 Miembros', value: `${rol.members.size}`, inline: true },
                { name: '📅 Creación', value: createdAt, inline: false },
                { name: '📌 Mostrado por separado', value: isHoist, inline: true },
                { name: '📢 Mencionable', value: isMentionable, inline: true },
                { name: '🤖 Gestionado', value: isManaged, inline: true }
            )
            .setFooter({ text: `Solicitado por ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        // Si el rol tiene un ícono (solo servidores nivel 2+), lo mostramos
        if (rol.iconURL()) {
            embed.setThumbnail(rol.iconURL());
        }

        await interaction.reply({ embeds: [embed] });
    }
};
