/* Regras do rebanho: datas, situação da vaca, avisos e interpretação das frases. */
(function (g) {
  const { semAcento, extensoParaNumero } = typeof module !== 'undefined' ? require('./numeros.js') : g.Numeros;
  const MES = 30.4;
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

  // ---------- datas (sempre texto AAAA-MM-DD, sem fuso) ----------
  const p2 = n => String(n).padStart(2, '0');
  const ms = iso => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
  const deMs = t => new Date(t).toISOString().slice(0, 10);
  const somaDias = (iso, n) => deMs(ms(iso) + n * 864e5);
  const difDias = (a, b) => Math.round((ms(a) - ms(b)) / 864e5); // a - b
  const hojeISO = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  function dataValida(a, m, d) {
    const x = new Date(Date.UTC(a, m - 1, d));
    return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? deMs(x.getTime()) : null;
  }
  const ehData = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && dataValida(...s.split('-').map(Number)) === s;

  // ---------- situação da vaca, calculada a partir dos registros ----------
  function situacao(eventos, dias) {
    const evs = [...eventos].sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : a.criado - b.criado);
    let s = { sit: 'solteira', desde: null, previsto: null, estimativa: false, cobertura: null };
    const canceladas = new Set();
    for (const e of evs) {
      if (e.tipo === 'cobertura') {
        if (s.cobertura) canceladas.add(s.cobertura.id);
        s = { sit: 'coberta', desde: e.data, previsto: somaDias(e.data, dias), estimativa: false, cobertura: e };
      } else if (e.tipo === 'prenhez') {
        const n = { sit: 'prenha', desde: e.data, previsto: s.previsto, estimativa: s.estimativa, cobertura: s.cobertura };
        if (e.meses) {
          // Se a cobertura anotada combina com a barriga, a data dela é mais certa.
          const combina = s.cobertura && Math.abs(difDias(e.data, s.cobertura.data) - e.meses * MES) <= 45;
          if (!combina) {
            n.previsto = somaDias(e.data, Math.round(dias - e.meses * MES));
            n.estimativa = true; n.cobertura = null;
          }
        }
        s = n;
      } else {
        if (e.tipo === 'cio' && s.cobertura) canceladas.add(s.cobertura.id);
        s = { sit: e.tipo === 'parto' ? 'parida' : 'solteira', desde: e.data, previsto: null, estimativa: false, cobertura: null };
      }
    }
    return { ...s, canceladas, ordenados: evs };
  }

  // Aviso do cio: de 18 a 24 dias depois da cobertura (o cio volta em cerca de 21).
  function avisoCio(s, hoje) {
    if (s.sit !== 'coberta' || !s.cobertura || s.cobertura.semCio) return null;
    const d = difDias(hoje, s.cobertura.data);
    return d >= 18 && d <= 24 ? d : null;
  }

  // ---------- frases ----------
  const PARADAS = new Set(('a o as os um uma e de da do das dos na no nas nos em com que foi esta ta tava estava ja hoje ontem vaca vacas novilha numero minha meu bezerro bezerra bezerros bezerras macho femea machos femeas ' +
    'cio repetiu cobriu coberta cruzou pariu parida nasceu deu cria luz teve ganhou prenha prenhe touro boi pegou montou meses mes dia dias semana passada passado atras ha faz tem uns umas quase mais ou menos ' +
    'manha tarde noite cedo agora de novo outra vez voltou entrou pela pelo barriga acho parece la aqui ela gemeos casal feira meio meia nao segurou grande').split(' '));

  function distancia(a, b) {
    let l = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const n = [i];
      for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      l = n;
    }
    return l[b.length];
  }
  const limpa = s => semAcento(s).replace(/[^a-z0-9/,.]+/g, ' ').replace(/[.,](?!\d)/g, ' ').replace(/(^|\D)[.,]/g, '$1 ').replace(/\s+/g, ' ').trim();

  function acharData(t, hoje) {
    const [ano, mes] = hoje.split('-').map(Number);
    let m, data = null, aprox = false;
    const tira = () => { t = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' '); };
    const passado = (d, mm, a) => {
      if (a) return dataValida(a < 100 ? 2000 + a : a, mm, d);
      const x = dataValida(ano, mm, d);
      return x && x <= hoje ? x : dataValida(ano - 1, mm, d);
    };
    const nomes = MESES.map(semAcento).join('|');
    const n = x => x === 'um' || x === 'uma' ? 1 : Number(x);
    if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/))) { data = passado(+m[1], +m[2], +m[3] || 0); tira(); }
    else if ((m = t.match(new RegExp(`\\b(?:dia )?(\\d{1,2}|primeiro) de (${nomes})(?: de (\\d{4}))?\\b`)))) {
      data = passado(m[1] === 'primeiro' ? 1 : +m[1], MESES.map(semAcento).indexOf(m[2]) + 1, +m[3] || 0); tira();
    } else if ((m = t.match(/\bdia (\d{1,2}|primeiro) do mes passado\b/))) {
      data = dataValida(mes === 1 ? ano - 1 : ano, mes === 1 ? 12 : mes - 1, m[1] === 'primeiro' ? 1 : +m[1]); tira();
    } else if ((m = t.match(/\bdia (\d{1,2}|primeiro) d[oe] (?:mes )?(\d{1,2})\b/))) { data = passado(m[1] === 'primeiro' ? 1 : +m[1], +m[2], 0); tira(); }
    else if ((m = t.match(/\bdia (\d{1,2}|primeiro)\b/))) {
      const d = m[1] === 'primeiro' ? 1 : +m[1];
      let a = ano, mm = mes;
      for (let i = 0; i < 3 && !(data && data <= hoje); i++) { data = dataValida(a, mm, d); if (--mm < 1) { mm = 12; a--; } }
      tira();
    } else if ((m = t.match(/\b(anteontem|antes de ontem|antiontem)\b/))) { data = somaDias(hoje, -2); tira(); }
    else if ((m = t.match(/\bontem\b/))) { data = somaDias(hoje, -1); tira(); }
    else if ((m = t.match(/\bhoje\b/))) { data = hoje; tira(); }
    else if ((m = t.match(/\b(?:ha|a|faz|tem) (?:uns |umas |quase )?(\d+|um|uma) (dias?|semanas?|mes(?:es)?)(?: atras)?\b/) || t.match(/\b(\d+|um|uma) (dias?|semanas?|mes(?:es)?) atras\b/))) {
      const u = m[2][0]; aprox = u !== 'd';
      data = somaDias(hoje, -Math.round(n(m[1]) * (u === 'd' ? 1 : u === 's' ? 7 : MES))); tira();
    } else if ((m = t.match(/\b(?:(?:na|no|nesta|nessa|neste|nesse|ultima|ultimo) )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?: feira)?(?: passad[ao])?\b(?! cria)/))) {
      const alvo = DIAS.map(semAcento).indexOf(m[1]), h = new Date(ms(hoje)).getUTCDay();
      data = somaDias(hoje, -((h - alvo + 7) % 7 || 7)); tira();
    } else if ((m = t.match(/\bsemana passada\b/))) { data = somaDias(hoje, -7); aprox = true; tira(); }
    else if ((m = t.match(/\bmes passado\b/))) { data = somaDias(hoje, -30); aprox = true; tira(); }
    return { t, data, falou: !!m, aprox };
  }

  /* animais: [{id, tipo:'leite'|'criar', nome, num, desc}]
     devolve {erro} ou {acao, candidatos, parecido, nomeNovo, data, avisoData, meses, bezerros} */
  function interpretar(frase, animais, hoje) {
    let t = ' ' + limpa(frase) + ' ';
    if (!t.trim()) return { erro: 'vazio' };
    let candidatos = [], parecido = false, nomeNovo = null;

    // 1) vaca pelo nome (nomes compridos primeiro: "Estrela Preta" antes de "Estrela")
    const comNome = animais.filter(a => a.nome).map(a => ({ a, n: limpa(a.nome) })).filter(x => x.n).sort((x, y) => y.n.length - x.n.length);
    for (const { a, n } of comNome) {
      if (t.includes(` ${n} `)) {
        candidatos.push(...comNome.filter(x => x.n === n).map(x => x.a.id));
        t = t.split(` ${n} `).join('  ');
      }
    }

    // 2) o que aconteceu
    t = ' ' + extensoParaNumero(t.trim(), false) + ' ';
    const tem = r => r.test(t);
    const cobriu = tem(/\b(cobriu|cobriram|cubriu|cobrio|coberta|cobertura|cruzou|cruzada|montou|monta|enxertou|enxertada)\b/);
    let acao = null;
    if (tem(/\bnao\b/)) {
      if (tem(/\bnao (?:\w+ )?(segurou|pegou|emprenhou|enxertou|vingou)\b/)) acao = 'cio';
      else return { erro: 'negacao' };
    } else if (tem(/\brepeti(u|ndo)\b|\bvoltou (?:\w+ )?cio\b|\bcio de novo\b/)) acao = 'cio';
    else if (tem(/\b(pariu|pariram|pario|parida|nasceu|nasceram|deu cria|deu a luz)\b|\b(teve|ganhou) .*(bezerr|cria)/)) acao = 'parto';
    else if (tem(/\b(prenha|prenhe|prenhes|prenhez|prenhada|emprenhou|buchuda|barriga|barriguda|gravida|cheia|amojando|amojada)\b/)) acao = 'prenhez';
    else if (cobriu || tem(/\btouro\b/)) acao = 'cobertura';
    else if (tem(/\bcio\b/)) acao = 'cio';

    // 3) meses de barriga (antes da data, para "prenha de 7 meses" não virar data)
    let meses = null, m;
    if (acao === 'prenhez' && (m = t.match(/\b(\d{1,2}|um|uma) mes(?:es)?( e meio)?\b/))) {
      meses = (/^u/.test(m[1]) ? 1 : +m[1]) + (m[2] ? 0.5 : 0);
      if (meses < 1 || meses > 9.5) meses = null; else meses = Math.min(9, meses);
      t = t.replace(m[0], ' ');
    }

    // 4) bezerro
    let bezerros = null;
    if (acao === 'parto') {
      const plural = tem(/\b(gemeos|gemeas|casal)\b|\b(2|dois|duas) (bezerr|mach|feme)/);
      const macho = tem(/\bmachos?\b|\bmachinho\b/), femea = tem(/\bfemeas?\b|\bbezerras?\b|\bnovilha\b|\bfemeazinha\b/);
      if (plural) bezerros = tem(/\bcasal\b/) || macho && femea ? ['macho', 'femea'] : macho ? ['macho', 'macho'] : femea ? ['femea', 'femea'] : null;
      else if (macho !== femea) bezerros = [macho ? 'macho' : 'femea'];
      t = t.replace(/\b\d+ (?=bezerr|mach|feme)/g, ' ');
    }

    // 5) data
    const d = acharData(t, hoje); t = d.t;
    let data = d.data, avisoData = null;
    if (d.falou && !data) avisoData = 'invalida';
    else if (data && data > hoje) { data = null; avisoData = 'futura'; }
    else if (!d.falou) avisoData = 'hoje';
    else if (d.aprox) avisoData = 'aprox';
    if (!data) data = hoje;

    // 6) vaca pelo número, por nome parecido ou pela descrição
    if (!candidatos.length) {
      m = t.match(/\b(?:vaca|novilha|numero|n|no|brinco) ?(?:numero )?(\d{1,4})\b/) || t.match(/\b(\d{1,4})\b/);
      if (m) {
        candidatos = animais.filter(a => a.num === +m[1]).map(a => a.id);
        if (!candidatos.length) return acao ? { acao, candidatos, numeroNaoAchado: +m[1], data, avisoData, meses, bezerros } : { erro: 'acao' };
      }
    }
    const sobras = t.split(/[^a-z]+/).filter(w => w.length > 2 && !PARADAS.has(w));
    if (!candidatos.length) {
      for (const w of sobras) for (const { a, n } of comNome) {
        const lim = n.length >= 8 ? 2 : n.length >= 4 ? 1 : 0;
        if (lim && w.length >= 4 && distancia(w, n) <= lim && !candidatos.includes(a.id)) candidatos.push(a.id);
      }
      parecido = candidatos.length > 0;
    }
    if (!candidatos.length && sobras.length) {
      const pts = animais.filter(a => a.desc).map(a => {
        const ws = limpa(a.desc).split(' ');
        return { id: a.id, p: sobras.filter(w => ws.includes(w)).length };
      }).filter(x => x.p);
      const max = Math.max(0, ...pts.map(x => x.p));
      candidatos = pts.filter(x => x.p === max).map(x => x.id);
      parecido = candidatos.length > 0;
      if (!candidatos.length) {
        const w = sobras.find(x => !/^(prenh|cobr|cubr|cruz|mont|enxert|pari|nasc|repet|emprenh|buchud|barrig|gravid|chei|amoj|gem|pass|ultim)/.test(x));
        if (w) nomeNovo = w[0].toUpperCase() + w.slice(1);
      }
    }
    if (!acao) return { erro: 'acao', candidatos };
    return { acao, candidatos, parecido, nomeNovo, data, avisoData, meses, bezerros };
  }

  const api = { MESES, DIAS, somaDias, difDias, hojeISO, ehData, situacao, avisoCio, interpretar, limpa };
  if (typeof module !== 'undefined') module.exports = api; else g.Regras = api;
})(globalThis);
