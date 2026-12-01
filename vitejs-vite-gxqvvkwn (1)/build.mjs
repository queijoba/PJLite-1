import { BRAND_SVG, renderBrandPng } from './pwa/brand-icons.mjs';
import { mkdir, rm, writeFile, readFile, copyFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Snapshot oficial gerado pelo pipeline da base modular.
// O parâmetro de versão evita que a Vercel reutilize um snapshot HTTP em cache
// quando o branch production-dist recebe uma correção mantendo o mesmo nome.
// Testa o cache offline em uma simulação de queda de rede antes do deploy.
execFileSync(process.execPath, ['pwa/test-offline.mjs'], {stdio: 'inherit'});
const RELEASE_BUILD='923bffae08b7412e2918ddc63fe5f31342fb68b2';
const SNAPSHOT=`https://codeload.github.com/queijoba/litetester1/tar.gz/${RELEASE_BUILD}`;
const archive=join(tmpdir(),'pjlite-production-dist.tar.gz');
const out='dist';

console.log(`PJ Lite: baixando snapshot oficial 1.3.0v Alpha (${RELEASE_BUILD.slice(0,8)})...`);
const response=await fetch(SNAPSHOT,{redirect:'follow',cache:'no-store'});
if(!response.ok) throw new Error(`Falha ao baixar snapshot (${response.status}).`);
await writeFile(archive,Buffer.from(await response.arrayBuffer()));
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
execFileSync('tar',['-xzf',archive,'-C',out,'--strip-components=1'],{stdio:'inherit'});
const marker=await readFile(join(out,'.pjlite-release'),'utf8').catch(()=> '');
if(
 !marker.includes('PJ Lite 1.3.0v Alpha') ||
 !marker.includes('Source: 49cdc3b038be02998cbb9f872f7b7bec13ac6248')
) throw new Error('Snapshot de produção não corresponde à versão 1.3.0 validada.');
console.log(marker.trim());
// O snapshot de produção é baixado acima. A camada PWA é mantida aqui
// para não depender de alterações manuais na branch production-dist.
const pwaHead = [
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
await writeFile(join(out, 'pjlite-sw.js'), serviceWorkerSource.replace('__PJLITE_RELEASE__', RELEASE_BUILD.slice(0, 12)+'-brand1'), 'utf8');
execFileSync(process.execPath, ['--check', join(out, 'pjlite-sw.js')], {stdio:'inherit'});
execFileSync(process.execPath, ['--check', join(out, 'pjlite-offline.js')], {stdio:'inherit'});

await writeFile(join(out,'favicon.svg'),BRAND_SVG,'utf8');
for(const size of [192,512])await writeFile(join(out,'pjlite-icon-'+size+'.png'),renderBrandPng(size));
console.log('PJ Lite: ícones geométricos SVG e PNG 192/512 gerados.');
console.log('PJ Lite: navegador por padrão e modo offline básico preservado. Sem banner de instalação automático.');

console.log('PJ Lite: snapshot de produção pronto em dist/.');
