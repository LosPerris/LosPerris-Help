// @ts-nocheck
import { SlashCommandBuilder, PermissionFlagsBits, ChannelType } from 'discord.js';
import { slashDesc, slashSubName, slashSubDesc, slashSubOpt } from '../../utils/slashI18n';
import logsLogic from './setlogs';
import confessionsLogic from './setconfessions';
import logsToggleLogic from './logstoggle';
import logsViewLogic from './logsview';
import {
    executePanel,
    executeVer,
    executeWarnConfig,
    executeModConfig,
    executeAntispamConfig,
} from './config_settings';

export default {
    category: '⚙️ Configuración',
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('config')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('panel'), 'config', 'panel'), 'config', 'panel')
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('ver'), 'config', 'ver'), 'config', 'ver')
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('warn'), 'config', 'warn'), 'config', 'warn')
                    .addBooleanOption(option => slashSubOpt(option.setName('publico').setRequired(false), 'config', 'warn', 'publico'))
                    .addChannelOption(option =>
                        slashSubOpt(
                            option
                                .setName('canal')
                                .setRequired(false)
                                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
                            'config', 'warn', 'canal'
                        )
                    )
                    .addBooleanOption(option => slashSubOpt(option.setName('dm').setRequired(false), 'config', 'warn', 'dm'))
                    .addBooleanOption(option => slashSubOpt(option.setName('auto_ban').setRequired(false), 'config', 'warn', 'auto_ban'))
                    .addIntegerOption(option =>
                        slashSubOpt(
                            option.setName('umbral').setRequired(false).setMinValue(1).setMaxValue(50),
                            'config', 'warn', 'umbral'
                        )
                    )
                    .addStringOption(option =>
                        slashSubOpt(
                            option.setName('titulo').setRequired(false).setMaxLength(256),
                            'config', 'warn', 'titulo'
                        )
                    )
                    .addStringOption(option =>
                        slashSubOpt(
                            option.setName('texto').setRequired(false).setMaxLength(2000),
                            'config', 'warn', 'texto'
                        )
                    )
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('mod'), 'config', 'mod'), 'config', 'mod')
                    .addChannelOption(option =>
                        slashSubOpt(
                            option
                                .setName('canal')
                                .setRequired(false)
                                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
                            'config', 'mod', 'canal'
                        )
                    )
                    .addBooleanOption(option => slashSubOpt(option.setName('ban_publico').setRequired(false), 'config', 'mod', 'ban_publico'))
                    .addBooleanOption(option => slashSubOpt(option.setName('ban_dm').setRequired(false), 'config', 'mod', 'ban_dm'))
                    .addBooleanOption(option => slashSubOpt(option.setName('kick_publico').setRequired(false), 'config', 'mod', 'kick_publico'))
                    .addBooleanOption(option => slashSubOpt(option.setName('kick_dm').setRequired(false), 'config', 'mod', 'kick_dm'))
                    .addBooleanOption(option => slashSubOpt(option.setName('timeout_publico').setRequired(false), 'config', 'mod', 'timeout_publico'))
                    .addBooleanOption(option => slashSubOpt(option.setName('timeout_dm').setRequired(false), 'config', 'mod', 'timeout_dm'))
                    .addBooleanOption(option => slashSubOpt(option.setName('unwarn_publico').setRequired(false), 'config', 'mod', 'unwarn_publico'))
                    .addBooleanOption(option => slashSubOpt(option.setName('unwarn_dm').setRequired(false), 'config', 'mod', 'unwarn_dm'))
                    .addBooleanOption(option => slashSubOpt(option.setName('unban_publico').setRequired(false), 'config', 'mod', 'unban_publico'))
            )
            .addSubcommand(subcommand =>
                slashSubDesc(slashSubName(subcommand.setName('antispam'), 'config', 'antispam'), 'config', 'antispam')
                    .addBooleanOption(option => slashSubOpt(option.setName('activado').setRequired(false), 'config', 'antispam', 'activado'))
                    .addIntegerOption(option =>
                        slashSubOpt(
                            option.setName('limite').setRequired(false).setMinValue(3).setMaxValue(20),
                            'config', 'antispam', 'limite'
                        )
                    )
                    .addIntegerOption(option =>
                        slashSubOpt(
                            option.setName('ventana').setRequired(false).setMinValue(1).setMaxValue(15),
                            'config', 'antispam', 'ventana'
                        )
                    )
                    .addIntegerOption(option =>
                        slashSubOpt(
                            option.setName('avisos').setRequired(false).setMinValue(1).setMaxValue(10),
                            'config', 'antispam', 'avisos'
                        )
                    )
                    .addIntegerOption(option =>
                        slashSubOpt(
                            option.setName('mute').setRequired(false).setMinValue(1).setMaxValue(60),
                            'config', 'antispam', 'mute'
                        )
                    )
            )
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
        if (subcommand === 'panel') return executePanel(interaction);
        if (subcommand === 'ver') return executeVer(interaction);
        if (subcommand === 'warn') return executeWarnConfig(interaction);
        if (subcommand === 'mod') return executeModConfig(interaction);
        if (subcommand === 'antispam') return executeAntispamConfig(interaction);
        if (subcommand === 'logs') (await logsLogic.execute as any)(interaction, client);
        if (subcommand === 'logs_toggle') (await logsToggleLogic.execute as any)(interaction, client);
        if (subcommand === 'logs_ver') (await logsViewLogic.execute as any)(interaction, client);
        if (subcommand === 'confessions') (await confessionsLogic.execute as any)(interaction, client);
    }
};
