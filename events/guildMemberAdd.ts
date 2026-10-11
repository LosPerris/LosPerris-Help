import { Events, GuildMember } from 'discord.js';
import { handleAutoroleJoin } from '../utils/autorole/autoroleSystem';

export default {
    name: Events.GuildMemberAdd,
    async execute(_client: unknown, member: GuildMember) {
        await handleAutoroleJoin(member);
    },
};
