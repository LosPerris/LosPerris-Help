const { Events, AttachmentBuilder, EmbedBuilder } = require('discord.js');
const canvasRenderer = require('../utils/welcome/canvasRenderer');
const config = require('../config/config');

module.exports = {
    name: Events.GuildMemberAdd,
    async execute(member) {
        // 1. Check if welcome channel is configured
        const channelId = config.WELCOME_CHANNEL_ID;
        if (!channelId) return; // Feature disabled if no channel ID

        const channel = member.guild.channels.cache.get(channelId);
        if (!channel) {
            console.error(`❌ Welcome Channel ID ${channelId} not found in guild ${member.guild.name}`);
            return;
        }

        try {
            // 2. Generate Image
            const buffer = await canvasRenderer.generateWelcomeCard(member);
            const attachment = new AttachmentBuilder(buffer, { name: 'welcome-image.png' });

            // 3. Send Message
            // We can add a text message or embed alongside the image
            const embed = new EmbedBuilder()
                .setTitle(`🚀 ¡Bienvenido a ${member.guild.name}!`)
                .setDescription(`Hola ${member}, gracias por unirte. Disfruta tu estancia.`)
                .setColor(config.COLOR_GENERAL || 'Blue')
                .setImage('attachment://welcome-image.png')
                .setTimestamp();

            await channel.send({ content: `${member}`, embeds: [embed], files: [attachment] });

        } catch (error) {
            console.error('❌ Error generating welcome image:', error);
        }
    }
};
