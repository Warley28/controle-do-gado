const test = require('node:test'), eq = require('node:assert/strict').deepEqual;
const R = require('../regras.js');
const H = '2026-12-23'; // quarta-feira
const A = [
  { id: 'm', nome: 'Mimosa', num: null }, { id: 'e', nome: 'Estrela' }, { id: 'ep', nome: 'Estrela Preta' }, { id: 'c', nome: 'Conceição' },
  { id: 'n12', num: 12, desc: 'Preta, mancha na testa' }, { id: 'n23', num: 23, desc: 'Vermelha' }
];
const i = f => R.interpretar(f, A, H);
const caso = (f, esperado) => test(f, () => { const r = i(f); for (const k in esperado) eq(r[k], esperado[k], k + ' ' + JSON.stringify(r)); });
caso('Mimosa cobriu hoje', { acao: 'cobertura', candidatos: ['m'], data: H, avisoData: null });
caso('Estrela pariu, bezerro macho', { acao: 'parto', candidatos: ['e'], bezerros: ['macho'], data: H, avisoData: 'hoje' });
caso('A Estrela Preta pariu ontem uma bezerra', { candidatos: ['ep'], bezerros: ['femea'], data: '2026-12-22' });
caso('mimoza cobriu anteontem', { candidatos: ['m'], parecido: true, data: '2026-12-21' });
caso('conceicao repetiu o cio', { acao: 'cio', candidatos: ['c'] });
caso('Mimosa não segurou', { acao: 'cio', candidatos: ['m'] });
caso('Mimosa não pariu', { erro: 'negacao' });
caso('vaca 12 prenha de sete meses', { acao: 'prenhez', candidatos: ['n12'], meses: 7 });
caso('a vinte e três cobriu dia 20', { acao: 'cobertura', candidatos: ['n23'], data: '2026-12-20' });
caso('Vaca número 12 cobriu dia 28', { candidatos: ['n12'], data: '2026-11-28' });
caso('Mimosa cobriu há 3 dias', { data: '2026-12-20' });
caso('Mimosa cobriu faz uma semana', { data: '2026-12-16', avisoData: 'aprox' });
caso('Mimosa cobriu 5 de março', { data: '2026-03-05' });
caso('Mimosa cobriu 28/12', { data: '2025-12-28' });
caso('Mimosa cobriu dia primeiro de dezembro', { data: '2026-12-01' });
caso('Mimosa cobriu na segunda-feira', { data: '2026-12-21' });
caso('Mimosa cobriu dia 31 de fevereiro', { avisoData: 'invalida', data: H });
caso('Estrela pariu dois bezerros, um macho e uma fêmea', { bezerros: ['macho', 'femea'], candidatos: ['e'] });
caso('Estrela pariu um bezerro', { bezerros: null, candidatos: ['e'] });
caso('A vermelha cobriu hoje', { candidatos: ['n23'], parecido: true });
caso('Pintada cobriu hoje', { candidatos: [], nomeNovo: 'Pintada' });
caso('vaca 99 cobriu', { numeroNaoAchado: 99 });
caso('Mimosa estava no cio e cobriu hoje', { acao: 'cobertura' });
caso('o touro pegou a Mimosa ontem', { acao: 'cobertura', data: '2026-12-22', candidatos: ['m'] });
caso('Mimosa e Estrela cobriram hoje', { acao: 'cobertura', candidatos: ['e', 'm'] });
caso('Mimosa bonita', { erro: 'acao' });

const ev = (tipo, data, x = {}) => ({ id: tipo + data, tipo, data, criado: 0, ...x });
test('285 dias', () => { const s = R.situacao([ev('cobertura', H)], 285); eq([s.sit, s.previsto, s.estimativa], ['coberta', '2027-10-04', false]); });
test('cio cancela cobertura', () => { const s = R.situacao([ev('cobertura', '2026-12-01'), ev('cio', H)], 285); eq([s.sit, s.previsto, [...s.canceladas]], ['solteira', null, ['cobertura2026-12-01']]); });
test('prenhez pela barriga é estimativa', () => { const s = R.situacao([ev('prenhez', H, { meses: 7 })], 285); eq([s.sit, s.previsto, s.estimativa], ['prenha', '2027-03-05', true]); });
test('barriga que combina mantém a data da cobertura', () => { const s = R.situacao([ev('cobertura', '2026-06-01'), ev('prenhez', H, { meses: 7 })], 285); eq([s.previsto, s.estimativa], ['2027-03-13', false]); });
test('parto encerra', () => { const s = R.situacao([ev('cobertura', '2026-03-01'), ev('parto', H)], 285); eq([s.sit, s.previsto], ['parida', null]); });
test('aviso de cio', () => {
  const f = d => R.avisoCio(R.situacao([ev('cobertura', R.somaDias(H, -d))], 285), H);
  eq([f(17), f(18), f(21), f(24), f(25)], [null, 18, 21, 24, null]);
});
