import dotenv from 'dotenv';
dotenv.config();

export const supabaseConfig = {
    // Supabase Credentials
    url: process.env.SUPABASE_URL as string,
    key: process.env.SUPABASE_KEY as string,

    // Helper to validate config
    isValid() {
        return Boolean(this.url && this.key);
    }
};

export default supabaseConfig;
