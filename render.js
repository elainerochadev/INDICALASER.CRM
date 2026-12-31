import { calcularKPIs, rankingAplicadoras, statusBeneficio, urlWhatsApp, celularValido } from '../domain/referralRules.js';

export function el(tag, props = {}, ...filhos) {
  const no = Object.assign(document.createElement(tag), props);
  no.append(...filhos);
  return no;
}

export const opcoes = (select, pares, atual = '') => {
  select.replaceChildren(...pares.map(([valor, rotulo]) => new Option(rotulo, valor)));
  select.value = atual;
};

const botao = (rotulo, acao, id) => {
  const b = el('button', { type: 'button' }, rotulo);
  Object.assign(b.dataset, { acao, id });
  return b;
};

function linkWhats(i) {
  if (!celularValido(i.telefone)) return '';
  const modelo = i.indicadora ? 'Olá, {cliente}! {indicadora} indicou você para nós. Podemos agendar sua avaliação?' : undefined;
  return el('a', { className: 'botao', target: '_blank', rel: 'noopener', href: urlWhatsApp(i.telefone, i, modelo) }, 'WhatsApp');
}

export function renderizar({ aplicadoras, indicacoes }, filtro) {
  const $ = (id) => document.getElementById(id);
  const k = calcularKPIs(indicacoes);
  $('kpis').replaceChildren(...[['Indicações', k.total], ['Pacotes fechados', k.convertidos], ['Conversão', `${k.taxaConversao.toLocaleString('pt-BR')}%`]]
    .map(([rotulo, valor]) => el('div', { className: 'card' }, rotulo, el('b', {}, String(valor)))));

  const nomes = new Map(aplicadoras.map((a) => [a.id, a.nome]));
  const termo = filtro.busca.trim().toLocaleLowerCase('pt-BR');
  const digitos = /^[\d\s()+-]+$/.test(termo) ? termo.replace(/\D/g, '') : '';
  const visiveis = indicacoes.filter((i) =>
    (!filtro.status || i.status === filtro.status) &&
    (!filtro.aplicadora || i.aplicadoraId === filtro.aplicadora) &&
    (!termo || `${i.cliente} ${i.indicadora}`.toLocaleLowerCase('pt-BR').includes(termo) ||
      (digitos && `${i.telefone} ${i.telefoneIndicadora}`.replace(/\D/g, '').includes(digitos))));

  $('lista').replaceChildren(...visiveis.map((i) => el('div', { className: 'card' },
    el('strong', {}, `${i.cliente} · ${i.status}`),
    el('div', {}, `${i.telefone} · ${nomes.get(i.aplicadoraId)} · ${i.data.split('-').reverse().join('/')}`),
    el('div', {}, `Indicadora: ${i.indicadora || 'não informada'} ${i.telefoneIndicadora} · Benefício: ${statusBeneficio(i.status)}`),
    el('div', { className: 'barra' }, linkWhats(i), botao('Editar', 'editar', i.id), botao('Excluir', 'excluir', i.id)))));
  if (!visiveis.length) $('lista').textContent = 'Nenhuma indicação encontrada.';

  $('ranking').replaceChildren(...rankingAplicadoras(aplicadoras, indicacoes).map((r) => el('div', { className: 'barra' },
    el('span', {}, `${r.posicao}º ${r.nome}: ${r.convertidos}/${r.total} (${r.taxaConversao.toLocaleString('pt-BR')}%)`),
    botao('Renomear', 'renomear', r.id), botao('Excluir', 'excluirAplicadora', r.id))));
}

export function renderizarRetornos(retornos, hoje) {
  const lista = document.getElementById('retornos');
  const abertos = retornos.filter((r) => !r.feito)
    .sort((a, b) => (a.dataRetorno || '9999').localeCompare(b.dataRetorno || '9999'));
  lista.replaceChildren(...abertos.map((r) => {
    const quando = !r.dataRetorno ? 'Sem data' : r.dataRetorno < hoje ? 'ATRASADO' : r.dataRetorno === hoje ? 'HOJE' : 'Agendado';
    const whats = celularValido(r.telefone)
      ? el('a', { className: 'botao', target: '_blank', rel: 'noopener', href: urlWhatsApp(r.telefone, r, 'Olá, {nome}! Combinamos de conversar, posso te ajudar?') }, 'WhatsApp') : '';
    return el('div', { className: 'card' },
      el('strong', {}, `${quando} ${r.dataRetorno.split('-').reverse().join('/')} · ${r.nome}`),
      el('div', {}, [r.telefone || 'sem telefone', r.areas, r.situacao].filter(Boolean).join(' · ')),
      r.trecho ? el('details', {}, el('summary', {}, 'Ver anotações e histórico'), el('div', { className: 'historico' }, r.trecho)) : '',
      el('div', { className: 'barra' }, whats, botao('Editar', 'editarRetorno', r.id), botao('Concluir', 'concluirRetorno', r.id), botao('Excluir', 'excluirRetorno', r.id)));
  }));
  if (!abertos.length) lista.textContent = 'Nenhum retorno pendente.';
}
