import { BRAND_SVG, renderBrandPng } from './pwa/brand-icons.mjs';
import { mkdir, rm, writeFile, readFile, copyFile, cp, mkdtemp } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Snapshot oficial gerado pelo pipeline da base modular.
// O parâmetro de versão evita que a Vercel reutilize um snapshot HTTP em cache
// quando o branch production-dist recebe uma correção mantendo o mesmo nome.
// Testa o cache offline em uma simulação de queda de rede antes do deploy.
execFileSync(process.execPath, ['pwa/test-offline.mjs'], {stdio: 'inherit'});
const RELEASE_BUILD='712fd7d32b6b3a752b43cbe20cb6a56860cd2d73';
const SNAPSHOT=`https://codeload.github.com/queijoba/litetester1/tar.gz/${RELEASE_BUILD}`;
const sourceDir=await mkdtemp(join(tmpdir(),'pjlite-source-'));
const archive=join(sourceDir,'source.tar.gz');
const source=join(sourceDir,'src');
const out='dist';
try {
 console.log(`PJ Lite: compilando fonte oficial 1.4.4v Alpha (${RELEASE_BUILD.slice(0,8)})...`);
 const response=await fetch(SNAPSHOT,{redirect:'follow',cache:'no-store'});
 if(!response.ok) throw new Error(`Falha ao baixar fonte (${response.status}).`);
 await writeFile(archive,Buffer.from(await response.arrayBuffer()));
 await mkdir(source,{recursive:true});
 execFileSync('tar',['-xzf',archive,'-C',source,'--strip-components=1'],{stdio:'inherit'});
 execFileSync('npm',['install','--include=dev','--no-audit','--no-fund'],{cwd:source,stdio:'inherit'});
 execFileSync('npm',['run','build'],{cwd:source,stdio:'inherit'});
 const built=join(source,'dist');
 await readFile(join(built,'index.html'),'utf8');
 await rm(out,{recursive:true,force:true});
 await cp(built,out,{recursive:true});
 await writeFile(join(out,'.pjlite-release'),`PJ Lite 1.4.4v Alpha\nSource: ${RELEASE_BUILD}\n`,'utf8');
} finally {
 await rm(sourceDir,{recursive:true,force:true});
}
// O snapshot de produção é baixado acima. A camada PWA é mantida aqui
// para não depender de alterações manuais na branch production-dist.
const responsiveSheetCss = "/* PJLite: responsive sheet headers. Keep progression in normal layout flow. */\n@media (max-width: 760px){\nbody .ordem-sheet .ordem-hero.ordem-dossier-hero{display:grid!important;grid-template-columns:48px minmax(0,1fr)!important;grid-auto-flow:row!important;align-items:start!important;justify-content:stretch!important;gap:10px!important;padding:12px!important}\nbody .ordem-sheet .ordem-dossier-hero>.ordem-seal{grid-column:1!important;grid-row:1!important;position:relative!important;inset:auto!important;transform:none!important;max-width:48px!important}\nbody .ordem-sheet .ordem-dossier-hero>.ordem-dossier-brand{grid-column:2!important;grid-row:1!important;position:static!important;width:auto!important;max-width:none!important;min-width:0!important;transform:none!important;text-align:left!important}\nbody .ordem-sheet .ordem-dossier-hero>.ordem-dossier-brand :is(h2,p,.ordem-kicker){max-width:100%!important;width:auto!important;white-space:normal!important;word-break:normal!important;overflow-wrap:anywhere!important}\nbody .ordem-sheet .ordem-dossier-hero>.ordem-dossier-brand h2{font-size:clamp(17px,5vw,25px)!important;line-height:1.12!important}\nbody .ordem-sheet .ordem-dossier-hero>.ordem-progression-badges{grid-column:1/-1!important;grid-row:2!important;position:static!important;inset:auto!important;transform:none!important;margin:0!important;width:100%!important;display:flex!important;justify-content:flex-start!important;align-items:center!important;flex-wrap:wrap!important;gap:8px!important}\nbody .ordem-sheet .ordem-dossier-hero .ordem-progression-badges>:is(.ordem-nex,.ordem-level-badge){position:static!important;inset:auto!important;transform:none!important;margin:0!important;flex:0 1 auto!important;max-width:100%!important}\nbody .ordem-sheet .ordem-file-ribbon{display:flex!important;flex-wrap:wrap!important;gap:6px!important;white-space:normal!important}\nbody .ordem-sheet .ordem-tabs{max-width:100%;overflow-x:auto}\n}\n";
await writeFile(join(out,'pjlite-sheet-mobile.css'),responsiveSheetCss,'utf8');
const pwaHead = [
  '    <link rel="stylesheet" href="/pjlite-sheet-mobile.css?v=1">',
  '    <link rel="manifest" href="/manifest.webmanifest">',
  '    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=dado-1">',
  '    <link rel="apple-touch-icon" href="/pjlite-icon-192.png">',
  '    <script defer src="/pjlite-install.js"></script>',
  '    <script defer src="/pjlite-offline.js"></script>'
].join('\n');

const htmlPath = join(out, 'index.html');
const html = (await readFile(htmlPath, 'utf8')).replace(/<link\b[^>]*\brel=["'](?:shortcut )?icon["'][^>]*>/gi,'');
if (!/<\/head>/i.test(html)) {
  throw new Error('Snapshot PJlite sem fechamento de <head>, PWA não injetada.');
}
if (/rel=["']manifest["']/i.test(html)) {
  throw new Error('Snapshot PJlite já tem manifesto; revise para evitar conflito.');
}
await writeFile(htmlPath, html.replace(/<\/head>/i, pwaHead + '\n</head>'), 'utf8');

for (const filename of ['manifest.webmanifest', 'pjlite-install.js', 'pjlite-offline.js']) {
  await copyFile(new URL('./pwa/' + filename, import.meta.url), join(out, filename));
}
const serviceWorkerSource = await readFile(new URL('./pwa/pjlite-sw.js', import.meta.url), 'utf8');
await writeFile(join(out, 'pjlite-sw.js'), serviceWorkerSource.replace('__PJLITE_RELEASE__', RELEASE_BUILD.slice(0, 12)+'-brand2-install-mobile1-campaign1-banners140-achievements1-combat2-token1-grid2-mobile2-campaign144-quests1-banner2-community1-groups2-sharing3-icons2-artpack'), 'utf8');
execFileSync(process.execPath, ['--check', join(out, 'pjlite-sw.js')], {stdio:'inherit'});
execFileSync(process.execPath, ['--check', join(out, 'pjlite-offline.js')], {stdio:'inherit'});

await writeFile(join(out,'favicon.svg'),BRAND_SVG,'utf8');
for(const size of [192,512])await writeFile(join(out,'pjlite-icon-'+size+'.png'),renderBrandPng(size));
console.log('PJ Lite: ícones geométricos SVG e PNG 192/512 gerados.');
console.log('PJ Lite: modo offline preservado. Instalação voluntária disponível em Sobre.');

console.log('PJ Lite: snapshot de produção pronto em dist/.');
