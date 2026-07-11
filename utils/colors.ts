/**
 * Paleta de colores centralizada para el bot
 */
export const Colors = {
    // Color principal del bot  :) (configurable desde .env)
    GENERAL: 0xb1443f,

    // Estados principales
    ERROR: 0xFF0000,      // Rojo - errores, acciones negativas
    SUCCESS: 0x00FF00,    // Verde - éxito, confirmaciones
    WARNING: 0xFFA500,    // Naranja - warnings, precaución
    INFO: 0xb1443f,       // Color principal del bot - información neutral

    // Estados secundarios
    MODERATION: 0x9B59B6, // Púrpura - acciones de moderación
    LOG: 0x1ABC9C,       // Turquesa - logs del sistema
    VOICE: 0xE74C3C,     // Rojo coral - canales de voz
    TICKET: 0xF1C40F,    // Amarillo - tickets

    // Alias para compatibilidad
    RED: 0xFF0000,
    GREEN: 0x00FF00,
    ORANGE: 0xFFA500,
    BLUE: 0xb1443f,
    YELLOW: 0xF1C40F,
    PURPLE: 0x9B59B6,
    AQUA: 0x1ABC9C,      // Turquesa - interacciones sociales
    GOLD: 0xFFD700       // Dorado - ganadores, trofeos
};

export default Colors;
