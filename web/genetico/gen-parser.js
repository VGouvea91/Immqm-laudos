/* Leitor dos laudos FullDNA (Nutrição Funcional e painéis de condições, como Saúde da Mulher).
   Entrada: texto do PDF na ordem do conteúdo (pdf.js: str + quebra em hasEOL).
   Saída: { paciente, idade, sexo, emissao, prescritor, painel, itens:[{nome, tipo, grupo, nivel, fonte}] }
   nivel: 5 = alta, 4 = médio-alta, 3 = moderada, 2 = leve, 1 = baixa, 0 = sem achado. */
(function (root) {
  'use strict';
  // A fonte do laboratório perde a ligadura "fi"/"fl" na extração ("De ciência", "Deciência").
  var LIG = [
    [/\bDe ?ci[eê]ncia/g, 'Deficiência'], [/\bde ?ci[eê]ncia/g, 'deficiência'],
    [/\bE ?ci[eê]ncia/g, 'Eficiência'], [/\be ?ci[eê]ncia/g, 'eficiência'],
    [/\bBene ?c(io|ios)\b/g, 'Benefic$1'], [/\bbene ?c(io|ios)\b/g, 'benefic$1'],
    [/\bIn ?u[eê]ncia/g, 'Influência'], [/\bin ?u[eê]ncia/g, 'influência'],
    [/\bpro ?ssional/g, 'profissional'], [/\bcon ?an[cç]a/g, 'confiança'],
    [/\bespec ?(co|ca|cos|cas)\b/g, 'específi$1'], [/\bcient ?(co|ca|cos|cas)\b/g, 'científi$1'],
    [/\bsigni ?cativ/g, 'significativ'], [/\bdescon ?ss/g, 'desconfi'],
    [/\bPassi ?ora\b/g, 'Passiflora'], [/\bRibo ?avina/g, 'Riboflavina'], [/\bribo ?avina/g, 'riboflavina'],
    [/\b(?:F|f)? ?brila[cç][aã]o/g, 'fibrilação'], [/\bin ?ama[cç]/g, 'inflamaç'], [/\bIn ?ama[cç]/g, 'Inflamaç'],
    [/\bde ?nição/g, 'definição'], [/\bgr ?co\b/g, 'gráfico'], [/\b ?siol[oó]gic/g, 'fisiológic'],
    [/\bpolimor ?smo/g, 'polimorfismo'], [/HDLDisfuncional/g, 'HDL disfuncional'], [/\bDi ?culdade/g, 'Dificuldade'], [/\bdi ?culdade/g, 'dificuldade'], [/\bEn ?sema\b/g, 'Enfisema'], [/\bTranstorno do D ?cit/g, 'Transtorno do Déficit'], [/\bfi ?rme\b/g, 'firme'], [/\bveri ?car/g, 'verificar'], [/\bclassi ?ca/g, 'classifica']
  ];
  function fix(s) { s = s.replace(/[\u0000\uFFFD]/g, ' '); LIG.forEach(function (p) { s = s.replace(p[0], p[1]); }); return s.replace(/\s+/g, ' ').trim(); }
  function chave(s) { return fix(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }

  function cabecalho(t) {
    var r = {};
    var m = t.match(/Nome\s*\n?\s*([^\n]+)/); if (m) r.paciente = m[1].trim();
    m = t.match(/Idade\s*\n?\s*(\d{1,3})/); if (m) r.idade = +m[1];
    m = t.match(/Sexo\s*\n?\s*([MF])\b/); if (m) r.sexo = m[1];
    m = t.match(/Data da emiss[aã]o\s*\n?\s*(\d{2}\/\d{2}\/\d{4})/); if (m) r.emissao = m[1];
    m = t.match(/Prescritor\s*\n?\s*([^\n]+)/); if (m && !/Conv[eê]nio/.test(m[1])) r.prescritor = m[1].trim();
    var head = t.slice(0, 400).split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    r.painel = fix((head[0] === 'Versão em Português' || /^VERS[AÃ]O/i.test(head[0])) ? head[1] : head[0]);
    r.painel = r.painel.charAt(0) + r.painel.slice(1).toLowerCase().replace(/\b(da|de|do)\b/g, '$1');
    if (/NUTRI/i.test(r.painel)) r.painel = 'Nutrição Funcional';
    if (/MULHER/i.test(r.painel)) r.painel = 'Saúde da Mulher';
    r.responsavel = (t.match(/Respons[aá]vel T[eé]cnico:\s*([^\n]+)/) || [])[1];
    return r;
  }

  // Nutrição Funcional: "2- PRIORIDADE DE PRESCRIÇÃO", blocos de bullets seguidos do marcador (0, +, ++ ... +++++).
  // Em cada nível os blocos vêm na ordem Necessidades, Benefícios, Tendências.
  function prescricao(t) {
    var i = t.indexOf('PRIORIDADE DE PRESCRI'); if (i < 0) return [];
    var j = t.indexOf('3- CONDI', i); var bloco = t.slice(i, j < 0 ? undefined : j).split('\n');
    var itens = [], atual = [], col = {}, out = [];
    bloco.forEach(function (l) {
      l = l.trim();
      if (/^•/.test(l)) { atual.push(l.replace(/^•\s*/, '')); return; }
      if (/^(0|\+{1,5})$/.test(l)) {
        var nivel = l === '0' ? 0 : l.length;
        col[nivel] = (col[nivel] || 0);
        var tipo = ['necessidade', 'beneficio', 'tendencia'][col[nivel]] || 'tendencia';
        col[nivel]++;
        atual.forEach(function (n) { out.push({ nome: fix(n), tipo: tipo, nivel: nivel }); });
        atual = []; return;
      }
      if (l && atual.length && !/^(Necessidades|Benef[ií]cios|Tend[eê]ncias)/.test(l)) atual[atual.length - 1] += ' ' + l;
    });
    return out;
  }

  // Painéis de condições (Saúde da Mulher etc.): "RESUMO DOS RESULTADOS", categorias "N. Nome",
  // e cada condição como "Nome" + "Você tem ... tendência genética ALTA|MÉDIA|BAIXA ..." + nível.
  function resumo(t) {
    var i = t.indexOf('RESUMO DOS RESULTADOS'); if (i < 0) return [];
    var corpo = t.slice(i);
    var primeira = corpo.search(/\n1\. [^\n]{3,60}\n/);
    var segunda = primeira < 0 ? -1 : corpo.slice(primeira + 3).search(/\n1\. [^\n]{3,60}\n/);
    if (segunda > 0) corpo = corpo.slice(0, primeira + 3 + segunda);
    var out = [], grupo = '', buf = null, nome = '';
    corpo.split('\n').forEach(function (l) {
      l = l.trim(); if (!l) return;
      var g = l.match(/^\d{1,2}\. (.{3,60})$/); if (g) { grupo = fix(g[1]); buf = null; return; }
      var v = l.indexOf('Você ');
      if (v < 0) v = l.indexOf('Voce ');
      if (buf === null) { if (v < 0) return; nome = l.slice(0, v); buf = l.slice(v); }
      else buf += ' ' + l;
      var m = buf.match(/\b(ALTO|M[EÉ]DIO|BAIXO)\s*(\([^)]*\))?\s*$/);
      if (!m) return;
      var frase = fix(buf.slice(0, m.index));
      var n = fix(nome + (m[2] && nome.indexOf(m[2]) < 0 ? ' ' + m[2] : ''));
      var nv = { 'ALTO': 5, 'MÉDIO': 3, 'MEDIO': 3, 'BAIXO': 1 }[m[1]];
      if (n) out.push({ nome: n, tipo: 'tendencia', grupo: grupo, nivel: nv, frase: frase,
        favoravel: /vida mais longa|maior longevidade|melhor qualidade/i.test(frase) });
      buf = null;
    });
    return out;
  }

  function ler(texto) {
    var t = texto.replace(/\r/g, '');
    var r = cabecalho(t);
    r.itens = prescricao(t).concat(resumo(t)).map(function (x) { x.fonte = r.painel; x.chave = chave(x.nome); return x; });
    return r;
  }

  var api = { ler: ler, fix: fix, chave: chave };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GenParser = api;
})(this);
