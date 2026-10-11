import { Events, GuildMember, PartialGuildMember } from 'discord.js';
import { cancelAutorole } from '../utils/autorole/autoroleSystem';

export default {
    name: Events.GuildMemberRemove,
    execute(_client: unknown, member: GuildMember | PartialGuildMember) {
        cancelAutorole(member.guild.id, member.id);
    },
};
