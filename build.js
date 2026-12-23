/* gera o index.html a partir de src/  (uso: node build.js) */
const fs = require('fs');
const order = 'core sound cloud lore progression monsters maps shop render pets combat loot engine ui admin online arena main'.split(' ');
const css = fs.readFileSync('src/style.css', 'utf8');
fs.writeFileSync('index.html', `<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#160f2e">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta property="og:title" content="A Última Aurora">
<meta property="og:description" content="Aventura 3D no navegador: pets, missões, chefes e baús.">
<meta property="og:image" content="https://pvalente222.github.io/aventura/cover.jpg">
<title>A Última Aurora</title>
<link rel="manifest" href="manifest.json">
<link rel="icon" href="icon.png">
<link rel="apple-touch-icon" href="icon-180.png">
<style>${css}</style>
<div id="app"></div>
<script src="firebase-config.js"></script>
<script>if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');</script>
` + order.map(f => `<script>\n${fs.readFileSync('src/' + f + '.js', 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n'));
