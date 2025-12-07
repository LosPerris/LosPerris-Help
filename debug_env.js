require('dotenv').config();

console.log('--- DEBUG ENV ---');
const token = process.env.DISCORD_TOKEN;
if (!token) {
    console.log('❌ Token is undefined/empty');
} else {
    console.log(`✅ Token found (Length: ${token.length})`);
    console.log(`   First 5 chars: ${token.substring(0, 5)}...`);
    console.log(`   Is placeholder? ${token === 'tu_token_aqui'}`);
}

const sbUrl = process.env.SUPABASE_URL;
if (!sbUrl) console.log('❌ Supabase URL missing');
else console.log(`✅ Supabase URL found: ${sbUrl.substring(0, 15)}...`);

console.log('-----------------');
