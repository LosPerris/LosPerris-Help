const { GlobalFonts, createCanvas, loadImage } = require('@napi-rs/canvas');
const path = require('path');
const config = require('../../config/config');

// Register a standard font if available, or rely on system fonts
// For now, we rely on system "Arial" or similar. 
// If you want custom fonts, we'd need to register them here.
GlobalFonts.registerFromPath(path.join(__dirname, '../../assets/fonts/Poppins-Bold.ttf'), 'Poppins');
// Assuming fonts might not exist, we'll fallback to sans-serif safely in code.

module.exports = {
    generateWelcomeCard: async (member) => {
        const canvas = createCanvas(1024, 450);
        const ctx = canvas.getContext('2d');

        // 1. Background Logic
        // We need to fetch the full user to get the banner (it's not always cached)
        const user = await member.user.fetch(true).catch(() => member.user);
        const bannerURL = user.bannerURL({ extension: 'png', size: 1024 });

        // Try User Banner -> Config BG -> Fallback Gradient
        let background = null;
        if (bannerURL) {
            background = await loadImage(bannerURL).catch(() => null);
        }

        if (!background) {
            background = await loadImage(config.WELCOME_BG).catch(() => null);
        }

        if (background) {
            // Draw background (cover coverage)
            // We want to simulate 'object-fit: cover' centered
            const hRatio = canvas.width / background.width;
            const vRatio = canvas.height / background.height;
            const ratio = Math.max(hRatio, vRatio);
            const centerShift_x = (canvas.width - background.width * ratio) / 2;
            const centerShift_y = (canvas.height - background.height * ratio) / 2;

            ctx.drawImage(background, 0, 0, background.width, background.height,
                centerShift_x, centerShift_y, background.width * ratio, background.height * ratio);
        } else {
            // Fallback Gradient
            const grd = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grd.addColorStop(0, '#0f0c29');
            grd.addColorStop(0.5, '#302b63');
            grd.addColorStop(1, '#24243e');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // 2. Glassmorphism Layer
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'; // Reduced opacity
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // 4. Avatar (Circular)
        const avatarURL = member.user.displayAvatarURL({ extension: 'png', size: 512 });
        const avatar = await loadImage(avatarURL);

        ctx.save();
        ctx.beginPath();
        ctx.arc(512, 160, 100, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(avatar, 412, 60, 200, 200);
        ctx.restore();

        // Avatar Border
        ctx.beginPath();
        ctx.arc(512, 160, 100, 0, Math.PI * 2, true);
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // 5. Text
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';

        // Title
        ctx.font = 'bold 72px sans-serif'; // Fallback to sans-serif
        ctx.fillText('BIENVENIDO', 512, 340);

        // Username
        ctx.font = '40px sans-serif';
        ctx.fillStyle = '#cccccc';
        ctx.fillText(member.user.tag.toUpperCase(), 512, 400);

        return canvas.encode('png');
    }
};
