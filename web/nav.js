/* Laudos IMMQM · menu comum (Início, VOP, Teste genético).
   Uso: <script src="../nav.js" data-ativo="vop"></script> logo após <body>.
   Só navegação: não aparece na impressão e não mexe no laudo. */
(function () {
  var s = document.currentScript, ativo = (s && s.dataset.ativo) || '';
  var base = (s && s.getAttribute('src') || '').replace(/nav\.js.*$/, '');
  var itens = [
    { id: 'inicio', rot: 'Início', href: base || './', d: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
    { id: 'vop', rot: 'VOP', href: base + 'vop/', d: 'M3 12h4l2-5 4 10 2-5h6' },
    { id: 'genetico', rot: 'Genético', href: base + 'genetico/', d: 'M7 3c0 6 10 6 10 12s-10 3-10 6M17 3c0 6-10 6-10 12s10 3 10 6M8 7h8M8 17h8' }
  ];
  var css = '' +
    '.lx-nav{position:fixed;z-index:50;left:0;top:0;bottom:0;width:84px;background:#0A1636;border-right:1px solid #1E2E5C;display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 0}' +
    '.lx-nav .lx-logo{width:40px;margin:2px 0 14px}' +
    '.lx-nav a{width:66px;min-height:62px;border-radius:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-decoration:none;color:#A9B0C8;font:500 10px "IBM Plex Mono",monospace;letter-spacing:.6px;text-transform:uppercase}' +
    '.lx-nav a:hover,.lx-nav a:focus-visible{color:#E3C45A;outline:none;background:#10214F}' +
    '.lx-nav a.on{background:#C9A227;color:#0A1636}' +
    '.lx-nav svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.8}' +
    'body.lx-com-nav{padding-left:84px}' +
    '@media (max-width:820px){.lx-nav{top:auto;right:0;width:auto;height:64px;flex-direction:row;justify-content:space-around;padding:0 6px;border-right:0;border-top:1px solid #1E2E5C}' +
    '.lx-nav .lx-logo{display:none}.lx-nav a{flex:1;min-height:56px;width:auto}body.lx-com-nav{padding-left:0;padding-bottom:70px}}' +
    '@media print{.lx-nav{display:none!important}body.lx-com-nav{padding:0!important}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var nav = document.createElement('nav');
  nav.className = 'lx-nav noprint'; nav.setAttribute('aria-label', 'Laudos IMMQM');
  nav.innerHTML = '<img class="lx-logo" src="' + base + 'simbolo-ouro.png" alt="Instituto Muito Mais Que Medicina">' + itens.map(function (i) {
    return '<a href="' + i.href + '"' + (i.id === ativo ? ' class="on" aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + i.d + '"/></svg>' + i.rot + '</a>';
  }).join('');
  function pronto() { document.body.insertBefore(nav, document.body.firstChild); document.body.classList.add('lx-com-nav'); }
  if (document.body) pronto(); else document.addEventListener('DOMContentLoaded', pronto);
})();
