#!/bin/bash
set -e

# Cargar el entorno de Node/NVM para shells no interactivas (como GitHub Actions)
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

echo "📦 Instalando dependencias..."
npm ci

echo "🔨 Compilando TypeScript..."
npm run build

echo "📋 Verificando comandos..."
npm run deploy

echo "🔁 Reiniciando bot con PM2..."
pm2 restart all

echo "✅ ¡Listo! Bot actualizado y reiniciado."
