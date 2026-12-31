export const STATUS = Object.freeze({
  NOVO: 'Novo',
  EM_CONTATO: 'Em Contato',
  AGENDADO: 'Agendado',
  FECHOU: 'Fechou Pacote',
  PERDIDO: 'Perdido',
});
export const LISTA_STATUS = Object.freeze(Object.values(STATUS));

export const TRANSICOES = Object.freeze({
  [STATUS.NOVO]: [STATUS.EM_CONTATO, STATUS.PERDIDO],
  [STATUS.EM_CONTATO]: [STATUS.AGENDADO, STATUS.PERDIDO],
  [STATUS.AGENDADO]: [STATUS.FECHOU, STATUS.EM_CONTATO, STATUS.PERDIDO], // volta = remarcar
  [STATUS.FECHOU]: [],
  [STATUS.PERDIDO]: [STATUS.EM_CONTATO], // reabertura
});

export const podeTransicionar = (de, para) => TRANSICOES[de]?.includes(para) ?? false;

export function validarTransicao(de, para) {
  if (de !== para && !podeTransicionar(de, para)) {
    throw new Error(`Não é possível mudar de "${de}" para "${para}".`);
  }
}

export const BENEFICIO = Object.freeze({
  LIBERADO: 'Liberado',
  PENDENTE: 'Pendente',
  NAO_ELEGIVEL: 'Não elegível',
});

// Sempre calculado a partir do status, nunca gravado, para não ficar desatualizado.
export function statusBeneficio(status) {
  if (!LISTA_STATUS.includes(status)) throw new Error('Status inválido.');
  if (status === STATUS.FECHOU) return BENEFICIO.LIBERADO;
  return status === STATUS.PERDIDO ? BENEFICIO.NAO_ELEGIVEL : BENEFICIO.PENDENTE;
}

const DDDS = new Set(('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 ' +
  '51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99').split(' '));

// Devolve DDD + 9 dígitos, ou null se não for um celular brasileiro.
export function normalizarCelular(valor) {
  const entrada = String(valor ?? '').trim();
  if (!/^\+?[\d\s().-]+$/.test(entrada)) return null;
  let d = entrada.replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('55')) d = d.slice(2);
  else if (entrada.startsWith('+')) return null;
  return d.length === 11 && DDDS.has(d.slice(0, 2)) && d[2] === '9' ? d : null;
}

export const celularValido = (valor) => normalizarCelular(valor) !== null;

export function formatarCelular(valor) {
  const d = normalizarCelular(valor);
  if (!d) throw new Error('Informe um celular válido com DDD, ex.: (21) 99999-9999.');
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const MENSAGEM_PADRAO = 'Olá, {cliente}! Recebemos sua indicação e gostaríamos de agendar sua avaliação.';

// {cliente}, {aplicadora} etc. são trocados pelos valores de `dados`.
export function urlWhatsApp(telefone, dados = {}, modelo = MENSAGEM_PADRAO) {
  const numero = normalizarCelular(telefone);
  if (!numero) throw new Error('Celular inválido.');
  const mensagem = modelo.replace(/\{(\w+)\}/g, (_, chave) => {
    const valor = String(dados[chave] ?? '').trim();
    if (!valor) throw new Error(`Falta preencher {${chave}} na mensagem.`);
    return valor;
  });
  return `https://wa.me/55${numero}?text=${encodeURIComponent(mensagem)}`;
}

export function calcularKPIs(indicacoes) {
  const total = indicacoes.length;
  const convertidos = indicacoes.filter((i) => i.status === STATUS.FECHOU).length;
  const taxaConversao = total ? Math.round((convertidos / total) * 1000) / 10 : 0;
  return { total, convertidos, taxaConversao };
}

// Empates: maior taxa, depois maior total, depois nome. Posições são sequenciais.
export function rankingAplicadoras(aplicadoras, indicacoes) {
  return aplicadoras
    .map(({ id, nome }) => ({ id, nome, ...calcularKPIs(indicacoes.filter((i) => i.aplicadoraId === id)) }))
    .sort((a, b) => b.convertidos - a.convertidos || b.taxaConversao - a.taxaConversao ||
      b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((linha, i) => ({ posicao: i + 1, ...linha }));
}
