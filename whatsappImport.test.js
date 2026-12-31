import test from 'node:test';
import assert from 'node:assert/strict';
import { lerConversa, juntarAnotacoes } from '../src/domain/whatsappImport.js';

test('Android: usa só a fala da cliente para a data', () => {
  const txt = '10/12/2026 10:00 - Loja: Promoção só até dia 15!\n10/12/2026 10:05 - Ana Teste: quero axila, mas só mês que vem';
  const r = lerConversa(txt, 'Conversa do WhatsApp com Ana Teste.txt');
  assert.deepEqual([r.nome, r.dataRetorno, r.areas, r.situacao], ['Ana Teste', '2027-01-01', 'axila', 'Pediu retorno']);
  assert.ok(r.trecho.includes(txt));
  const junto = juntarAnotacoes(`minha nota\n\n${r.trecho}`, r.trecho);
  assert.equal(junto, `minha nota\n\n${r.trecho}`);
});

test('iPhone: identifica pelo seu nome', () => {
  const txt = '[10/12/2026, 10:00:00] Loja: oi\n[10/12/2026, 10:05:00] Bia: me chama dia 20';
  assert.equal(lerConversa(txt, '_chat.txt', 'Loja').dataRetorno, '2026-12-20');
  assert.throws(() => lerConversa(txt, '_chat.txt'), /não identifiquei/);
});
