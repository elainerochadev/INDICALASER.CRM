import test from 'node:test';
import assert from 'node:assert/strict';
import * as r from '../src/domain/referralRules.js';
import { criarStore } from '../src/state/store.js';

test('transições e benefício', () => {
  assert.ok(r.podeTransicionar('Agendado', 'Fechou Pacote'));
  assert.throws(() => r.validarTransicao('Novo', 'Fechou Pacote'));
  assert.deepEqual(r.LISTA_STATUS.map(r.statusBeneficio), ['Pendente', 'Pendente', 'Pendente', 'Liberado', 'Não elegível']);
});

test('telefone e WhatsApp', () => {
  assert.equal(r.formatarCelular('+55 21 99999-8888'), '(21) 99999-8888');
  assert.equal(r.formatarCelular('55999998888'), '(55) 99999-8888');
  for (const ruim of ['2133334444', '20999998888', 'abc21999998888', '']) assert.equal(r.celularValido(ruim), false);
  const url = r.urlWhatsApp('21999998888', { cliente: 'Ana & Bia' });
  assert.ok(url.startsWith('https://wa.me/5521999998888?text=Ol%C3%A1%2C%20Ana%20%26%20Bia'));
  assert.throws(() => r.urlWhatsApp('21999998888'), /cliente/);
});

test('KPIs, ranking e integração com o store', () => {
  const m = new Map();
  const store = criarStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) });
  const { aplicadoras, indicacoes } = store.estado();
  assert.deepEqual(r.calcularKPIs(indicacoes), { total: 3, convertidos: 1, taxaConversao: 33.3 });
  assert.equal(r.rankingAplicadoras(aplicadoras, indicacoes)[0].id, 'apl-2');
  assert.equal(r.calcularKPIs([]).taxaConversao, 0);
  assert.throws(() => store.indicacoes.editar('ind-1', { status: 'Fechou Pacote' }));
});

test('cadastro exige consentimento e trava a indicadora após o fechamento', () => {
  const m = new Map();
  const store = criarStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) });
  const dados = { aplicadoraId: 'apl-1', cliente: 'B', telefone: '21988887777', indicadora: 'A', telefoneIndicadora: '21977776666', data: '2026-12-30' };
  assert.throws(() => store.indicacoes.criar(dados), /consentimento/);
  assert.equal(store.indicacoes.criar({ ...dados, consentimento: true }).status, 'Novo');
  assert.throws(() => store.indicacoes.editar('ind-3', { indicadora: 'Outra' }), /Pacote fechado/);
});
