#!/bin/bash
set -e

# Cargar NVM (shells no interactivas / SSH / GitHub Actions)
export NVM_DIR="$HOME/.nvm"
if [ ! -s "$NVM_DIR/nvm.sh" ]; then
  echo "❌ NVM no está instalado en $NVM_DIR"
  echo "   Instálalo y luego: nvm install 22 && nvm alias default 22"
  exit 1
fi
# shellcheck disable=SC1091
. "$NVM_DIR/nvm.sh"

# Este bot necesita Node >= 22 (@discordjs/voice). Si no está, lo instala.
REQUIRED_NODE="$(cat .nvmrc 2>/dev/null | tr -d '[:space:]' || echo 22)"
echo "🟢 Node requerido: $REQUIRED_NODE (actual del shell: $(node -v 2>/dev/null || echo 'ninguno'))"
nvm install "$REQUIRED_NODE"
nvm use "$REQUIRED_NODE"
nvm alias default "$REQUIRED_NODE"

echo "   Usando $(node -v) / npm $(npm -v)"

echo "📦 Instalando dependencias..."
npm ci

echo "🔨 Compilando TypeScript..."
npm run build

echo "📋 Verificando comandos..."
npm run deploy

echo "🔁 Reiniciando bot con PM2 (mismo Node)..."
# Asegura que PM2 use el node de NVM, no uno viejo del sistema
NODE_BIN="$(command -v node)"
pm2 restart all --update-env || pm2 start ecosystem.config.js
pm2 save

echo "✅ ¡Listo! Bot actualizado con $NODE_BIN ($(node -v))."
