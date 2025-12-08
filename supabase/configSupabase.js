require('dotenv').config();

module.exports = {
    // Supabase Credentials
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_KEY,

    // Helper to validate config
    isValid() {
        return this.url && this.key;
    }
};
