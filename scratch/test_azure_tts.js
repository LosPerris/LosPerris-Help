require('dotenv').config();
const axios = require('axios');

async function testTTS() {
    const key = process.env.AZURE_SPEECH_KEY;
    const region = process.env.AZURE_SPEECH_REGION;
    
    if (!key || !region) {
        console.error("Faltan variables de entorno");
        return;
    }

    const url = `https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`;

    try {
        const response = await axios.get(url, {
            headers: {
                'Ocp-Apim-Subscription-Key': key
            }
        });
        const voices = response.data;
        console.log("Total voices:", voices.length);
        const spanish = voices.filter(v => v.Locale.startsWith('es-US') || v.Locale.startsWith('es-MX') || v.Locale.startsWith('es-ES'));
        for (const v of spanish) {
            console.log(v.Name, v.ShortName);
        }
    } catch (e) {
        console.error("❌ Error fetching voices:", e.message);
    }
}

testTTS();
