/* PJLite: instalação somente por ação explícita em Sobre. */
(() => {
  'use strict';
  let deferred = null, installed = false;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iPad|iPhone|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function refresh() {
    const button = document.getElementById('pjlite-install-button');
    if (button) {
      button.disabled = installed || standalone();
      button.textContent = button.disabled ? 'App instalado' : 'Baixar app do PJLite';
    }
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferred = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    refresh();
    const note = document.getElementById('pjlite-install-help');
    if (note) note.textContent = 'PJLite instalado! Abra pelo ícone do seu dispositivo.';
  });
  async function install() {
    const note = document.getElementById('pjlite-install-help');
    if (!note || installed || standalone()) return;
    if (deferred) {
      const event = deferred;
      deferred = null;
      try {
        await event.prompt();
        const choice = await event.userChoice;
        note.textContent = choice.outcome === 'accepted' ? 'Instalação solicitada. Confira o ícone do PJLite.' : 'Instalação cancelada. Você pode tentar novamente pelo menu do navegador.';
      } catch {
        note.textContent = 'Abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial.';
      }
    } else {
      note.textContent = isIOS()
        ? 'No Safari, toque em Compartilhar, depois em Adicionar à Tela de Início e confirme.'
        : 'No Chrome ou Edge, abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial. Se não aparecer, abra o PJLite no navegador principal.';
    }
    refresh();
  }
  function mount() {
    const about = document.querySelector('.lite-about:not(.is-compact)');
    const existing = document.getElementById('pjlite-install-panel');
    if (existing && existing.parentElement !== about) existing.remove();
    if (!about || document.getElementById('pjlite-install-panel')) return;
    const panel = document.createElement('div');
    panel.id = 'pjlite-install-panel';
    panel.className = 'lite-support-panel';
    panel.innerHTML = '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><img src="/pjlite-icon-192.png" alt="" width="56" height="56" style="border-radius:12px;flex-shrink:0"><div><h2 style="margin:0">PJLite no seu dispositivo</h2><p style="margin:4px 0 0">Acesse suas fichas e campanhas direto pelo ícone do app, sem precisar procurar o site.</p></div></div><div class="lite-about-actions" style="margin-top:14px"><button type="button" id="pjlite-install-button" aria-describedby="pjlite-install-help">Baixar app do PJLite</button></div><p class="lite-support-note" id="pjlite-install-help" role="status" aria-live="polite">Instalação gratuita pelo navegador, sem APK ou loja de aplicativos.</p>';
    panel.querySelector('button').addEventListener('click', install);
    about.appendChild(panel);
    refresh();
  }
  const start = () => {
    mount();
    new MutationObserver(mount).observe(document.getElementById('root') || document.body, {childList:true, subtree:true});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
