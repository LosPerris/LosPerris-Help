import { SlashCommandBuilder, EmbedBuilder, MessageFlags  } from 'discord.js';
import config from '../../config/config';
import { Colors } from '../../utils/colors';
import { randomInt } from 'crypto';
import { t } from '../../utils/i18n';
import { slashDesc, slashOpt } from '../../utils/slashI18n';

export default {
    data: slashDesc(
        new SlashCommandBuilder()
            .setName('generatepassword')
            .addIntegerOption(option =>
                slashOpt(
                    option.setName('longitud').setRequired(false)
                        .addChoices(
                            { name: '6', value: 6 },
                            { name: '8', value: 8 },
                            { name: '12', value: 12 },
                            { name: '16', value: 16 },
                            { name: '24', value: 24 },
                            { name: '32', value: 32 }
                        ),
                    'generatepassword', 'longitud')),
        'generatepassword'
    ),

    async execute(interaction: any, client: any) {
        const guildId = interaction.guildId || 'es';
        const longitud = interaction.options.getInteger('longitud') || 16;
        
        const uppers = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const lowers = 'abcdefghijklmnopqrstuvwxyz';
        const numbers = '0123456789';
        const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
        const allChars = uppers + lowers + numbers + symbols;

        let passwordArray = [];

        passwordArray.push(uppers[randomInt(0, uppers.length)]);
        passwordArray.push(lowers[randomInt(0, lowers.length)]);
        passwordArray.push(numbers[randomInt(0, numbers.length)]);
        passwordArray.push(symbols[randomInt(0, symbols.length)]);

        for (let i = 4; i < longitud; i++) {
            passwordArray.push(allChars[randomInt(0, allChars.length)]);
        }

        for (let i = passwordArray.length - 1; i > 0; i--) {
            const j = randomInt(0, i + 1);
            [passwordArray[i], passwordArray[j]] = [passwordArray[j], passwordArray[i]];
        }

        const password = passwordArray.join('');

        try {
            let nivel = await t(guildId, 'commands.generate_password.levelWeak');
            if (longitud >= 16) nivel = await t(guildId, 'commands.generate_password.levelVerySecure');
            else if (longitud >= 12) nivel = await t(guildId, 'commands.generate_password.levelSecure');
            else if (longitud >= 8) nivel = await t(guildId, 'commands.generate_password.levelModerate');

            const embedDM = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.generate_password.dmTitle'))
                .setDescription(await t(guildId, 'commands.generate_password.dmDesc', { length: longitud, level: nivel, password }))
                .setColor(config.COLOR_GENERAL)
                .setFooter({ text: await t(guildId, 'commands.generate_password.dmFooter') });

            await interaction.user.send({ embeds: [embedDM] });

            const embedConfirm = new EmbedBuilder()
                .setDescription(await t(guildId, 'commands.generate_password.success'))
                .setColor(config.COLOR_GENERAL);

            return interaction.reply({ embeds: [embedConfirm], flags: MessageFlags.Ephemeral });

        } catch (error: any) {
            console.error('Error sending password DM:', error);

            const embed = new EmbedBuilder()
                .setTitle(await t(guildId, 'commands.generate_password.errTitle'))
                .setDescription(await t(guildId, 'commands.generate_password.errDm'))
                .setColor(Colors.ERROR);

            return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    },

    category: '🔐 Seguridad'
};
