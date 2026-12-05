import type { PasswordLoginParameters } from './pin-auth.ts'
import { LOGIN_BRAND_SVG } from './login-brand.ts'

const loginBrand = LOGIN_BRAND_SVG.replace('<svg ', '<svg role="img" aria-label="Luquisound" ')

type PinLoginError = 'invalid' | 'rate-limit' | 'unavailable'

function errorMessage(error: PinLoginError | undefined): string {
  if (error === 'invalid') return 'Contraseña incorrecta. Revisala e intentá de nuevo.'
  if (error === 'rate-limit') return 'Esperá un momento antes de volver a intentar.'
  if (error === 'unavailable') return 'No se pudo ingresar. Intentá de nuevo más tarde.'
  return ''
}

function validParameters(value: PasswordLoginParameters | undefined): value is PasswordLoginParameters {
  if (!value || value.iterations !== 600000 || !/^[A-Za-z0-9_-]{22}$/.test(value.salt)) return false
  const bytes = atob(value.salt.replace(/-/g, '+').replace(/_/g, '/') + '==')
  return bytes.length === 16 && btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === value.salt
}

export function renderPinLoginPage(error?: PinLoginError, status?: number, parameters?: PasswordLoginParameters): Response {
  const ready = validParameters(parameters)
  const message = errorMessage(ready ? error : 'unavailable')
  const responseStatus = status ?? (!ready ? 503 : error === 'invalid' ? 401 : error === 'rate-limit' ? 429 : error === 'unavailable' ? 503 : 200)
  const nonce = ready ? btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))) : ''
  const script = ready ? `<script nonce="${nonce}">
(() => {
  const parameters = ${JSON.stringify(parameters)};
  const form = document.getElementById('login-form');
  const password = document.getElementById('password');
  const credential = document.getElementById('credential');
  const button = document.getElementById('login-submit');
  const error = document.getElementById('password-error');
  let busy = false;
  const fail = () => {
    credential.value = '';
    error.textContent = 'No se pudo ingresar. Intentá de nuevo más tarde.';
    error.hidden = false;
  };
  if (!globalThis.crypto?.subtle) { fail(); return; }
  button.disabled = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    const entered = password.value;
    const characters = Array.from(entered);
    if (characters.length < 11 || characters.length > 128 || characters.some((character) => {
      const code = character.codePointAt(0);
      return code < 32 || code === 127 || (code >= 55296 && code <= 57343);
    })) {
      error.textContent = 'Usá entre 11 y 128 caracteres, sin saltos de línea.';
      error.hidden = false;
      return;
    }
    busy = true;
    credential.value = '';
    button.disabled = true;
    button.textContent = 'Ingresando…';
    form.setAttribute('aria-busy', 'true');
    error.hidden = true;
    try {
      const salt = Uint8Array.from(atob(parameters.salt.replace(/-/g, '+').replace(/_/g, '/') + '=='), (character) => character.charCodeAt(0));
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(entered), 'PBKDF2', false, ['deriveBits']);
      const result = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: parameters.iterations }, key, 256));
      credential.value = btoa(String.fromCharCode(...result)).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
      password.value = '';
      HTMLFormElement.prototype.submit.call(form);
    } catch {
      fail();
      busy = false;
      button.disabled = false;
      button.textContent = 'Ingresar';
      form.removeAttribute('aria-busy');
    }
  });
})();
</script>` : ''
  const html = `<!doctype html>
<html lang="es-AR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <link rel="icon" type="image/svg+xml" href="https://luquisound.com/assets/favicon.svg" sizes="any">
  <title>Ingresar al cotizador | Luquisound</title>
  <style>
    html { box-sizing: border-box; color-scheme: dark; }
    *, *::before, *::after { box-sizing: inherit; }
    body { margin: 0; min-height: 100svh; background: #0b0b0a; color: #f7f6ef;
      font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; -webkit-text-size-adjust: 100%; }
    .shell { width: min(100%, 1120px); min-height: 100svh; margin: auto; display: flex; flex-direction: column;
      padding: max(24px, env(safe-area-inset-top)) max(clamp(20px, 5vw, 64px), env(safe-area-inset-right))
      max(20px, env(safe-area-inset-bottom)) max(clamp(20px, 5vw, 64px), env(safe-area-inset-left)); }
    .mast, .foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .mast { min-height: 46px; padding-bottom: 18px; border-bottom: 1px solid #292924; }
    .brand { width: clamp(130px, 21vw, 195px); }
    .brand svg { display: block; width: 100%; height: auto; }
    .private, .eyebrow, .foot { color: #b8b6a9; font-size: 11px; font-weight: 650; letter-spacing: .12em; text-transform: uppercase; }
    .private { display: flex; gap: 8px; align-items: center; }
    .private::before { content: ""; width: 6px; height: 6px; border: 1px solid #e4c300; border-radius: 50%; }
    .layout { flex: 1; display: grid; grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr); gap: clamp(28px, 7vw, 94px);
      align-content: center; align-items: center; padding: clamp(30px, 8vh, 96px) 0; }
    .intro { min-width: 0; }
    .eyebrow { color: #e3c531; margin: 0 0 12px; }
    h1 { font-size: clamp(56px, 8vw, 104px); letter-spacing: -.085em; line-height: .96; margin: 0; font-weight: 760; }
    .intro > p:not(.eyebrow) { margin: 20px 0 0; color: #b8b6a9; max-width: 34ch; }
    .panel { width: 100%; min-width: 0; padding: clamp(20px, 4vw, 34px); background: #171714;
      border: 1px solid #35352d; border-radius: 14px; box-shadow: 0 16px 50px #0005; }
    h2 { margin: 0 0 23px; font-size: 22px; line-height: 1.2; letter-spacing: -.035em; }
    label { display: block; margin-bottom: 8px; font-size: 14px; font-weight: 650; }
    input[type="password"] { display: block; width: 100%; min-width: 0; min-height: 52px; padding: 10px 13px;
      border: 1px solid #77746a; border-radius: 8px; background: #0e0e0d; color: #f7f6ef; font: inherit; }
    input::placeholder { color: #aaa89b; }
    input:focus-visible, button:focus-visible { outline: 2px solid #ffdb12; outline-offset: 3px; }
    .error { margin: 12px 0 0; padding: 10px 12px; border-left: 3px solid #ffda00; background: #302713; color: #fff0c0; font-size: 14px; }
    [hidden] { display: none; }
    button { width: 100%; min-height: 48px; margin-top: 16px; padding: 10px 14px; border: 1px solid transparent;
      border-radius: 8px; background: #ffda00; color: #17160a; font: inherit; font-weight: 750; cursor: pointer;
      touch-action: manipulation; transition: background-color .15s ease; }
    button:not(:disabled):hover { background: #ffe44b; }
    button:disabled { background: #55503b; color: #fff; cursor: default; }
    .remember { margin: 16px 0 0; color: #b8b6a9; font-size: 13px; }
    .foot { border-top: 1px solid #292924; padding-top: 15px; }
    @media (max-width: 760px) {
      .layout { grid-template-columns: 1fr; align-content: start; gap: 26px; padding: 32px 0; }
      h1 { font-size: clamp(46px, 10.8vw, 72px); }
      .intro > p:not(.eyebrow) { margin-top: 12px; }
      .motif { display: none !important; }
    }
    @media (prefers-reduced-motion: reduce) { button { transition: none; } }
    body { background: radial-gradient(ellipse at 0% 80%, #201b12 0, #0b0b0a 54%); }
    h1 { font-size: clamp(47px, 7.2vw, 89px); }
    .motif { display: grid; gap: 12px; border: 1px solid #4a4230; border-radius: 6px;
      border-top: 3px solid #be9c13; width: min(88%, 284px); margin-top: 32px; padding: 17px;
      background: linear-gradient(135deg, #211e14, #151410); transform: rotate(-3deg); transform-origin: left bottom; }
    .motif span { height: 5px; background: linear-gradient(90deg, #5a5340 50%, transparent 50% 81%, #6a5b34 81%); border-radius: 2px; }
    .motif span:first-child { width: 40%; background: #8d793e; height: 7px; }
    .motif span:last-child { height: 20px; border-top: 1px solid #524938; background: none; position: relative; }
    .motif span:last-child::after { content: ""; position: absolute; width: 36%; height: 6px; right: 0; bottom: 0; background: #bc9a2b; border-radius: 2px; }
    @media (max-width: 760px) { h1 { font-size: clamp(42px, 10.8vw, 70px); } }
  </style>
</head>
<body>
  <main class="shell" aria-labelledby="login-title">
    <header class="mast">
      <div class="brand">${loginBrand}</div>
      <span class="private">Acceso privado</span>
    </header>
    <div class="layout">
      <div class="intro">
        <p class="eyebrow">Presupuestos · Luquisound</p>
        <h1 id="login-title">Cotizador</h1>
        <p>Armá presupuestos y retomá los que ya guardaste.</p>
        <div class="motif" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
      </div>
      <section class="panel" aria-labelledby="access-title">
        <h2 id="access-title">Iniciar sesión</h2>
        <form id="login-form" action="/login" method="post">
          <label for="password">Contraseña de acceso</label>
          <input id="password" type="password" minlength="11" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" autofocus required${ready ? '' : ' disabled'} placeholder="Ingresá tu contraseña" aria-invalid="${error === 'invalid' ? 'true' : 'false'}" aria-describedby="password-error">
          <input id="credential" name="credential" type="hidden" value="">
          <div aria-live="polite" aria-atomic="true"><p id="password-error" class="error" role="alert"${message ? '' : ' hidden'}>${message}</p></div>
          <button id="login-submit" type="submit" disabled>Ingresar</button>
          <noscript><p class="error">Activá JavaScript en este navegador para ingresar.</p></noscript>
        </form>
        <p class="remember">Tu acceso queda recordado durante 30 días en este navegador.</p>
      </section>
    </div>
    <footer class="foot">Presupuestos Luquisound</footer>
  </main>
  ${script}
</body>
</html>`

  return new Response(html, {
    status: responseStatus,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'CDN-Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; img-src https://luquisound.com/assets/favicon.svg; style-src 'unsafe-inline'; ${ready ? `script-src 'nonce-${nonce}'; ` : ''}form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'same-origin',
    },
  })
}
