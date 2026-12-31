import { criarStore, baixarArquivo } from './state/store.js';
import { STATUS, LISTA_STATUS, TRANSICOES } from './domain/referralRules.js';
import { renderizar, opcoes } from './ui/render.js';

const store = criarStore();
const $ = (id) => document.getElementById(id);
const form = $('form');
const campos = form.elements;
let editando = null;

const hoje = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso local

function atualizar() {
  const estado = store.estado();
  const pares = estado.aplicadoras.map((a) => [a.id, a.nome]);
  const atual = pares.some(([id]) => id === $('filtroAplicadora').value) ? $('filtroAplicadora').value : '';
  opcoes($('filtroAplicadora'), [['', 'Todas as aplicadoras'], ...pares], atual);
  renderizar(estado, { busca: $('busca').value, status: $('filtroStatus').value, aplicadora: atual });
}

function tentar(acao) {
  $('erro').textContent = '';
  try { acao(); atualizar(); } catch (e) { $('erro').textContent = e.message; }
}

function abrir(item) {
  editando = item?.id ?? null;
  form.reset();
  $('erroForm').textContent = '';
  $('titulo').textContent = item ? 'Editar indicação' : 'Nova indicação';
  const status = item?.status ?? STATUS.NOVO;
  opcoes(campos.aplicadoraId, store.aplicadoras.listar().map((a) => [a.id, a.nome]), item?.aplicadoraId ?? '');
  opcoes(campos.status, (item ? [status, ...TRANSICOES[status]] : [status]).map((s) => [s, s]), status);
  for (const nome of ['indicadora', 'telefoneIndicadora', 'cliente', 'telefone', 'data', 'observacoes']) {
    campos[nome].value = item?.[nome] ?? (nome === 'data' ? hoje() : '');
  }
  campos.consentimento.checked = item?.consentimento ?? false;
  // Registros antigos podem não ter indicadora nem consentimento.
  for (const nome of ['indicadora', 'telefoneIndicadora', 'consentimento']) campos[nome].required = !item;
  $('modal').showModal();
}

function perguntar(texto, nome, aoConfirmar) {
  const dialogo = $('pergunta');
  $('texto').textContent = texto;
  $('campo').hidden = nome === null;
  $('resposta').value = nome ?? '';
  dialogo.returnValue = '';
  dialogo.onclose = () => dialogo.returnValue === 'ok' && tentar(() => aoConfirmar($('resposta').value));
  dialogo.showModal();
}

form.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const dados = Object.fromEntries(new FormData(form));
  dados.consentimento = campos.consentimento.checked;
  try {
    if (editando) store.indicacoes.editar(editando, dados);
    else store.indicacoes.criar(dados);
    $('modal').close();
    tentar(() => {});
  } catch (e) { $('erroForm').textContent = e.message; }
});

// Máscara (DD) 9XXXX-XXXX
for (const campo of document.querySelectorAll('[data-fone]')) {
  campo.addEventListener('input', () => {
    let d = campo.value.replace(/\D/g, '');
    if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
    d = d.slice(0, 11);
    campo.value = d.length > 7 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
  });
}

document.addEventListener('click', ({ target }) => {
  const { acao, id } = target.dataset;
  if (!acao) return;
  tentar(() => {
    if (acao === 'editar') abrir(store.indicacoes.listar().find((i) => i.id === id));
    if (acao === 'excluir') perguntar('Excluir esta indicação? Não dá para desfazer.', null, () => store.indicacoes.excluir(id));
    if (acao === 'excluirAplicadora') perguntar('Excluir esta aplicadora?', null, () => store.aplicadoras.excluir(id));
    if (acao === 'renomear') perguntar('Renomear aplicadora', store.aplicadoras.listar().find((a) => a.id === id).nome, (nome) => store.aplicadoras.editar(id, { nome }));
  });
});

$('nova').onclick = () => tentar(() => abrir());
$('novaAplicadora').onclick = () => perguntar('Nova aplicadora', '', (nome) => store.aplicadoras.criar({ nome }));
document.querySelector('[data-fechar]').onclick = () => $('modal').close();
$('busca').oninput = $('filtroStatus').onchange = $('filtroAplicadora').onchange = () => tentar(() => {});
$('csv').onclick = () => tentar(() => baixarArquivo(`indicacoes-${hoje()}.csv`, store.exportarCSV(), 'text/csv;charset=utf-8'));
$('json').onclick = () => tentar(() => baixarArquivo(`backup-${hoje()}.json`, store.exportarBackup(), 'application/json'));
$('restaurar').onchange = async ({ target }) => {
  const arquivo = target.files[0];
  if (!arquivo) return;
  const conteudo = await arquivo.text();
  target.value = '';
  perguntar('Substituir todos os dados atuais pelo backup?', null, () => store.restaurarBackup(conteudo));
};

$('filtroStatus').append(...LISTA_STATUS.map((s) => new Option(s, s)));
tentar(() => {});
