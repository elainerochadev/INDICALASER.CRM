import test from 'node:test';
import assert from 'node:assert/strict';
import { criarStore, CHAVE } from '../src/state/store.js';

const memoria = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test('dados de demonstração e persistência', () => {
  const s = memoria();
  const { aplicadoras, indicacoes } = criarStore(s).estado();
  assert.equal(aplicadoras.length, 2);
  assert.equal(indicacoes.length, 3);
  criarStore(s).indicacoes.excluir('ind-1');
  assert.equal(criarStore(s).indicacoes.listar().length, 2);
});

test('criar, editar, excluir', () => {
  const store = criarStore(memoria());
  const a = store.aplicadoras.criar({ nome: ' Nova ' });
  assert.equal(a.nome, 'Nova');
  assert.equal(store.aplicadoras.editar(a.id, { nome: 'Outra' }).nome, 'Outra');
  store.aplicadoras.excluir(a.id);
  assert.equal(store.aplicadoras.listar().length, 2);
  assert.throws(() => store.aplicadoras.excluir('apl-1'), /tem indicações/);
  assert.throws(() => store.indicacoes.editar('ind-1', { data: '2026-02-30' }), /Data/);
});

test('CSV para Excel', () => {
  const store = criarStore(memoria());
  store.indicacoes.editar('ind-1', { cliente: '=1+1', observacoes: 'a;"b"' });
  const csv = store.exportarCSV();
  assert.ok(csv.startsWith('\uFEFF"Data";'));
  assert.ok(csv.includes(`"'=1+1"`));
  assert.ok(csv.includes('"a;""b"""'));
});

test('backup, restauração e dados corrompidos', () => {
  const s = memoria();
  const store = criarStore(s);
  const backup = store.exportarBackup();
  store.indicacoes.excluir('ind-1');
  assert.throws(() => store.restaurarBackup('{"versao":9}'));
  assert.equal(store.indicacoes.listar().length, 2);
  s.setItem(CHAVE, 'lixo');
  assert.throws(() => store.estado(), /corrompidos/);
  assert.equal(s.getItem(CHAVE), 'lixo');
  store.restaurarBackup(backup);
  assert.equal(store.indicacoes.listar().length, 3);
});
