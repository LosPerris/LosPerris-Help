# 🛠️ Comandos Útiles para la VM (SSH)

Aquí tienes tu "acordeón" con los comandos más importantes que necesitarás usar en la consola de Google Cloud para administrar tu bot.

---

## 📂 Navegación y Archivos
*Antes de correr cualquier comando de Node/PM2, debes asegurarte de estar en la carpeta del bot.*

| Comando | Para qué sirve |
|---------|----------------|
| `pwd` | Te dice en qué carpeta estás actualmente. |
| `ls` | Muestra una lista de las carpetas y archivos donde estás parado. |
| `cd bot` | Entra a la carpeta llamada `bot` (reemplaza "bot" por tu nombre real). |
| `cd ~` | Te regresa a la carpeta inicial/raíz de tu usuario. |
| `nano .env` | Abre el editor de texto en la consola para ver/editar tu archivo `.env`. (Presiona `Ctrl+X` y luego `Y` para salir y guardar). |

---

## 📦 Actualizaciones de Código (NPM)
*Usa estos comandos cuando subas código nuevo desde tu computadora a la VM.*

| Comando | Para qué sirve |
|---------|----------------|
| `npm install` | Instala librerías nuevas que hayas agregado en el `package.json`. |
| `npm run build` | **Obligatorio** si hiciste cambios en archivos `.ts`. Esto compila todo y lo manda a la carpeta `/dist`. |

---

## 🤖 Control del Bot (PM2)
*PM2 es tu administrador de procesos. Es el que mantiene el bot encendido 24/7.*

| Comando | Para qué sirve |
|---------|----------------|
| `pm2 status` | Muestra una tabla con el estado del bot (si está online, cuánta RAM usa, etc). |
| `pm2 logs` | Muestra la consola en vivo del bot. Aquí verás los errores, advertencias y los mensajes de `console.log`. Presiona `Ctrl+C` para salir. |
| `pm2 restart all` | Reinicia el bot (o todos los bots si tienes varios). Útil después de correr `npm run build` para aplicar los cambios. |
| `pm2 stop all` | Apaga el bot de forma segura. |
| `pm2 delete 0` | Borra de la lista el proceso con el ID 0. (Usa `pm2 status` para ver el ID). |
| `pm2 flush` | Limpia el historial de los logs para que la lectura sea más limpia. |
| `pm2 save` | Guarda la configuración actual para que el bot inicie automáticamente si se reinicia la VM. |

---

## 💡 ¿Qué hacer cada vez que subes código nuevo?
Este es el único proceso (el "Combo Mágico") que debes hacer en la consola cada vez que agregas un comando o modificas el código:

1. **`cd bot`** (Asegúrate de entrar a la carpeta)
2. **`npm run build`** (Traduce el código nuevo de TypeScript a JavaScript)
3. **`pm2 restart all`** (Reinicia el bot para que lea los cambios)

*(Ojo: solo necesitas usar `npm install` antes del build si agregaste una librería externa nueva en el package.json).*
