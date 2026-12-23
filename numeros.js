/* Troca números por extenso por algarismos: "vinte e três" -> "23".
   Recebe texto já sem acentos e em minúsculas. */
(function (g) {
  const U = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
  const D = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
  const C = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };
  const val = w => Object.hasOwn(U, w) ? U[w] : Object.hasOwn(D, w) ? D[w] : Object.hasOwn(C, w) ? C[w] : null;
  // o próximo número só se junta se couber na "casa" que falta: 20+3 sim, 20+40 não
  const cabe = (atual, n) => atual === 0 ? true : atual % 100 === 0 ? n < 100 : atual % 100 >= 20 && atual % 10 === 0 ? n < 10 : false;

  function semAcento(s) {
    return String(s).toLowerCase().replace(/[ºª°]/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function extensoParaNumero(texto, trocarUm) {
    const t = texto.split(/(\s+|[,.](?!\d)|[;:!?])/).filter(x => x !== '' && !/^\s+$/.test(x));
    const out = [];
    for (let i = 0; i < t.length;) {
      const sozinhoUm = (t[i] === 'um' || t[i] === 'uma') && !trocarUm;
      if ((val(t[i]) === null && t[i] !== 'mil') || sozinhoUm) { out.push(t[i++]); continue; }
      let total = 0, parte = 0, mil = false;
      if (t[i] === 'mil') { total = 1000; mil = true; } else parte = val(t[i]);
      i++;
      for (;;) {
        if (t[i] === 'mil' && !mil) { total = parte * 1000; parte = 0; mil = true; i++; continue; }
        const e = t[i] === 'e' ? 1 : 0;
        const n = val(t[i + e]);
        if (n === null || !(e || mil && parte === 0) || !cabe(parte, n) || (parte === 0 && !mil)) break;
        parte += n; i += e + 1;
      }
      out.push(String(total + parte));
    }
    return out.join(' ').replace(/\s+([,.;:!?])/g, '$1');
  }
  const api = { semAcento, extensoParaNumero };
  if (typeof module !== 'undefined') module.exports = api; else g.Numeros = api;
})(globalThis);
