module.exports = {
  apps : [{
    name: "losperris-bot",
    script: "./dist/index.js",
    watch: false,
    max_memory_restart: "400M", // Reiniciar preventivamente si pasa de 400MB
    node_args: "--max-old-space-size=256", // Limitar la RAM base de Node.js (GC agresivo)
    env: {
      NODE_ENV: "production",
    },
    error_file: "logs/err.log",
    out_file: "logs/out.log",
    log_date_format: "YYYY-MM-DD HH:mm:ss"
  }]
};
