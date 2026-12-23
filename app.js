(() => {
  const { MESES, DIAS, somaDias, difDias, hojeISO, ehData, situacao, avisoCio, interpretar, limpa } = Regras;
  const $app = document.getElementById('app'), $aviso = document.getElementById('aviso');

  // ================= dados no aparelho (IndexedDB) =================
  const VAZIO = () => ({ v: 1, animais: [], eventos: [], prox: 1, cfg: { dias: 285, backup: null, inicio: hojeISO() } });
  let D = VAZIO(), fotos = {}, gravadas = {}, db = null, fila = Promise.resolve();

  const abrirDB = () => new Promise((ok, nao) => {
    const r = indexedDB.open('controle-do-gado', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('dados'); r.result.createObjectStore('fotos'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => nao(r.error);
  });
  const pedir = r => new Promise((ok, nao) => { r.onsuccess = () => ok(r.result); r.onerror = () => nao(r.error); });
  async function carregar() {
    db = await abrirDB();
    const t = db.transaction(['dados', 'fotos']);
    const [d, ks, vs] = await Promise.all([pedir(t.objectStore('dados').get('tudo')), pedir(t.objectStore('fotos').getAllKeys()), pedir(t.objectStore('fotos').getAll())]);
    if (d) D = d;
    ks.forEach((k, i) => { fotos[k] = vs[i]; });
    gravadas = { ...fotos };
  }
  // Dados e fotos vão na mesma gravação: ou salva tudo, ou nada.
  const gravar = () => fila = fila.catch(() => {}).then(() => new Promise((ok, nao) => {
    const alvo = { ...fotos }, t = db.transaction(['dados', 'fotos'], 'readwrite');
    t.objectStore('dados').put(D, 'tudo');
    for (const k of new Set([...Object.keys(alvo), ...Object.keys(gravadas)])) {
      if (alvo[k] === gravadas[k]) continue;
      if (alvo[k]) t.objectStore('fotos').put(alvo[k], k); else t.objectStore('fotos').delete(k);
    }
    t.oncomplete = () => { gravadas = alvo; ok(); };
    t.onerror = t.onabort = () => nao(t.error);
  }));
  let ocupado = false;
  async function mudar(fn, msg, desfazer = true) {
    if (ocupado) return false;
    ocupado = true;
    const antes = JSON.stringify(D), fAntes = { ...fotos };
    try {
      fn(); await gravar();
    } catch (e) {
      console.error(e);
      D = JSON.parse(antes); fotos = fAntes;
      avisar('Não consegui salvar. O celular pode estar sem espaço.', null, true);
      return false;
    } finally { ocupado = false; }
    if (msg) avisar(msg, desfazer && (async () => {
      D = JSON.parse(antes); fotos = fAntes;
      try { await gravar(); avisar('Pronto, desfeito.'); } catch { avisar('Não consegui desfazer.', null, true); }
      if (rota()[0] === 'vaca' && !animal(rota()[1])) inicio(); else desenhar();
    }));
    return true;
  }
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // ================= ajudantes =================
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const animal = id => D.animais.find(a => a.id === id);
  const eventosDe = id => D.eventos.filter(e => e.animal === id);
  const sitDe = id => situacao(eventosDe(id), D.cfg.dias);
  const nome = a => a.nome || 'Nº ' + a.num;
  const dataCurta = iso => { const [a, m, d] = iso.split('-'); return `${+d} de ${MESES[m - 1]}` + (a === hojeISO().slice(0, 4) ? '' : ` de ${a}`); };
  const semanaDe = iso => { const d = DIAS[new Date(iso + 'T12:00').getDay()]; return d + (/^(dom|s[áa]b)/.test(d) ? '' : '-feira'); };
  const falada = iso => { const n = difDias(hojeISO(), iso); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : dataCurta(iso); };
  const dias = n => n === 1 ? '1 dia' : n + ' dias';
  const textoPrev = p => { const n = difDias(p, hojeISO()); return n < 0 ? `Atrasado ${dias(-n)}` : n === 0 ? 'Previsto para hoje' : n === 1 ? 'Previsto para amanhã' : `Faltam ${dias(n)}`; };

  const I = (p, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const ic = {
    vaca: `<svg class="i cheio" viewBox="0 0 48 48" aria-hidden="true"><path d="M12 13C8 12 6 8 7 4c2 3 5 5 9 5.500zM36 13c4-1 6-5 5-9-2 3-5 5-9 5.500z"/><path d="M13 15C8 13 3 14 1 18c2 4 7 5 12 3zM35 15c5-2 10-1 12 3-2 4-7 5-12 3z"/><path fill-rule="evenodd" d="M24 8c-7 0-12 4-12 10 0 5 2 9 3 13-2 2-3 4-3 6 0 5 5 8 12 8s12-3 12-8c0-2-1-4-3-6 1-4 3-8 3-13 0-6-5-10-12-10zm-6 11a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600zm12 0a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600zM19.500 35a1.800 2.300 0 1 0 0 4.600 1.800 2.300 0 0 0 0-4.600zm9 0a1.800 2.300 0 1 0 0 4.600 1.800 2.300 0 0 0 0-4.600z"/></svg>`,
    cobertura: `<svg class="i cheio" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 43C10 33 4 26 4 17.500 4 11 9 6.500 14.500 6.500c4 0 7.500 2 9.500 5.500 2-3.500 5.500-5.500 9.500-5.500C39 6.500 44 11 44 17.500 44 26 38 33 24 43z"/></svg>`,
    parto: `<svg class="i cheio" viewBox="0 0 48 48" aria-hidden="true"><path d="M5 12c4-3 8-2 10 0l3-2c1-4 5-5 5-5l0 5h13c5 0 8 4 8 9v3c0 3-2 4-3 4l-1-6c-1 3-2 5-2 8l1 15h-5l-2-13H20l-3 13h-5l1-16c-2-2-2-5-2-7-2 1-5 1-7-1-1-3-1-5 1-7z"/></svg>`,
    prenha: I('<circle cx="12" cy="13" r="8"/><path d="M12 17c-3-2-4-3.300-4-4.800A2 2 0 0 1 12 11.300a2 2 0 0 1 4 .9c0 1.500-1 2.800-4 4.800z" fill="currentColor"/>'),
    cio: I('<path d="M20 11a8 8 0 1 0-2 6"/><path d="M20.500 5v6h-6"/>'),
    solteira: I('<circle cx="12" cy="12" r="8"/>'),
    mic: I('<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'),
    voltar: I('<path d="M15 5l-7 7 7 7"/>'), mais: I('<path d="M12 5v14M5 12h14"/>'), certo: I('<path d="M5 12.500l4.500 4.500L19 7"/>'),
    lupa: I('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>'), lixo: I('<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>'),
    alerta: I('<path d="M12 4L2.500 20h19z"/><path d="M12 10v4.500M12 17.200v.1"/>'), agenda: I('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
    olho: I('<path d="M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/>'),
    ajustes: I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    camera: I('<path d="M4 8h3.500L9 5h6l1.500 3H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>'), galeria: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 17l5-5 4 4 3-3 6 5"/>'),
    lapis: I('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'), salvar: I('<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>'), abrir: I('<path d="M12 16V5M7 10l5-5 5 5M4 20h16"/>'),
    mandar: I('<path d="M3 11l18-8-8 18-2-8z"/>'),
    macho: I('<circle cx="10" cy="14" r="6"/><path d="M14.500 9.500L20 4M15 4h5v5"/>'), femea: I('<circle cx="12" cy="9" r="6"/><path d="M12 15v7M8.500 18.500h7"/>'), celular: I('<rect x="6" y="2.500" width="12" height="19" rx="2"/><path d="M11 18h2"/>')
  };
  const SIT = { solteira: ['Solteira', ic.solteira], coberta: ['Coberta', ic.cobertura], prenha: ['Prenha', ic.prenha], parida: ['Parida', ic.parto] };
  const etiqueta = s => `<span class="sit ${s}">${SIT[s][1]}${SIT[s][0]}</span>`;
  const foto = a => fotos[a.id] ? `<img class="foto" src="${esc(fotos[a.id])}" alt="">` : `<span class="foto">${ic.vaca}</span>`;
  const topo = t => `<header class="topo"><button data-a="voltar" aria-label="Voltar">${ic.voltar}</button><h1>${t}</h1></header>`;
  const quem = a => `<div class="quem">${foto(a)}<div><h2>${esc(nome(a))}</h2>${a.desc ? `<p>${esc(a.desc)}</p>` : ''}</div></div>`;
  const apertado = b => `aria-pressed="${!!b}"`;

  let tempo;
  function avisar(txt, desfazer, erro) {
    clearTimeout(tempo);
    $aviso.innerHTML = `<div class="${erro ? 'erro' : ''}"><span>${esc(txt)}</span>${desfazer ? '<button>Desfazer</button>' : ''}</div>`;
    if (desfazer) $aviso.querySelector('button').onclick = () => { $aviso.innerHTML = ''; desfazer(); };
    tempo = setTimeout(() => { $aviso.innerHTML = ''; }, desfazer ? 9000 : 5000);
  }

  // ================= caminho entre telas (botão voltar do Android funciona) =================
  const prof = () => history.state?.d || 0;
  const rota = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  function ir(h) { $aviso.innerHTML = ''; history.pushState({ d: prof() + 1 }, '', '#/' + h); F = {}; desenhar(); scrollTo(0, 0); }
  function trocar(h) { history.replaceState({ d: prof() }, '', '#/' + h); F = {}; desenhar(); scrollTo(0, 0); }
  function voltar() { if (prof()) history.back(); else trocar(''); }
  function inicio() { if (prof()) history.go(-prof()); else trocar(''); }
  addEventListener('popstate', () => { F = {}; desenhar(); scrollTo(0, 0); });

  let F = {};          // o que está sendo preenchido na tela atual
  let busca = '', filtro = 'todas', instalar = null, lido = null, fraseAtual = '';

  // ================= telas =================
  const T = {};
  function desenhar() {
    const [r = 'inicio', ...p] = rota();
    const f = Object.hasOwn(T, r) ? T[r] : T.inicio;
    $app.innerHTML = f(...p) || T.inicio();
  }

  function caixaFala() {
    return `<form class="fala" data-form="frase">
      <label for="frase">${ic.mic} Fale o que aconteceu</label>
      <textarea id="frase" enterkeyhint="done" autocomplete="off" placeholder="Mimosa cobriu hoje">${esc(fraseAtual)}</textarea>
      <p class="dica">Toque no campo e aperte o microfone do teclado.</p>
      <button class="bt sim">${ic.certo} Entender</button></form>`;
  }
  T.inicio = () => {
    const h = hojeISO(), atras = [], prox = [], cio = [];
    for (const a of D.animais) {
      const s = sitDe(a.id), n = s.previsto && difDias(s.previsto, h);
      if (s.previsto && n < 0) atras.push({ a, s, n }); else if (s.previsto && n <= 30) prox.push({ a, s, n });
      const c = avisoCio(s, h); if (c) cio.push({ a, s, c });
    }
    atras.sort((x, y) => x.n - y.n); prox.sort((x, y) => x.n - y.n); cio.sort((x, y) => y.c - x.c);
    const linha = ({ a, s }) => `<button class="cartao" data-a="ir" data-v="vaca/${a.id}">${foto(a)}<span class="txt"><strong>${esc(nome(a))}</strong><span class="quando">${textoPrev(s.previsto)}</span><span>${dataCurta(s.previsto)}${s.estimativa ? ' (estimativa)' : ''}</span></span></button>`;
    const semBackup = D.animais.length >= 5 && difDias(h, D.cfg.backup || D.cfg.inicio) >= (D.cfg.backup ? 30 : 7);
    return `<header class="capa"><h1>Controle do Gado</h1><p class="data">${semanaDe(h)}, ${dataCurta(h)}</p>
      <button class="engrenagem" data-a="ir" data-v="ajustes" aria-label="Ajustes e backup">${ic.ajustes}</button>
      <svg class="morros" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true"><circle cx="322" cy="34" r="17" fill="#F2C14E"/><path d="M0 52C70 12 130 20 200 46S330 70 400 30V90H0z" fill="#2F6B3C"/><path d="M0 74C90 42 160 60 230 66S350 52 400 60V90H0z" fill="#7E9B4B"/><path d="M0 84C120 66 260 88 400 74V90H0z" fill="#F7F0DF"/></svg></header>
    <main>
      <div class="grandes">
        <button class="grande" data-a="ir" data-v="escolher/cobertura">${ic.cobertura}Cobertura</button>
        <button class="grande parto" data-a="ir" data-v="escolher/parto">${ic.parto}Parto</button>
        <button class="grande vacas" data-a="ir" data-v="vacas">${ic.vaca}Vacas</button>
      </div>
      ${atras.length || prox.length || cio.length ? `<button class="bt" data-a="falar">${ic.mic} Falar o que aconteceu</button>` : ''}
      ${instalar ? `<button class="bt sim" data-a="instalar">${ic.celular} Instalar no celular</button>` : ''}
      ${atras.length ? `<section class="bloco atrasado"><h2>${ic.alerta} Partos atrasados</h2>${atras.map(linha).join('')}</section>` : ''}
      ${prox.length ? `<section class="bloco proximo"><h2>${ic.agenda} Partos próximos</h2>${prox.map(linha).join('')}</section>` : ''}
      ${cio.length ? `<section class="bloco cio"><h2>${ic.olho} Observar o cio</h2>${cio.map(({ a, s, c }) => `<div class="caixa"><button class="cartao" data-a="ir" data-v="vaca/${a.id}">${foto(a)}<span class="txt"><strong>${esc(nome(a))}</strong><span>Cobriu há ${dias(c)}. O cio voltou?</span></span></button>
        <div class="duplos"><button class="bt" data-a="ir" data-v="reg/cio/${a.id}">Sim, repetiu</button><button class="bt" data-a="semCio" data-v="${s.cobertura.id}">Não voltou</button></div></div>`).join('')}</section>` : ''}
      ${D.animais.length && !atras.length && !prox.length && !cio.length ? '<p class="calmo">Nenhum parto nos próximos 30 dias e nenhum cio para observar.</p>' : ''}
      ${!D.animais.length ? `<section class="nota"><p><strong>Comece cadastrando as vacas.</strong> Depois é só anotar cobertura e parto.</p><button class="bt sim" data-a="ir" data-v="nova">${ic.mais} Cadastrar vaca</button></section>` : ''}
      ${caixaFala()}
      <div class="duplos">
        <button class="bt" data-a="ir" data-v="escolher/prenhez">${ic.prenha} Está prenha</button>
        <button class="bt" data-a="ir" data-v="escolher/cio">${ic.cio} Repetiu o cio</button>
      </div>
      ${semBackup ? `<section class="nota"><p><strong>${D.cfg.backup ? 'Faz mais de 30 dias que você não guarda uma cópia.' : 'Guarde uma cópia dos dados.'}</strong> Se o celular quebrar, a cópia salva o seu trabalho.</p><button class="bt" data-a="ir" data-v="ajustes">${ic.salvar} Fazer backup</button></section>` : ''}
    </main>`;
  };

  // ---------- listas ----------
  function achaBusca(a) {
    const q = limpa(busca); if (!q) return true;
    return q.split(' ').every(w => limpa(`${a.nome || ''} ${a.num || ''} ${a.desc || ''}`).split(' ').some(x => x.startsWith(w)));
  }
  const linhaVaca = (a, s, destino) => `<button class="cartao" ${destino ? `data-a="ir" data-v="${destino}/${a.id}"` : `data-a="fraseVaca" data-v="${a.id}"`}>${foto(a)}<span class="txt"><strong>${esc(nome(a))}</strong>${a.desc ? `<span>${esc(a.desc)}</span>` : ''}${etiqueta(s.sit)}${s.previsto ? `<span>Parto: ${dataCurta(s.previsto)}${s.estimativa ? ' (estimativa)' : ''}</span>` : ''}</span></button>`;
  const porNome = (x, y) => (!x.a.nome - !y.a.nome) || nome(x.a).localeCompare(nome(y.a), 'pt-BR', { numeric: true });
  const campoBusca = () => `<input type="search" id="busca" data-busca aria-label="Procurar vaca" placeholder="Procurar vaca" value="${esc(busca)}" autocomplete="off">`;
  const TITULO = { cobertura: 'Qual vaca cobriu?', parto: 'Qual vaca pariu?', prenhez: 'Qual está prenha?', cio: 'Qual repetiu o cio?' };
  const ORDEM = { cobertura: ['solteira', 'parida', 'coberta', 'prenha'], parto: ['prenha', 'coberta', 'solteira', 'parida'], prenhez: ['coberta', 'solteira', 'parida', 'prenha'], cio: ['coberta', 'prenha'] };
  function itens() {
    const [r, acao, daFrase] = rota();
    let l = D.animais.map(a => ({ a, s: sitDe(a.id) })).filter(x => achaBusca(x.a));
    if (r === 'escolher') {
      const o = ORDEM[acao];
      l = l.filter(x => o.includes(x.s.sit)).sort((x, y) => o.indexOf(x.s.sit) - o.indexOf(y.s.sit) || (acao === 'parto' && (x.s.previsto || '').localeCompare(y.s.previsto || '')) || porNome(x, y));
      return l.map(x => linhaVaca(x.a, x.s, daFrase && lido ? '' : 'reg/' + acao)).join('') || `<p class="calmo">${busca ? 'Nenhuma vaca com esse nome.' : acao === 'cio' ? 'Nenhuma vaca coberta no momento.' : 'Ainda não há vacas cadastradas.'}</p>`;
    }
    l = l.filter(x => filtro === 'todas' || x.a.tipo === filtro || x.s.sit === filtro).sort(porNome);
    return l.map(x => linhaVaca(x.a, x.s, 'vaca')).join('') || `<div class="vazio">${ic.vaca}<p>${D.animais.length ? 'Nenhuma vaca encontrada.' : 'Ainda não há vacas cadastradas.'}</p></div>`;
  }
  T.escolher = (acao, daFrase) => TITULO[acao] && `${topo(TITULO[acao])}<main>${campoBusca()}<div class="bloco" id="lista">${itens()}</div>
    ${acao === 'cio' ? '' : `<button class="bt" data-a="ir" data-v="nova/${daFrase && lido ? 'frase' : acao}">${ic.mais} Cadastrar vaca nova</button>`}</main>`;
  T.vacas = () => {
    const c = {}; for (const a of D.animais) { const s = sitDe(a.id).sit; c[s] = (c[s] || 0) + 1; c[a.tipo] = (c[a.tipo] || 0) + 1; }
    const f = [['todas', 'Todas', D.animais.length], ['prenha', 'Prenhas', c.prenha], ['coberta', 'Cobertas', c.coberta], ['solteira', 'Solteiras', c.solteira], ['parida', 'Paridas', c.parida], ['leite', 'De leite', c.leite], ['criar', 'De criar', c.criar]];
    return `${topo('Vacas')}<main><button class="bt sim" data-a="ir" data-v="nova">${ic.mais} Cadastrar vaca</button>${campoBusca()}
      <div class="fichas">${f.map(([k, n, q]) => `<button class="ficha" data-a="filtro" data-v="${k}" ${apertado(filtro === k)}>${n} ${q || 0}</button>`).join('')}</div>
      <div class="bloco" id="lista">${itens()}</div></main>`;
  };

  // ---------- ficha da vaca ----------
  const bez = b => b.map(x => x === 'macho' ? 'macho' : 'fêmea').join(' e ');
  function descreve(e) {
    if (e.tipo === 'cobertura') return 'Cobertura';
    if (e.tipo === 'prenhez') return e.meses ? `Prenha, uns ${String(e.meses).replace('.', ',')} ${e.meses === 1 ? 'mês' : 'meses'}` : 'Prenhez confirmada';
    if (e.tipo === 'cio') return 'Repetiu o cio';
    if (e.tipo === 'parto') return 'Pariu' + (e.bezerros?.length ? `: ${bez(e.bezerros)}` : '');
    return 'Marcada como solteira';
  }
  const caixaPrev = s => s.previsto ? `<div class="previsto"><span>Parto previsto</span><b>${dataCurta(s.previsto)}</b><span>${textoPrev(s.previsto)}</span>${s.estimativa ? '<span class="estimativa">Estimativa pela barriga</span>' : ''}</div>` : '';
  T.vaca = id => {
    const a = animal(id); if (!a) return `${topo('Vaca')}<main><p class="calmo">Esta vaca não está mais no rebanho.</p></main>`;
    const s = sitDe(id), b = (t, tx, i, cl = '') => `<button class="bt ${cl}" data-a="ir" data-v="reg/${t}/${id}">${i} ${tx}</button>`;
    const bts = { solteira: [b('cobertura', 'Cobriu', ic.cobertura, 'sim'), b('prenhez', 'Está prenha', ic.prenha), b('parto', 'Pariu', ic.parto)], coberta: [b('cio', 'Repetiu o cio', ic.cio, 'sim'), b('prenhez', 'Está prenha', ic.prenha), b('parto', 'Pariu', ic.parto)], prenha: [b('parto', 'Pariu', ic.parto, 'terra'), b('prenhez', 'Mudar meses', ic.prenha), b('cio', 'Repetiu o cio', ic.cio)], parida: [b('cobertura', 'Cobriu', ic.cobertura, 'sim'), b('prenhez', 'Está prenha', ic.prenha)] }[s.sit];
    return `${topo(esc(nome(a)))}<main>
      ${fotos[id] ? `<img class="fotona" src="${esc(fotos[id])}" alt="Foto de ${esc(nome(a))}">` : ''}
      <div>${etiqueta(s.sit)}<p style="margin-top:.5rem">${a.tipo === 'leite' ? 'Vaca de leite' : 'Vaca de criar'}${a.desc ? ', ' + esc(a.desc) : ''}</p></div>
      ${caixaPrev(s)}
      ${bts[0]}<div class="duplos">${bts.slice(1).join('')}${s.sit !== 'solteira' ? `<button class="bt" data-a="solteira" data-v="${id}">${ic.solteira} Está solteira</button>` : ''}</div>
      <section><h2 class="rotulo">Histórico</h2>${s.ordenados.length ? `<ul class="hist">${[...s.ordenados].reverse().map(e => `<li><span class="txt"><strong class="${s.canceladas.has(e.id) ? 'riscado' : ''}">${descreve(e)}</strong><br>${dataCurta(e.data)}</span><button data-a="apagarEvento" data-v="${e.id}" aria-label="Apagar: ${descreve(e)}, ${dataCurta(e.data)}">${ic.lixo}</button></li>`).join('')}</ul>` : '<p class="dica">Nada anotado ainda.</p>'}</section>
      <div class="duplos"><button class="bt" data-a="ir" data-v="editar/${id}">${ic.lapis} Editar</button><button class="bt risco" data-a="tirar" data-v="${id}">${ic.lixo} Tirar do rebanho</button></div>
    </main>`;
  };

  // ---------- anotar um acontecimento ----------
  function escolheData(rot) {
    const h = hojeISO(), o = somaDias(h, -1); F.data ||= h;
    const outro = F.outro || (F.data !== h && F.data !== o);
    return `<div class="bloco"><p class="rotulo">${rot}</p><div class="partes">
      <button class="ficha" data-a="data" data-v="${h}" ${apertado(!outro && F.data === h)}>Hoje</button><button class="ficha" data-a="data" data-v="${o}" ${apertado(!outro && F.data === o)}>Ontem</button><button class="ficha" data-a="data" data-v="" ${apertado(outro)}>Outro dia</button></div>
      ${outro ? `<input type="date" aria-label="${rot}" data-f="data" max="${h}" value="${F.data}">` : ''}</div>`;
  }
  const simular = (id, e) => situacao([...eventosDe(id), { id: '_', animal: id, criado: Infinity, ...e }], D.cfg.dias);
  const mesCurto = iso => `${+iso.slice(8)} ${MESES[iso.slice(5, 7) - 1].slice(0, 3)}`;
  const quadroMeses = (acao, prev) => `<div class="quadro">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(m => `<button class="mes" data-a="${acao}" data-v="${m}" ${acao === 'mesForm' ? apertado(F.meses === m) : ''}><b>${m}</b><span>${m === 1 ? 'mês' : 'meses'}</span><span>pare ${mesCurto(prev(m))}</span></button>`).join('')}</div>`;
  const botoesSexo = () => `<div class="sexo"><button class="bt sim" data-a="nasceu" data-v="macho">${ic.macho} Macho</button><button class="bt terra" data-a="nasceu" data-v="femea">${ic.femea} Fêmea</button></div>
    ${F.gemeos ? `<div class="bloco"><p class="rotulo">Gêmeos</p><button class="bt" data-a="nasceu" data-v="macho,macho">Dois machos</button><button class="bt" data-a="nasceu" data-v="femea,femea">Duas fêmeas</button><button class="bt" data-a="nasceu" data-v="macho,femea">Um macho e uma fêmea</button></div>` : '<button class="bt leve" data-a="gemeos">Nasceram gêmeos</button>'}`;
  // Anotar com data antiga pode não mudar a situação de hoje: avisa.
  const maisNova = (id, data) => eventosDe(id).some(e => e.data > data) ? '<p class="nota">Ela já tem uma anotação mais nova que esse dia. Confira o parto previsto antes de salvar.</p>' : '';
  T.reg = (tipo, id) => {
    const a = animal(id); if (!a || !TITULO[tipo]) return;
    const s = sitDe(id), h = hojeISO();
    let c = '';
    if (tipo === 'cobertura') {
      c = `${escolheData('Quando cobriu?')}${maisNova(id, F.data) || (s.sit === 'prenha' ? '<p class="nota">Ela está marcada como prenha. Se salvar, passa a valer esta cobertura.</p>' : '')}
        ${caixaPrev(simular(id, { tipo, data: F.data }))}<button class="bt sim" data-a="salvarReg">${ic.certo} Salvar cobertura</button>`;
    } else if (tipo === 'cio') {
      c = `${escolheData('Quando repetiu?')}<p>${s.previsto ? 'A cobertura anterior será cancelada e ela volta a ficar solteira.' : 'Ela não tem cobertura anotada.'}</p>
        <button class="bt sim" data-a="salvarReg">${ic.certo} Salvar</button>`;
    } else if (tipo === 'parto') {
      c = `${escolheData('Quando pariu?')}<p class="rotulo">Nasceu o quê? Toque para salvar</p>${botoesSexo()}`;
    } else {
      c = `${s.cobertura ? `<div class="previsto"><span>Cobriu ${falada(s.cobertura.data)}. Parto previsto</span><b>${dataCurta(s.previsto)}</b></div><button class="bt sim" data-a="salvarReg">${ic.certo} Sim, está prenha</button><p class="rotulo">Ou diga os meses pela barriga</p>` : '<p class="rotulo">Parece estar de quantos meses? Toque para salvar</p>'}
        ${quadroMeses('mesReg', m => simular(id, { tipo, data: h, meses: m }).previsto)}<p class="dica">O parto calculado assim é uma estimativa.</p>`;
    }
    return `${topo({ cobertura: 'Cobertura', parto: 'Parto', cio: 'Repetiu o cio', prenhez: 'Prenhez' }[tipo])}<main>${quem(a)}${c}</main>`;
  };
  // Segundo toque logo em seguida não grava de novo.
  let ultimoToque = 0;
  const repetido = () => { const t = Date.now(), r = t - ultimoToque < 700; if (!r) ultimoToque = t; return r; };
  async function anotar(id, tipo, extra = {}, depois) {
    if (repetido()) return;
    const data = extra.data || F.data || hojeISO(), a = animal(id);
    if (!ehData(data) || data > hojeISO()) return avisar('Escolha um dia que já passou.', null, true);
    const e = { id: novoId(), animal: id, tipo, data, criado: Date.now(), ...extra };
    const msg = { cobertura: 'cobertura anotada', parto: 'parto anotado', cio: 'voltou a ficar solteira', prenhez: 'marcada como prenha', solteira: 'marcada como solteira' }[tipo];
    if (await mudar(() => D.eventos.push(e), `${nome(a)}: ${msg}.`)) (depois || inicio)();
  }

  // ---------- cadastro ----------
  const CORES = ['Preta', 'Branca', 'Vermelha', 'Amarela', 'Malhada', 'Pintada', 'Cinza'];
  function telaCadastro(a, acao) {
    if (!F.ok) F = { ok: 1, tipo: a?.tipo || 'leite', nome: a?.nome || (acao === 'frase' && lido?.novo) || '', desc: a?.desc || '', foto: a ? fotos[a.id] || null : null, sit: 'solteira', data: hojeISO(), meses: null };
    const num = a?.num || D.prox;
    return `${topo(a ? 'Editar ' + esc(nome(a)) : 'Cadastrar vaca')}<main>
      <div class="partes"><button class="ficha" data-a="tipo" data-v="leite" ${apertado(F.tipo === 'leite')}>De leite</button><button class="ficha" data-a="tipo" data-v="criar" ${apertado(F.tipo === 'criar')}>De criar</button></div>
      ${F.tipo === 'leite' ? `<div class="bloco"><label class="rotulo" for="nome">Nome</label><input type="text" id="nome" data-f="nome" maxlength="40" autocapitalize="words" autocomplete="off" placeholder="Mimosa" value="${esc(F.nome)}"></div>` : `<div class="previsto"><span>Número dela</span><b>Nº ${num}</b></div>`}
      <div class="bloco"><label class="rotulo" for="desc">Cor ou marca</label><div class="fichas">${CORES.map(c => `<button class="ficha" data-a="cor" data-v="${c}" ${apertado(limpa(F.desc).split(' ').includes(limpa(c)))}>${c}</button>`).join('')}</div>
        <input type="text" id="desc" data-f="desc" maxlength="120" autocomplete="off" placeholder="Mancha branca na testa" value="${esc(F.desc)}"></div>
      <div class="bloco"><p class="rotulo">Foto</p>${F.foto ? `<img class="fotona" src="${esc(F.foto)}" alt="Foto escolhida">` : ''}
        <div class="duplos"><label class="bt escolher-arquivo">${ic.camera} Tirar foto<input type="file" accept="image/*" capture="environment" data-foto></label><label class="bt escolher-arquivo">${ic.galeria} Galeria<input type="file" accept="image/*" data-foto></label></div>
        ${F.foto ? '<button class="bt leve" data-a="semFoto">Tirar esta foto da ficha</button>' : ''}</div>
      ${a || acao ? '' : `<div class="bloco"><p class="rotulo">Como ela está?</p><div class="fichas">${Object.entries(SIT).map(([k, v]) => `<button class="ficha" data-a="sit" data-v="${k}" ${apertado(F.sit === k)}>${v[0]}</button>`).join('')}</div></div>
        ${F.sit === 'coberta' ? escolheData('Quando cobriu?') : F.sit === 'parida' ? escolheData('Quando pariu?') : F.sit === 'prenha' ? `<div class="bloco"><p class="rotulo">De quantos meses, mais ou menos?</p>${quadroMeses('mesForm', m => situacao([{ id: '_', tipo: 'prenhez', data: hojeISO(), meses: m, criado: 0 }], D.cfg.dias).previsto)}</div>` : ''}`}
      <button class="bt sim" data-a="salvarVaca">${ic.certo} ${acao ? 'Salvar e continuar' : 'Salvar'}</button>
      ${a || acao ? '' : `<button class="bt" data-a="salvarOutra">${ic.mais} Salvar e cadastrar outra</button>`}</main>`;
  }
  T.nova = acao => telaCadastro(null, acao);
  T.editar = id => animal(id) && telaCadastro(animal(id));
  async function salvarVaca(outra) {
    const [r, p] = rota(), ed = r === 'editar' ? animal(p) : null, nm = F.nome.trim().replace(/\s+/g, ' ');
    if (F.tipo === 'leite' && !nm) { avisar('Escreva o nome da vaca.', null, true); return document.getElementById('nome').focus(); }
    if (F.tipo === 'leite' && D.animais.some(x => x !== ed && x.nome && limpa(x.nome) === limpa(nm))) return avisar(`Já existe uma vaca chamada ${nm}. Use outro nome.`, null, true);
    if (!ed && !p && F.sit === 'prenha' && !F.meses) return avisar('Toque nos meses de prenhez.', null, true);
    if (!ed && !p && ['coberta', 'parida'].includes(F.sit) && (!ehData(F.data) || F.data > hojeISO())) return avisar('Escolha um dia que já passou.', null, true);
    if (repetido()) return;
    const id = ed?.id || novoId(), f = F;
    const ok = await mudar(() => {
      const a = ed ? animal(id) : { id, num: null, criado: Date.now() };
      a.tipo = f.tipo; a.desc = f.desc.trim(); a.nome = f.tipo === 'leite' ? nm : '';
      if (f.tipo === 'criar' && !a.num) a.num = D.prox++;
      if (!ed) D.animais.push(a);
      if (f.foto) fotos[id] = f.foto; else delete fotos[id];
      const tipo = { coberta: 'cobertura', prenha: 'prenhez', parida: 'parto' }[f.sit];
      if (!ed && !p && tipo) D.eventos.push({ id: novoId(), animal: id, tipo, criado: Date.now(), data: tipo === 'prenhez' ? hojeISO() : f.data, ...(tipo === 'prenhez' ? { meses: f.meses } : {}) });
    }, `${f.tipo === 'leite' ? nm : 'Nº ' + (ed?.num || D.prox)} ${ed ? 'atualizada' : 'cadastrada'}.`);
    if (!ok) return;
    guardarSempre();
    if (p === 'frase' && lido) { lido.id = id; lido.novo = null; trocar('frase'); }
    else if (p && !ed) trocar(`reg/${p}/${id}`);
    else if (outra) { F = {}; desenhar(); F.tipo = f.tipo; desenhar(); scrollTo(0, 0); }
    else voltar();
  }
  async function lerFoto(arq) {
    const url = URL.createObjectURL(arq);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.75);
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- frase falada ----------
  function entender() {
    fraseAtual = document.getElementById('frase').value;
    const r = interpretar(fraseAtual, D.animais, hojeISO());
    if (r.erro === 'vazio') return avisar('Fale ou escreva uma frase primeiro.', null, true);
    if (r.erro === 'negacao') return avisar('A frase tem "não". Só anoto o que aconteceu.', null, true);
    if (r.erro) return avisar('Não entendi. Diga a vaca e o que houve: cobriu, pariu, prenha ou repetiu.', null, true);
    lido = { ...r, id: r.candidatos.length === 1 ? r.candidatos[0] : null, novo: r.nomeNovo };
    ir('frase');
  }
  T.frase = () => {
    if (!lido) return;
    const l = lido, a = l.id && animal(l.id), h = hojeISO();
    const cab = `${topo('Confira')}<main><p class="dica">Você disse: "${esc(fraseAtual.trim())}"</p>`;
    if (!a) {
      const c = l.candidatos.map(animal).filter(Boolean);
      return `${cab}<p class="rotulo">${c.length ? 'Qual destas vacas? Uma de cada vez' : l.numeroNaoAchado ? `Não achei a vaca nº ${l.numeroNaoAchado}` : l.novo ? `Não achei a vaca ${esc(l.novo)}` : 'Não entendi qual é a vaca'}</p>
        ${c.map(x => `<button class="cartao" data-a="fraseVaca" data-v="${x.id}">${foto(x)}<span class="txt"><strong>${esc(nome(x))}</strong>${x.desc ? `<span>${esc(x.desc)}</span>` : ''}${etiqueta(sitDe(x.id).sit)}</span></button>`).join('')}
        <button class="bt ${c.length ? '' : 'sim'}" data-a="trocar" data-v="escolher/${l.acao}/frase">${ic.lupa} Escolher na lista</button>
        <button class="bt" data-a="ir" data-v="nova/frase">${ic.mais} ${l.novo && !c.length ? 'Cadastrar ' + esc(l.novo) : 'Cadastrar vaca nova'}</button></main>`;
    }
    const s = sitDe(a.id), falta = l.acao === 'parto' && !l.bezerros || l.acao === 'prenhez' && !l.meses && !s.cobertura;
    const semCob = l.acao === 'cio' && !s.previsto;
    const n = simular(a.id, { tipo: l.acao, data: l.data, ...(l.meses ? { meses: l.meses } : {}) });
    const tit = { cobertura: 'Cobriu', parto: 'Pariu' + (l.bezerros ? ': ' + bez(l.bezerros) : ''), cio: 'Repetiu o cio', prenhez: 'Está prenha' + (l.meses ? `, uns ${String(l.meses).replace('.', ',')} ${l.meses === 1 ? 'mês' : 'meses'}` : '') }[l.acao];
    const av = { hoje: 'Você não falou o dia, então coloquei hoje.', invalida: 'Não entendi o dia, então coloquei hoje.', futura: 'O dia falado ainda não chegou, então coloquei hoje.', aprox: 'O dia é aproximado.' }[l.avisoData];
    return `${cab}<section class="entendi"><p>Entendi assim:</p>${quem(a)}<p class="acao">${tit}</p><p><strong>${semanaDe(l.data)}, ${dataCurta(l.data)}</strong>${l.data === h ? ' (hoje)' : ''}</p>${av ? `<p class="dica">${av}</p>` : ''}
        ${l.parecido ? '<p class="estimativa">O nome é parecido. Confira se é esta vaca.</p>' : ''}${semCob ? '<p class="estimativa">Ela não tem cobertura anotada para cancelar.</p>' : ''}</section>
      ${maisNova(a.id, l.data)}${falta ? '' : caixaPrev(n)}
      ${falta && l.acao === 'parto' ? `<p class="rotulo">Nasceu o quê? Toque para salvar</p>${botoesSexo()}` : falta ? `<p class="rotulo">De quantos meses? Toque para salvar</p>${quadroMeses('mesReg', m => simular(a.id, { tipo: 'prenhez', data: l.data, meses: m }).previsto)}`
        : `<button class="bt sim" data-a="salvarFrase">${ic.certo} Está certo, salvar</button>`}
      <div class="duplos"><button class="bt" data-a="corrigir">${ic.lapis} Corrigir</button><button class="bt" data-a="fraseOutra">${ic.vaca} Outra vaca</button></div></main>`;
  };
  function fimFrase() { lido = null; fraseAtual = ''; inicio(); }

  // ---------- ajustes e backup ----------
  T.ajustes = () => `${topo('Ajustes e backup')}<main>
    <section class="bloco"><h2 class="rotulo">Backup</h2><p>${D.cfg.backup ? `Última cópia: ${falada(D.cfg.backup)}.` : 'Você ainda não fez uma cópia.'}</p>
      ${podeMandar() ? `<button class="bt sim" data-a="mandar">${ic.mandar} Mandar cópia (WhatsApp, Drive)</button>` : ''}
      <button class="bt ${podeMandar() ? '' : 'sim'}" data-a="baixar">${ic.salvar} Salvar cópia no celular</button>
      <label class="bt escolher-arquivo">${ic.abrir} Restaurar uma cópia<input type="file" accept=".json,.txt,application/json,text/plain" data-restaurar></label></section>
    ${F.volta ? `<section class="nota"><p><strong>Restaurar esta cópia?</strong><br>Ela tem ${F.volta.dados.animais.length} vacas e ${F.volta.dados.eventos.length} anotações${F.volta.feito ? `, feita em ${dataCurta(F.volta.feito)}` : ''}.</p><p>As ${D.animais.length} vacas que estão no aplicativo agora serão trocadas por ela.</p><button class="bt terra" data-a="restaurar">Sim, restaurar</button><button class="bt" data-a="naoRestaurar">Não, deixar como está</button></section>` : ''}
    <section class="bloco"><h2 class="rotulo">Dias de gestação</h2><div class="passo"><button data-a="dias" data-v="-1" aria-label="Menos um dia">−</button><b>${D.cfg.dias} dias</b><button data-a="dias" data-v="1" aria-label="Mais um dia">+</button></div><p class="dica">O normal é 285. Mudar aqui recalcula todos os partos previstos.</p></section>
    ${instalar ? `<button class="bt sim" data-a="instalar">${ic.celular} Instalar no celular</button>` : ''}</main>`;
  const pacote = () => JSON.stringify({ app: 'controle-do-gado', feito: hojeISO(), dados: D, fotos });
  const podeMandar = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }); } catch { return false; } };
  const marcarBackup = async () => { if (await mudar(() => { D.cfg.backup = hojeISO(); }, 'Cópia feita.', false)) desenhar(); };
  function conferirCopia(txt) {
    const p = JSON.parse(txt), d = p.dados, dic = o => o && typeof o === 'object' && !Array.isArray(o);
    if (p.app !== 'controle-do-gado' || !dic(d) || !Array.isArray(d.animais) || !Array.isArray(d.eventos)) throw Error('formato');
    const idOk = s => typeof s === 'string' && /^[a-z0-9]{1,40}$/.test(s), ids = new Set();
    const animais = d.animais.map(a => {
      if (!idOk(a.id) || ids.has(a.id)) throw Error('vaca'); ids.add(a.id);
      const num = Number.isInteger(a.num) && a.num > 0 ? a.num : null, nm = String(a.nome || '').slice(0, 40);
      if (!num && !nm) throw Error('vaca');
      return { id: a.id, tipo: a.tipo === 'criar' ? 'criar' : 'leite', nome: nm, num, desc: String(a.desc || '').slice(0, 120), criado: +a.criado || 0 };
    });
    const eventos = d.eventos.filter(e => ids.has(e.animal)).map(e => {
      if (!idOk(e.id) || !ehData(e.data) || !['cobertura', 'prenhez', 'cio', 'parto', 'solteira'].includes(e.tipo)) throw Error('anotação');
      const x = { id: e.id, animal: e.animal, tipo: e.tipo, data: e.data, criado: +e.criado || 0 };
      if (e.meses > 0 && e.meses < 10) x.meses = +e.meses;
      if (e.semCio) x.semCio = true;
      if (Array.isArray(e.bezerros)) x.bezerros = e.bezerros.filter(b => b === 'macho' || b === 'femea').slice(0, 3);
      return x;
    });
    const fs = {};
    for (const [k, v] of Object.entries(dic(p.fotos) ? p.fotos : {})) if (ids.has(k) && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) fs[k] = v;
    const dd = Math.round(+d.cfg?.dias);
    return { feito: ehData(p.feito) ? p.feito : null, fotos: fs, dados: { v: 1, animais, eventos, prox: Math.max(+d.prox || 1, 1, ...animais.map(a => (a.num || 0) + 1)), cfg: { dias: dd >= 270 && dd <= 300 ? dd : 285, backup: ehData(p.feito) ? p.feito : null, inicio: hojeISO() } } };
  }

  // Pede ao Android para não apagar os dados quando faltar espaço.
  const guardarSempre = () => navigator.storage?.persist?.().catch(() => {});

  // ================= toques =================
  const A = {
    ir: v => { if (/^(vacas|escolher)/.test(v)) { busca = ''; } if (v === 'nova') lido = null; ir(v); }, trocar: v => { busca = ''; trocar(v); }, voltar,
    filtro: v => { filtro = v; desenhar(); },
    data: v => { F.outro = !v; if (v) F.data = v; desenhar(); },
    salvarReg: () => { const [, t, id] = rota(); anotar(id, t, t === 'prenhez' ? { data: hojeISO() } : {}, t === 'cio' ? () => trocar('depoisCio/' + id) : null); },
    mesReg: v => { const [r, , id] = rota(); r === 'frase' ? anotar(lido.id, 'prenhez', { data: lido.data, meses: +v }, fimFrase) : anotar(id, 'prenhez', { data: hojeISO(), meses: +v }); },
    nasceu: v => { const [r, , id] = rota(), b = { bezerros: v.split(',') }; r === 'frase' ? anotar(lido.id, 'parto', { data: lido.data, ...b }, fimFrase) : anotar(id, 'parto', b); },
    gemeos: () => { F.gemeos = 1; desenhar(); },
    semCio: v => mudar(() => { D.eventos.find(e => e.id === v).semCio = true; }, 'Certo, ela continua coberta.').then(desenhar),
    solteira: v => anotar(v, 'solteira', { data: hojeISO() }, desenhar),
    apagarEvento: v => mudar(() => { D.eventos = D.eventos.filter(e => e.id !== v); }, 'Anotação apagada.').then(desenhar),
    tirar: v => { const a = animal(v); if (confirm(`Tirar ${nome(a)} do rebanho? O histórico dela também sai.`)) mudar(() => { D.animais = D.animais.filter(x => x.id !== v); D.eventos = D.eventos.filter(e => e.animal !== v); delete fotos[v]; }, `${nome(a)} saiu do rebanho.`).then(ok => ok && voltar()); },
    tipo: v => { F.tipo = v; desenhar(); }, sit: v => { F.sit = v; desenhar(); }, mesForm: v => { F.meses = +v; desenhar(); }, semFoto: () => { F.foto = null; desenhar(); },
    cor: v => { const ps = F.desc.split(/,\s*/).filter(Boolean), i = ps.findIndex(p => limpa(p) === limpa(v)); if (i >= 0) ps.splice(i, 1); else ps.unshift(v); F.desc = ps.map((p, j) => j ? p : p[0].toUpperCase() + p.slice(1)).join(', '); desenhar(); },
    salvarVaca: () => salvarVaca(false), salvarOutra: () => salvarVaca(true),
    fraseVaca: v => { lido.id = v; lido.parecido = false; busca = ''; trocar('frase'); }, fraseOutra: () => { busca = ''; trocar(`escolher/${lido.acao}/frase`); },
    salvarFrase: () => anotar(lido.id, lido.acao, { data: lido.data, ...(lido.meses ? { meses: lido.meses } : {}), ...(lido.bezerros ? { bezerros: lido.bezerros } : {}) }, lido.acao === 'cio' ? () => { const id = lido.id; lido = null; fraseAtual = ''; trocar('depoisCio/' + id); } : fimFrase),
    corrigir: () => { const l = lido; trocar(`reg/${l.acao}/${l.id}`); F.data = l.data; desenhar(); },
    cobriuDeNovo: v => trocar('reg/cobertura/' + v), inicio,
    dias: v => { const n = D.cfg.dias + +v; if (n >= 270 && n <= 300) mudar(() => { D.cfg.dias = n; }).then(desenhar); },
    baixar: () => { const u = URL.createObjectURL(new Blob([pacote()], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `gado-${hojeISO()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); marcarBackup(); },
    mandar: async () => { try { await navigator.share({ files: [new File([pacote()], `gado-${hojeISO()}.txt`, { type: 'text/plain' })], title: 'Backup do gado' }); marcarBackup(); } catch (e) { if (e.name !== 'AbortError') avisar('Não consegui mandar. Use "Salvar cópia no celular".', null, true); } },
    restaurar: async () => { const v = F.volta; if (await mudar(() => { D = v.dados; fotos = v.fotos; }, 'Cópia restaurada.')) inicio(); }, naoRestaurar: () => { F.volta = null; desenhar(); },
    falar: () => { const f = document.getElementById('frase'); f.focus({ preventScroll: true }); f.closest('form').scrollIntoView({ block: 'center' }); },
    instalar: async () => { const p = instalar; instalar = null; await p?.prompt(); desenhar(); }
  };
  T.depoisCio = id => animal(id) && `${topo('Repetiu o cio')}<main>${quem(animal(id))}<p class="calmo">Cobertura anterior cancelada.</p><p class="rotulo">Ela já cobriu de novo?</p><button class="bt sim" data-a="cobriuDeNovo" data-v="${id}">${ic.cobertura} Sim, cobriu</button><button class="bt" data-a="inicio">Ainda não</button></main>`;

  $app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.v); });
  $app.addEventListener('submit', e => { e.preventDefault(); entender(); });
  $app.addEventListener('keydown', e => { if (e.target.id === 'frase' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); entender(); } });
  $app.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'frase') fraseAtual = t.value;
    else if (t.dataset.f) F[t.dataset.f] = t.value;
    else if ('busca' in t.dataset) { busca = t.value; document.getElementById('lista').innerHTML = itens(); }
  });
  $app.addEventListener('change', async e => {
    const t = e.target, arq = t.files?.[0];
    if (t.dataset.f === 'data') { F.outro = true; return desenhar(); }
    if (!arq) return;
    if ('foto' in t.dataset) { const f = F; try { f.foto = await lerFoto(arq); if (F === f) desenhar(); } catch { avisar('Não consegui abrir essa foto.', null, true); } }
    if ('restaurar' in t.dataset) { const f = F; try { f.volta = conferirCopia(await arq.text()); if (F === f) desenhar(); } catch (x) { console.error(x); avisar('Esse arquivo não é uma cópia do Controle do Gado.', null, true); } t.value = ''; }
  });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; if (db && !rota().length && document.activeElement?.id !== 'frase') desenhar(); });
  addEventListener('appinstalled', () => { instalar = null; guardarSempre(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && db && !rota().length && document.activeElement?.id !== 'frase') desenhar(); });

  // Guarda o aplicativo no aparelho. Com internet ruim pode falhar: tenta de novo e avisa quando ficar pronto.
  if ('serviceWorker' in navigator) {
    const sw = navigator.serviceWorker, deNovo = () => setTimeout(guardarApp, 15000);
    const guardarApp = () => sw.register('sw.js').then(r => {
      const n = r.installing;
      if (n && !r.active) n.addEventListener('statechange', () => { if (n.state === 'redundant') deNovo(); });
    }).catch(e => { console.error(e); if (!sw.controller) deNovo(); });
    if (!sw.controller) sw.ready.then(() => avisar('Pronto! Já pode usar sem internet.'));
    guardarApp();
  }
  carregar().then(desenhar).catch(e => { console.error(e); $app.innerHTML = '<main><p class="nota">Não consegui abrir os dados. Feche o aplicativo e abra de novo.</p></main>'; });
})();
