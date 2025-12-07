# Discord Bot - JavaScript Version

Bot de Discord migrado de Python a JavaScript usando Discord.js v14.

## 📋 Características

- ✅ **Comandos Slash** y **Comandos de Prefijo** (`%`)
- ☁️ **Base de datos Supabase (PostgreSQL)** para almacenamiento persistente
- ⚙️ **Comandos de Moderación**: ban, kick, warn, purge, etc.
- ❓ **Comandos de Información**: help, avatar, serverinfo, usuarioinfo
- 😂 **Comandos de Diversión**: gato, saludo
- 🔐 **Comandos de Seguridad**: analizar archivos/URLs, generar contraseñas

## 🚀 Instalación

### Requisitos previos
- Node.js v16.9.0 o superior
- Una cuenta y proyecto en [Supabase](https://supabase.com)

### Pasos de instalación

1. **Instalar dependencias**
   ```bash
   npm install
   ```

2. **Configurar variables de entorno**
   
   Copia el archivo `.env.example` a `.env`:
   ```bash
   copy .env.example .env
   ```
   
   Edita el archivo `.env` y agrega tus credenciales:
   ```env
   DISCORD_TOKEN=tu_token_discord
   SUPABASE_URL=tu_url_supabase
   SUPABASE_KEY=tu_key_supabase
   PREFIX=%
   OWNER_ID=tu_id_aqui
   COLOR_GENERAL=b1443f
   ```

3. **Configurar la Base de Datos**
   - Ve al "SQL Editor" en tu dashboard de Supabase.
   - Ejecuta las consultas SQL proporcionadas en `setup.sql` para crear las tablas necesarias (warnings, user_data, tickets, guild_config, mod_actions).

4. **Iniciar el bot**
   ```bash
   npm start
   ```

## ☁️ Despliegue (Hosting)

Si vas a subir tu bot a un hosting (como Heroku, Railway, Render, etc.):

1. **NO subas el archivo `.env`**: Este archivo es solo para tu PC local. El archivo `.gitignore` ya lo bloquea para que no se suba a GitHub.
2. **Configura las Variables**: En el panel de control de tu hosting, busca una sección llamada **"Environment Variables"**, **"Config Vars"** o **"Secrets"**.
3. **Agrega las mismas variables** que tienes en tu `.env` local:
   - `DISCORD_TOKEN`
   - `SUPABASE_URL`
   - `SUPABASE_KEY` (Usa la clave `service_role` si es posible para evitar errores de RLS)
   - `PREFIX`
   - `OWNER_ID`
   - `COLOR_GENERAL`

## 📁 Estructura del Proyecto

```
js-bot/
├── commands/           # Comandos del bot
│   ├── moderacion/    # Comandos de moderación
│   ├── informacion/   # Comandos informativos
│   ├── fun/           # Comandos de diversión
│   ├── seguridad/     # Comandos de seguridad
│   └── utilidad/      # Comandos de utilidad
├── config/            # Archivos de configuración
│   ├── config.js      # Configuración general
│   └── database.js    # Gestor de base de datos (Supabase)
├── events/            # Eventos del bot
│   ├── ready.js
│   ├── messageCreate.js
│   └── interactionCreate.js
├── data/              # Archivos de datos temporales
├── index.js           # Archivo principal
├── package.json       # Dependencias
├── setup.sql          # SQL para configurar Supabase
└── .env               # Variables de entorno (no incluido en git)
```

## 🎮 Comandos Disponibles

### ⚙️ Moderación
- `/ban` - Banea a un usuario y lo registra en DB
- `/kick` - Expulsa a un usuario y lo registra en DB
- `/warn` - Advierte a un usuario (auto-ban a las 3 advertencias) y guarda en DB
- `/unwarn` - Quita advertencias a un usuario
- `/checkwarns` - Muestra las advertencias de un usuario
- `/purge` - Elimina mensajes en masa
- `/unban` - Desbanea a un usuario (con autocompletado) y registra acción

### ❓ Información
- `/help` - Muestra todos los comandos disponibles
- `/avatar` - Muestra el avatar de un usuario
- `/serverinfo` - Información del servidor
- `/usuarioinfo` - Información detallada de un usuario

### 😂 Diversión
- `/gato` - Muestra una imagen aleatoria de un gato
- `/saludo` - Saluda a un usuario

### 🔐 Seguridad
- `/generar_password` - Genera una contraseña segura
- `/analizar_url` - Analiza una URL para verificar su seguridad
- `/analizar_archivo` - Analiza un archivo adjunto

## 🗄️ Base de Datos

El bot utiliza **Supabase** con las siguientes tablas:

- **warnings**: Almacena advertencias de usuarios
- **user_data**: Datos personalizados de usuarios
- **tickets**: Sistema de tickets
- **guild_config**: Configuración por servidor
- **mod_actions**: Registro de auditoría de moderación

## 🔧 Desarrollo

### Agregar un nuevo comando

1. Crea un archivo en la carpeta correspondiente (ej: `commands/moderacion/micomando.js`)
2. Usa la siguiente estructura:

```javascript
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../../config/database'); // Si necesitas DB

module.exports = {
    // Slash command
    data: new SlashCommandBuilder()
        .setName('micomando')
        .setDescription('Descripción del comando'),
    
    async execute(interaction, client) {
        // Lógica del comando slash
    },
    
    // Prefix command
    name: 'micomando',
    async execute(message, args, client) {
        // Lógica del comando de prefijo
    },
    
    category: '⚙️ Moderación'
};
```

3. El bot cargará automáticamente el comando al reiniciar

## 📝 Notas

- Los comandos slash se sincronizan automáticamente al iniciar el bot
- Asegúrate de tener las credenciales de Supabase correctas en `.env`

## 🤝 Soporte

Si encuentras algún problema o tienes preguntas, contacta al desarrollador.

## 📜 Licencia

ISC
