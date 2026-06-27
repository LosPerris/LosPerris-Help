import { SlashCommandBuilder, EmbedBuilder  } from 'discord.js';
import config from '../../config/config';

export default {
    // Datos del comando Slash
    data: new SlashCommandBuilder()
        .setName('usuarioinfo')
        .setDescription('👤 Muestra información detallada de un usuario')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuario para ver su información (opcional)')
                .setRequired(false)),

    // Ejecución unificada (Slash y Prefijo)
    async execute(interactionOrMessage: any, ...args: any[]) {
        let usuario: any;
        let user: any;
        let guild: any;

        // Verificar si es un Comando Slash
        if (interactionOrMessage.isChatInputCommand?.()) {
            const interaction = interactionOrMessage;
            usuario = interaction.options.getMember('usuario') || interaction.member;
            user = interaction.user;
            guild = interaction.guild;

            // Lógica de respuesta a interacciones
            const roles = usuario.roles.cache
                .filter((role: any) => role.id !== guild.id)
                .sort((a: any, b: any) => b.position - a.position)
                .map((role: any) => role.toString())
                .slice(0, 10);

            const embed = new EmbedBuilder()
                .setTitle(`👤 Información de ${usuario.user.tag}`)
                .setThumbnail(usuario.displayAvatarURL({ size: 256 }))
                .setColor(usuario.displayHexColor || config.COLOR_GENERAL)
                .addFields(
                    { name: '🆔 ID', value: usuario.id, inline: true },
                    { name: '📛 Apodo', value: usuario.nickname || 'Sin apodo', inline: true },
                    { name: '🤖 Bot', value: usuario.user.bot ? 'Sí' : 'No', inline: true },
                    { name: '📅 Cuenta creada', value: `<t:${Math.floor(usuario.user.createdTimestamp / 1000)}:D>`, inline: true },
                    { name: '📥 Se unió al servidor', value: `<t:${Math.floor(usuario.joinedTimestamp / 1000)}:D>`, inline: true },
                    { name: '🎨 Color de rol', value: usuario.displayHexColor || 'Sin color', inline: true },
                    { name: `🔰 Roles [${usuario.roles.cache.size - 1}]`, value: roles.length > 0 ? roles.join(', ') : 'Sin roles', inline: false }
                )
                .setFooter({ text: `Solicitado por ${user.tag}`, iconURL: user.displayAvatarURL() })
                .setTimestamp();

            return interaction.reply({ embeds: [embed] });
        }

        // Comando de Prefijo
        else {
            const message = interactionOrMessage;
            usuario = message.mentions.members.first() || message.member;
            user = message.author;
            guild = message.guild;

            // Lógica de respuesta a mensajes
            const roles = usuario.roles.cache
                .filter((role: any) => role.id !== guild.id)
                .sort((a: any, b: any) => b.position - a.position)
                .map((role: any) => role.toString())
                .slice(0, 10);

            const embed = new EmbedBuilder()
                .setTitle(`👤 Información de ${usuario.user.tag}`)
                .setThumbnail(usuario.displayAvatarURL({ size: 256 }))
                .setColor(usuario.displayHexColor || config.COLOR_GENERAL)
                .addFields(
                    { name: '🆔 ID', value: usuario.id, inline: true },
                    { name: '📛 Apodo', value: usuario.nickname || 'Sin apodo', inline: true },
                    { name: '📅 Cuenta creada', value: `<t:${Math.floor(usuario.user.createdTimestamp / 1000)}:D>`, inline: true },
                    { name: '📥 Se unió', value: `<t:${Math.floor(usuario.joinedTimestamp / 1000)}:D>`, inline: true },
                    { name: `🔰 Roles [${usuario.roles.cache.size - 1}]`, value: roles.length > 0 ? roles.join(', ') : 'Sin roles', inline: false }
                )
                .setFooter({ text: `Solicitado por ${user.tag}`, iconURL: user.displayAvatarURL() })
                .setTimestamp();

            return message.reply({ embeds: [embed] });
        }
    },

    // Metadatos del comando de prefijo
    name: 'usuarioinfo',
    category: '❓ Información'
};
