// Testes do Laudos IMMQM com Supabase simulado e dados fictícios. Rodar: cd tests && npm i && npm test
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const WEB = path.join(__dirname, '..', 'web');
const PDFJS = path.join(__dirname, 'node_modules', 'pdfjs-dist', 'build');
const MEDICOS = [
  { id: 'demo', nome_completo: 'Doutor Demonstração da Silva', crm: 'CRM-RJ 00000-0', cargo: 'Diretor Médico' },
  { id: 'semcrm', nome_completo: 'Doutora Exemplo', crm: null, cargo: null }
];

async function preparar(page, registros, erros) {
  page.on('pageerror', e => erros.push(e.message));
  await page.route('**/*', async route => {
    const u = route.request().url();
    if (u.startsWith('http://laudos.test/')) {
      let f = path.join(WEB, decodeURIComponent(new URL(u).pathname));
      if (f.endsWith('/')) f += 'index.html';
      return fs.existsSync(f) ? route.fulfill({ path: f }) : route.fulfill({ status: 404, body: '' });
    }
    if (u.includes('pdf.worker.min.mjs')) return route.fulfill({ path: path.join(PDFJS, 'pdf.worker.min.mjs'), contentType: 'text/javascript' });
    if (u.includes('pdf.min.mjs')) return route.fulfill({ path: path.join(PDFJS, 'pdf.min.mjs'), contentType: 'text/javascript' });
    if (u.includes('/rest/v1/vop_medicos')) return route.fulfill({ json: MEDICOS });
    if (u.includes('/rest/v1/rpc/gen_registrar_laudo')) { registros.push(JSON.parse(route.request().postData()).p); return route.fulfill({ json: '00000000-0000-0000-0000-000000000001' }); }
    return route.fulfill({ status: 204, body: '' }); // fontes e demais origens externas
  });
}

test('início mostra os dois laudos', async ({ page }) => {
  const erros = []; await preparar(page, [], erros);
  await page.goto('http://laudos.test/');
  await expect(page.locator('a[href="vop/"]')).toBeVisible();
  await expect(page.locator('a[href="genetico/"]')).toBeVisible();
  expect(erros).toEqual([]);
});

test('teste genético: lê os dois painéis, monta as prioridades e registra', async ({ page }) => {
  const erros = [], registros = []; await preparar(page, registros, erros);
  await page.goto('http://laudos.test/genetico/');
  await expect(page.locator('#fMedSel option')).toHaveCount(3);
  await page.setInputFiles('#arq', [path.join(__dirname, 'fixtures', 'nutricao-ficticio.txt'), path.join(__dirname, 'fixtures', 'mulher-ficticio.txt')]);
  await expect(page.locator('#arqs .ok')).toHaveCount(2);
  await expect(page.locator('#fPac')).toHaveValue('Paciente Demonstração');
  await expect(page.locator('#dicaPainel')).toBeHidden();
  await page.selectOption('#fMedSel', 'demo');

  const itens = await page.evaluate(() => window.__portal.consolidar().map(i => [i.nome, i.p]));
  const p = Object.fromEntries(itens);
  expect(p['Diabetes Tipo 2']).toBe('alta');          // ++++ na Nutrição
  expect(p['IL-6']).toBe('alta');                      // ALTO no painel de condições
  expect(p['Nível de Colesterol (LDL)']).toBe('alta');
  expect(p['Nível de Glicose no Sangue']).toBe('medio-alta'); // +++ e quebra de linha
  expect(p['Glicação']).toBe('moderada');              // ++ e MÉDIO: vale a maior (moderada nos dois)
  expect(p['Deficiência de Elastina']).toBe('moderada'); // ligadura perdida corrigida
  expect(p['Longevidade (quantidade)']).toBe('fav');   // ALTO favorável não entra como risco
  expect(p['Deficiência da Metilenotetrahidrofolato redutase (MTHFR)']).toBe('baixa');

  await page.fill('#tPar', 'Parecer fictício de teste.');
  await page.click('#bGerar');
  await expect(page.locator('.folha')).toContainText('Doutor Demonstração da Silva');
  await expect(page.locator('.folha')).toContainText('CRM-RJ 00000-0');
  await expect(page.locator('.folha .l-bloco.alta')).toContainText('Diabetes Tipo 2');
  await expect(page.locator('.folha .l-bloco.fav')).toContainText('longevidade');
  await expect(page.locator('.folha .l-parecer')).toContainText('Parecer fictício');

  // prévia: editor some, barra aparece; voltar, tirar um item e gerar de novo
  await expect(page.locator('#modoEd')).toBeHidden();
  await expect(page.locator('#modoPrev')).toBeVisible();
  await page.click('#bVoltar');
  await expect(page.locator('#modoEd')).toBeVisible();
  await page.locator('label.chip', { hasText: 'Glicação' }).first().locator('input').uncheck();
  await page.click('#bGerar');
  await page.evaluate(() => { window.print = () => {}; });
  await page.click('#bImp');
  await expect(page.locator('#msgReg')).toContainText('Laudo registrado');
  expect(registros).toHaveLength(1);
  const r = registros[0];
  expect(r.paciente).toBe('Paciente Demonstração');
  expect(r.data_laudo_lab).toBe('01/01/2027');
  expect(r.paineis.sort()).toEqual(['Nutrição Funcional', 'Saúde da Mulher']);
  expect(r.medico_crm).toBe('CRM-RJ 00000-0');
  expect(r.gerado_por).toBe('app');
  expect(r.itens.find(i => i.nome === 'Glicação').no_laudo).toBe(false);
  expect(r.textos.tPar).toBe('Parecer fictício de teste.');
  const rod = await page.evaluate(() => document.getElementById('pgRodape').textContent);
  expect(rod).toContain('Paciente Demonstração · Avaliação do teste genético · página " counter(page)');
  await expect(page.locator('.folha')).not.toContainText('Glicação');
  expect(erros).toEqual([]);
});

