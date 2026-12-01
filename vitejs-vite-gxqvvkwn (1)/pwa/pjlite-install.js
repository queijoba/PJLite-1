/* PJLite 1.3.0: navegador primeiro. Nenhum banner, prompt ou redirecionamento automático.
 * O usuário pode adicionar o atalho pelo menu do próprio navegador.
 */
(() => {
  'use strict';
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
  });
})();
