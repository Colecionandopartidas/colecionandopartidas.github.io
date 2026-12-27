// Código do meeple: transforma o progresso em um código curto e vice-versa.
// Roda só no navegador, sem servidor. É embaralhado, não é seguro de verdade.
const CodigoMeeple = (() => {
  const LETRAS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // sem I, L, O e U, que confundem
  const VERSAO = 1;
  const INICIO = Date.UTC(2026, 0, 1);
  const ITENS = { h: 5, r: 5, t: 4, k: 5 };          // chapéu, roupa, tênis, carro
  const BARRAS = ['fome', 'sono', 'banho', 'riso'];
  const CUIDADOS = ['comer', 'banho', 'dormir'];
  const JOGOS = ['pula', 'chuva', 'torre'];
  const CANAL = 'colecionandopartidas';              // o @ do canal não entra por código

  const limpaNome = s => String(s).trim().toLowerCase()
    .replace(/^.*instagram\.com\//, '').replace(/[^a-z0-9._]/g, '').slice(0, 30);
  const inteiro = (n, max) => Math.max(0, Math.min(max, Math.round(+n || 0)));
  const doisDig = n => String(n).padStart(2, '0');
  const diaTexto = ms => { const d = new Date(ms); return `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`; };
  const diaNumero = s => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d) / 864e5; };
  const numeroDia = n => new Date(n * 864e5).toISOString().slice(0, 10);

  // Resumo de 32 bits: confere se o código e o @ batem.
  const resumo = texto => {
    let h = 2166136261;
    for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    return (h ^ (h >>> 13)) >>> 0;
  };

  // Escreve e lê números usando só os bits necessários.
  const escritor = () => {
    const bits = [];
    const num = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(v / 2 ** i) % 2); };
    return { bits, num, livre: v => { const n = v ? Math.floor(Math.log2(v)) + 1 : 0; num(n, 5); num(v, n); } };
  };
  const leitor = bits => {
    let p = 0;
    const num = n => { let v = 0; while (n--) { if (p >= bits.length) throw Error('Código incompleto'); v = v * 2 + bits[p++]; } return v; };
    return { num, livre: () => num(num(5)) };
  };

  // Embaralha (e desembaralha) os blocos de 5 bits; muda conforme o @ e a conferência.
  const embaralha = (blocos, nome, conf) =>
    blocos.map((b, i) => b ^ (resumo(`meeple|${nome}|${conf}|${i}`) & 31));
  const confere = (nome, blocos) => resumo(`confere|${nome}|${blocos.join()}`) & 0xfffff; // 20 bits

  function gerar(m) {
    const nome = limpaNome(m.n), w = escritor();
    if (nome === CANAL) throw Error('O meeple do canal não pode ser levado por código');
    const salvo = m.ts || Date.now(), hoje = diaTexto(salvo);
    w.num(VERSAO, 3);
    w.num(m.co || 0, 3);
    for (const [k, total] of Object.entries(ITENS)) {
      w.num(m[k] || 0, 3);                                                   // o que está usando
      for (let i = 1; i < total; i++) w.num(m.own?.[k]?.includes(i) ? 1 : 0, 1); // o que comprou
    }
    w.livre(inteiro(m.c, 1e9));                                              // cubos
    w.livre(inteiro(m.s, 1e6));                                              // dias seguidos
    w.num(m.d ? 1 + inteiro(diaNumero(hoje) - diaNumero(m.d), 30) : 0, 5);   // último presente
    const q = m.q && m.q.d === hoje ? m.q : { f: [], g: 0 };
    CUIDADOS.forEach(c => w.num(q.f.includes(c) ? 1 : 0, 1));
    w.num(q.g ? 1 : 0, 1);
    BARRAS.forEach(b => w.num(inteiro(m.v?.[b], 100), 7));
    JOGOS.forEach(j => w.livre(inteiro(m.rec?.[j], 999999)));                // recordes
    for (const x of [m.rk, m.on, m.li]) w.num(x === undefined ? 0 : x ? 2 : 1, 2); // ranking, aparecer, moradores
    w.num(inteiro((salvo - INICIO) / 6e4, 2 ** 25 - 1), 25);                 // quando salvou

    while (w.bits.length % 5) w.bits.push(0);
    const blocos = [];
    for (let i = 0; i < w.bits.length; i += 5) blocos.push(parseInt(w.bits.slice(i, i + 5).join(''), 2));
    const conf = confere(nome, blocos);
    const tudo = [15, 10, 5, 0].map(d => (conf >> d) & 31).concat(embaralha(blocos, nome, conf));
    return tudo.map(b => LETRAS[b]).join('').match(/.{1,4}/g).join('-');
  }

  function ler(arroba, codigo) {
    const nome = limpaNome(arroba);
    const letras = codigo.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[\s-]/g, '');
    const tudo = [...letras].map(c => LETRAS.indexOf(c));
    if (nome === CANAL) throw Error('Esse é o @ do canal. Digite o seu!');
    if (!nome || tudo.length < 10 || tudo.includes(-1)) throw Error('Código inválido');
    const conf = tudo.slice(0, 4).reduce((a, b) => a * 32 + b, 0);
    const blocos = embaralha(tudo.slice(4), nome, conf);
    if (confere(nome, blocos) !== conf) throw Error('O código não bate com esse @. Confira os dois.');

    const r = leitor(blocos.flatMap(b => [16, 8, 4, 2, 1].map(x => (b & x ? 1 : 0))));
    if (r.num(3) !== VERSAO) throw Error('Código de outra versão do jogo');
    const m = { n: nome, co: r.num(3), own: {} };
    for (const [k, total] of Object.entries(ITENS)) {
      m[k] = r.num(3);
      m.own[k] = [0];
      for (let i = 1; i < total; i++) if (r.num(1)) m.own[k].push(i);
    }
    m.c = r.livre();
    m.s = r.livre();
    const atras = r.num(5);
    const f = CUIDADOS.filter(() => r.num(1)), g = r.num(1);
    m.v = Object.fromEntries(BARRAS.map(b => [b, r.num(7)]));
    m.rec = {};
    for (const j of JOGOS) { const p = r.livre(); if (p) m.rec[j] = p; }
    for (const k of ['rk', 'on', 'li']) { const x = r.num(2); if (x) m[k] = x === 2; }
    m.ts = INICIO + r.num(25) * 6e4;
    const dia = diaTexto(m.ts);
    m.d = atras ? numeroDia(diaNumero(dia) - atras + 1) : '';
    m.q = { d: dia, f, g };
    return m;
  }

  return { gerar, ler, limpaNome };
})();

