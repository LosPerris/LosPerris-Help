import { EmbedBuilder, GuildMember, PermissionFlagsBits, MessageFlags } from 'discord.js';
import { Colors } from './colors';
import { t } from './i18n';

/**
 * Middleware centralizado para verificación de permisos
 */
export const Permissions = {
    /**
     * Verifica si el usuario tiene el permiso requerido
     */
    hasPermission(member: GuildMember, permission: bigint): boolean {
        return member.permissions.has(permission);
    },

    /**
     * Verifica si el usuario tiene alguno de los roles de staff
     */
    hasStaffRole(member: GuildMember, staffRoles: string[]): boolean {
        return member.roles.cache.hasAny(...staffRoles);
    },

    /**
     * Verifica jerarquía de roles (no puede actuar sobre alguien con rol igual o superior)
     */
    canActOn(targetMember: GuildMember, actorMember: GuildMember, guildOwnerId: string): boolean {
        if (actorMember.id === guildOwnerId) return true;
        return targetMember.roles.highest.position < actorMember.roles.highest.position;
    },

    /**
     * Crea un embed de error de permisos estándar
     */
    noPermissionEmbed(message: string): EmbedBuilder {
        return new EmbedBuilder()
            .setDescription(`❌ ${message}`)
            .setColor(Colors.ERROR);
    },

    /**
     * Verifica permiso de administrador y responde si no lo tiene
     */
    async checkAdmin(interactionOrMessage: any): Promise<GuildMember | null> {
        const member = interactionOrMessage.member;
        const guildId = interactionOrMessage.guildId || 'es';

        if (!member || !member.permissions.has(PermissionFlagsBits.Administrator)) {
            const embed = this.noPermissionEmbed(await t(guildId, 'permissions.errAdmin'));
            if (interactionOrMessage.isChatInputCommand?.()) {
                interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral }).catch(() => null);
            } else {
                interactionOrMessage.reply({ embeds: [embed] }).catch(() => null);
            }
            return null;
        }
        return member as GuildMember;
    },

    /**
     * Verifica permiso de gestionar mensajes y responde si no lo tiene
     */
    async checkMod(interactionOrMessage: any): Promise<GuildMember | null> {
        const member = interactionOrMessage.member;
        const guildId = interactionOrMessage.guildId || 'es';

        if (!member || !member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            const embed = this.noPermissionEmbed(await t(guildId, 'permissions.errMod'));
            if (interactionOrMessage.isChatInputCommand?.()) {
                interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral }).catch(() => null);
            } else {
                interactionOrMessage.reply({ embeds: [embed] }).catch(() => null);
            }
            return null;
        }
        return member as GuildMember;
    },

    /**
     * Verifica jerarquía y responde si no puede actuar
     */
    async checkHierarchy(interactionOrMessage: any, targetMember: GuildMember, guild: any): Promise<boolean> {
        const actorMember = interactionOrMessage.member;
        const guildId = interactionOrMessage.guildId || 'es';

        if (!this.canActOn(targetMember, actorMember as GuildMember, guild.ownerId)) {
            const embed = this.noPermissionEmbed(await t(guildId, 'permissions.errHierarchy'));
            if (interactionOrMessage.isChatInputCommand?.()) {
                interactionOrMessage.reply({ embeds: [embed], flags: MessageFlags.Ephemeral }).catch(() => null);
            } else {
                interactionOrMessage.reply({ embeds: [embed] }).catch(() => null);
            }
            return false;
        }
        return true;
    }
};

export default Permissions;
