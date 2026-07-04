#!/bin/bash
echo "🔄 Actualizando código desde GitHub..."
git pull

echo "📦 Instalando dependencias..."
npm install

echo "🔨 Compilando TypeScript..."
npm run build

echo "📋 Verificando comandos..."
npm run deploy

echo "🔁 Reiniciando bot con PM2..."
pm2 restart all

echo "✅ ¡Listo! Bot actualizado y reiniciado."