test('teste genético: sem banco, avisa que o registro não foi confirmado', async ({ page }) => {
  const erros = []; await preparar(page, [], erros);
  await page.route('**/rest/v1/rpc/gen_registrar_laudo', r => r.fulfill({ status: 404, body: '{}' }));
  await page.goto('http://laudos.test/genetico/');
  await page.setInputFiles('#arq', [path.join(__dirname, 'fixtures', 'nutricao-ficticio.txt')]);
  await expect(page.locator('#dicaPainel')).toBeVisible(); // um painel só: sugere anexar o outro
  await page.selectOption('#fMedSel', 'demo');
  await page.click('#bGerar');
  await page.evaluate(() => { window.print = () => {}; });
  await page.click('#bImp');
  await expect(page.locator('#msgReg')).toContainText('registro não confirmado');
});

test('teste genético: celular sem erro e sem rolagem lateral', async ({ page }) => {
  const erros = []; await preparar(page, [], erros);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://laudos.test/genetico/');
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(390);
  expect(erros).toEqual([]);
});

test('VOP continua abrindo na nova pasta, com o menu comum', async ({ page }) => {
  const erros = []; await preparar(page, [], erros);
  await page.goto('http://laudos.test/vop/');
  await expect(page.locator('body')).toContainText('versão 3.7.2');
  await expect(page.locator('.lx-nav a[href="../"]')).toBeVisible();
  await expect(page.locator('.lx-nav a[href="../genetico/"]')).toBeVisible();
  expect(erros.filter(e => !/supabase|IMMQM|fetch|Failed/i.test(e))).toEqual([]);
});

test('menu comum: aparece no genético, some na impressão e vira barra no celular', async ({ page }) => {
  const erros = []; await preparar(page, [], erros);
  await page.goto('http://laudos.test/genetico/');
  await expect(page.locator('.lx-nav a[href="../vop/"]')).toBeVisible();
  await expect(page.locator('.lx-nav [aria-current="page"]')).toContainText('Genético');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.lx-nav')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 390, height: 844 });
  const box = await page.locator('.lx-nav').boundingBox();
  expect(box.y).toBeGreaterThan(700);
  expect(erros).toEqual([]);
});

test('genético: sol e lua no lugar do texto, escolha salva; ícone do Instituto nas três telas', async ({ page }) => {
  const erros = []; await preparar(page, [], erros);
  await page.goto('http://laudos.test/genetico/');
  const b = page.locator('#bModo');
  await expect(b).toHaveAttribute('aria-label', 'Mudar para modo escuro');
  await expect(b.locator('svg')).toHaveCount(1);
  await expect(b).not.toContainText('Modo');
  await b.click();
  await expect(page.locator('body')).toHaveClass(/escuro/);
  await expect(b).toHaveAttribute('aria-label', 'Mudar para modo claro');
  await page.reload();
  await expect(page.locator('body')).toHaveClass(/escuro/);
  for (const u of ['/', '/vop/', '/genetico/']) {
    await page.goto('http://laudos.test' + u);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.png');
  }
  expect(erros.filter(e => !/supabase|IMMQM|fetch|Failed/i.test(e))).toEqual([]); // o VOP depende do kit externo, fora do teste
});
