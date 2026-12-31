// Lê uma conversa exportada (.txt) no próprio navegador e guarda o texto completo nas anotações.
const MARCA = '--- Conversa importada ---';

// Mantém o que foi escrito à mão acima da marca e troca só a conversa.
export function juntarAnotacoes(antigas, conversa) {
  return [antigas.split(MARCA)[0].trim(), conversa].filter(Boolean).join('\n\n');
}

const LINHA = /^\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4}),? (\d{1,2}:\d{2})(?::\d{2})?(?:\s?[AP]\.?M\.?)?(?:\]| -) ([^:]+): (.*)$/i;
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const AREAS = ['axila', 'virilha', 'perna', 'buco', 'rosto', 'barba', 'braco', 'costas', 'barriga', 'gluteo', 'peito'];

const simples = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const iso = (ano, mes, dia) => new Date(Date.UTC(ano, mes, dia)).toISOString().slice(0, 10);

// Sugere a data de retorno a partir da frase e do dia em que foi escrita.
export function sugerirData(frase, a, m, d) {
  const t = simples(frase);
  let r;
  if ((r = t.match(/\b(\d{1,2})\/(\d{1,2})\b/)) && r[2] >= 1 && r[2] <= 12 && r[1] >= 1 && r[1] <= 31) {
    const data = iso(a, r[2] - 1, +r[1]);
    return data < iso(a, m, d) ? iso(a + 1, r[2] - 1, +r[1]) : data;
  }
  if ((r = t.match(/\bdia (\d{1,2})\b/)) && r[1] >= 1 && r[1] <= 31) {
    return iso(a, /mes que vem|proximo mes/.test(t) || +r[1] <= d ? m + 1 : m, +r[1]);
  }
  if (/mes que vem|proximo mes/.test(t)) return iso(a, m + 1, 1);
  if (/semana que vem|proxima semana/.test(t)) return iso(a, m, d + 7);
  if (/\bamanha\b/.test(t) && !/de manha/.test(t)) return iso(a, m, d + 1);
  const mes = MESES.findIndex((nome) => new RegExp(`\\b(em|so em|la para) ${nome}\\b`).test(t));
  return mes < 0 ? '' : iso(mes <= m ? a + 1 : a, mes, 1);
}

export function lerConversa(texto, arquivo = '', meuNome = '') {
  const mensagens = [];
  for (const linha of texto.replace(/[\u200e\u200f\u202f]/g, ' ').split(/\r?\n/)) {
    const r = linha.trim().match(LINHA);
    if (r) mensagens.push({ d: +r[1], m: r[2] - 1, a: r[3].length === 2 ? 2000 + +r[3] : +r[3], autor: r[5].trim(), texto: r[6] });
    else if (mensagens.length) mensagens.at(-1).texto += ` ${linha.trim()}`;
  }
  const autores = [...new Set(mensagens.map((x) => x.autor))];
  const outros = meuNome.trim() ? autores.filter((n) => simples(n) !== simples(meuNome.trim())) : [];
  const nome = autores.find((n) => simples(arquivo).includes(simples(n))) ?? (outros.length === 1 && autores.length === 2 ? outros[0] : null);
  if (!nome) throw new Error(`${arquivo}: não identifiquei a cliente. Preencha "Seu nome no WhatsApp" exatamente como aparece na conversa.`);

  // Só as mensagens da cliente contam, para não confundir com textos de campanha.
  const dela = mensagens.filter((x) => x.autor === nome);
  const tudo = simples(dela.map((x) => x.texto).join(' '));
  let dataRetorno = '';
  for (const x of [...dela].reverse()) {
    dataRetorno = sugerirData(x.texto, x.a, x.m, x.d);
    if (dataRetorno) break;
  }
  const ultima = simples(dela.at(-1)?.texto ?? '');
  const situacao = /sem interesse|nao tenho interesse|nao quero|desisti/.test(ultima) ? 'Sem interesse'
    : dataRetorno ? 'Pediu retorno' : 'Revisar';
  return {
    nome: nome.startsWith('+') ? 'Contato sem nome' : nome,
    telefone: nome.startsWith('+') ? nome : '',
    dataRetorno, situacao,
    trecho: `${MARCA}\n${texto.trim()}`,
    areas: AREAS.filter((x) => tudo.includes(x)).join(', '),
  };
}
