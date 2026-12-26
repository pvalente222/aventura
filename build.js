/* gera o index.html a partir de src/  (uso: node build.js) */
const fs = require('fs');
const order = 'core icons sound cloud lore progression gear classes monsters maps chapters mountain journey shop render pets combat loot engine voice cutscene ui admin online petui event social gifts missions arena update main'.split(' ');
const css = fs.readFileSync('src/style.css', 'utf8');
// a versão muda sempre que o conteúdo do jogo muda
const version = require('crypto').createHash('sha256').update([...order.map(f => 'src/' + f + '.js'), 'src/style.css', 'firebase-config.js', 'build.js', 'sw.js'].map(f => fs.readFileSync(f, 'utf8')).join('')).digest('hex').slice(0, 12);
fs.writeFileSync('version.json', JSON.stringify({ v: version }) + '\n');
fs.writeFileSync('index.html', `<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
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
<script>window.APP_VERSION = '${version}';</script>
<script>if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });</script>
` + order.map(f => `<script>\n${fs.readFileSync('src/' + f + '.js', 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n'));
