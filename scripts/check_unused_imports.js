const fs = require('fs');
const path = require('path');

const issues = [];

function walk(dir) {
    for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isDirectory()) {
            if (!['node_modules', 'dist', '.git'].includes(f)) walk(p);
        } else if (p.endsWith('.ts')) {
            checkFile(p);
        }
    }
}

function checkFile(file) {
    const content = fs.readFileSync(file, 'utf8');
    const importRe = /^import\s+(?:type\s+)?(?:\{([^}]+)\}|(\w+)(?:\s*,\s*\{([^}]+)\})?)\s+from\s+['"]([^'"]+)['"]/gm;
    let m;
    while ((m = importRe.exec(content)) !== null) {
        const defaultName = m[2];
        const namedBlock = m[1] || m[3] || '';
        const names = [];
        if (defaultName) names.push(defaultName);
        for (const part of namedBlock.split(',')) {
            const trimmed = part.trim();
            if (!trimmed || trimmed.startsWith('type ')) continue;
            names.push(trimmed.split(/\s+as\s+/)[0].trim());
        }
        for (const name of names) {
            if (!name) continue;
            const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp('\\b' + escaped + '\\b', 'g');
            const count = (content.match(re) || []).length;
            if (count <= 1) {
                issues.push({ file, name, from: m[4] || m[5] });
            }
        }
    }
}

walk(path.join(__dirname, '..'));

console.log('Potential unused imports:', issues.length);
for (const i of issues) {
    console.log(`${i.file}: ${i.name} (from ${i.from})`);
}