if (typeof module !== 'undefined') module.exports = CodigoMeeple;

// Tela: "Levar meu meeple" (no Como jogar) e "Já tenho um meeple" (no cadastro).
// Este arquivo precisa carregar ANTES do jogo, para o link gravar o meeple a tempo.
if (typeof document !== 'undefined') (() => {
  const CHAVE = 'cidade-me';
  const $ = id => document.getElementById(id);
  const salvo = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch { return null; } };
  const grava = m => localStorage.setItem(CHAVE, JSON.stringify(m));
  const cubos = m => `@${m.n}, com ${m.c || 0} ${m.c === 1 ? 'cubo' : 'cubos'}`;

  document.body.insertAdjacentHTML('beforeend', `
<dialog id="lvs"><h2>Levar meu meeple</h2><form method="dialog">
<p>Copie o link e abra no outro navegador. Seu meeple vai com cubos, roupas e recordes.</p>
<label>Link<input id="lvl" readonly></label>
<button type="button" class="gr" id="lvc">Copiar link</button>
<p>Ou digite seu @ e este código:</p><p id="lvk" style="font-weight:800;user-select:all;overflow-wrap:anywhere"></p>
<p id="lvm" role="status">O código guarda o meeple como ele está agora. Se jogar mais aqui, gere outro.</p>
<button class="gr">Fechar</button></form></dialog>
<dialog id="lve"><h2>Já tenho um meeple</h2><form id="lvf">
<p>No outro navegador, toque em <b>?</b> e depois em <b>Levar meu meeple</b> para pegar o código.</p>
<label>Seu @ do Instagram<input id="lva" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="31" placeholder="@seunome" required></label>
<label>Código ou link<input id="lvi" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>
<p id="lvr" role="alert" style="color:#b3230f;font-weight:700"></p>
<div class="two"><button type="button" id="lvx">Voltar</button><button class="main">Trazer meeple</button></div></form></dialog>
<dialog id="lvt"><h2>Trocar de meeple?</h2><form id="lvg"><p id="lvd"></p>
<div class="two"><button type="button" id="lvn">Manter este</button><button class="main">Trocar</button></div></form></dialog>`);

  // Com o jogo já aberto: grava e recarrega. O pagehide regrava caso o jogo salve por cima.
  const troca = m => { grava(m); addEventListener('pagehide', () => grava(m)); location.reload(); };
  const pede = m => {
    const atual = salvo();
    if (!atual) return troca(m);
    $('lvd').textContent = `Neste navegador está ${cubos(atual)}. O código traz ${cubos(m)}. Se trocar, o meeple daqui será substituído.`;
    $('lvg').onsubmit = e => { e.preventDefault(); troca(m); };
    $('lvt').showModal();
  };
  $('lvn').onclick = () => $('lvt').close();

  const doLink = texto => {
    const p = /#meeple=([^~\s]+)~([\w-]+)/.exec(texto);
    return p && CodigoMeeple.ler(p[1], p[2]);
  };
  const abreLink = jogoAberto => {
    if (!location.hash.startsWith('#meeple=')) return;
    const link = location.hash;
    history.replaceState(null, '', location.pathname + location.search);
    let m;
    try { m = doLink(link); if (!m) throw Error(); } catch { alert('Esse link do meeple está incompleto ou errado. Copie de novo.'); return; }
    if (!salvo() && !jogoAberto) grava(m); // o jogo ainda não carregou: entra direto
    else pede(m);
  };

  const botao = (texto, acao) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'gr'; b.textContent = texto; b.onclick = acao;
    b.style.margin = '6px 0 12px';
    return b;
  };
  const levar = botao('Levar meu meeple para outro navegador', () => {
    const m = salvo();
    try {
      if (!m) throw Error('Crie seu meeple primeiro');
      const codigo = CodigoMeeple.gerar(m);
      $('lvk').textContent = codigo;
      $('lvl').value = `${location.origin}${location.pathname}#meeple=${CodigoMeeple.limpaNome(m.n)}~${codigo}`;
      $('lvc').textContent = 'Copiar link';
      $('lvs').showModal();
    } catch (e) { alert(e.message); }
  });
  const titulo = [...document.querySelectorAll('#man h3')].find(h => h.textContent === 'Seu meeple fica salvo');
  if (titulo) titulo.nextElementSibling.after(levar);
  $('siga')?.prepend(botao('Já tenho um meeple', () => { $('lvr').textContent = ''; $('lve').showModal(); }));

  $('lvc').onclick = async () => {
    try { await navigator.clipboard.writeText($('lvl').value); $('lvc').textContent = 'Copiado!'; }
    catch { $('lvl').focus(); $('lvl').select(); $('lvc').textContent = 'Segure o link e toque em Copiar'; }
  };
  $('lvi').oninput = () => { const p = /#meeple=([^~\s]+)~/.exec($('lvi').value); if (p) $('lva').value = '@' + p[1]; };
  $('lvx').onclick = () => $('lve').close();
  $('lvf').onsubmit = e => {
    e.preventDefault();
    try { pede(doLink($('lvi').value) || CodigoMeeple.ler($('lva').value, $('lvi').value)); }
    catch (erro) { $('lvr').textContent = erro.message; }
  };

  abreLink(false);
  addEventListener('hashchange', () => abreLink(true));
})();
