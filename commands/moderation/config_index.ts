// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import logsLogic from './setlogs';
import confessionsLogic from './setconfessions';
import logsToggleLogic from './logstoggle';
import logsViewLogic from './logsview';

export default {
    category: '⚙️ Configuración',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('config')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('logs'), 'config', 'logs'), 'config', 'logs')
                .addChannelOption(option => slashSubOpt(option.setName('canal').setRequired(true), 'config', 'logs', 'canal'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('logs_toggle'), 'config', 'logs_toggle'), 'config', 'logs_toggle')
                .addStringOption(option => slashSubOpt(option.setName('tipo').setRequired(true).setAutocomplete(true), 'config', 'logs_toggle', 'tipo'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('logs_ver'), 'config', 'logs_ver'), 'config', 'logs_ver')
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('confessions'), 'config', 'confessions'), 'config', 'confessions')
                .addChannelOption(option => slashSubOpt(option.setName('canal').setRequired(true), 'config', 'confessions', 'canal'))
            ),
        'config'
    ),

    async autocomplete(interaction: any) {
        const subcommand = interaction.options.getSubcommand();
        
        if (subcommand === 'logs_toggle') {
            const focused = interaction.options.getFocused();
            const choices = [
                { name: '➕ role_add - Rol añadido', value: 'role_add' },
                { name: '➖ role_remove - Rol quitado', value: 'role_remove' },
                { name: '🗑️ message_delete - Mensaje borrado', value: 'message_delete' },
                { name: '✏️ message_edit - Mensaje editado', value: 'message_edit' },
                { name: '🔊 voice_join - Entrada a voz', value: 'voice_join' },
                { name: '🔇 voice_leave - Salida de voz', value: 'voice_leave' }
            ];
            
            const filtered = choices.filter(c => c.name.toLowerCase().includes(focused.toLowerCase()) || c.value.toLowerCase().includes(focused.toLowerCase()));
            await interaction.respond(filtered.slice(0, 25));
        }
    },

    async execute(interaction: any, client: any) {
        const subcommand = interaction.options.getSubcommand();
        if (subcommand === 'logs') (await logsLogic.execute as any)(interaction, client);
        if (subcommand === 'logs_toggle') (await logsToggleLogic.execute as any)(interaction, client);
        if (subcommand === 'logs_ver') (await logsViewLogic.execute as any)(interaction, client);
        if (subcommand === 'confessions') (await confessionsLogic.execute as any)(interaction, client);
    }
};
