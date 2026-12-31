import { STATUS, LISTA_STATUS, validarTransicao, formatarCelular, statusBeneficio } from '../domain/referralRules.js';

export const CHAVE = 'indicacoes:v1';
// Converte os status da primeira versão (dados e backups antigos).
const STATUS_ANTIGOS = { pendente: STATUS.NOVO, agendada: STATUS.AGENDADO, convertida: STATUS.FECHOU, perdida: STATUS.PERDIDO };

const DEMO = {
  versao: 1,
  retornos: [],
  aplicadoras: [
    { id: 'apl-1', nome: 'Aplicadora Demo A' },
    { id: 'apl-2', nome: 'Aplicadora Demo B' },
  ],
  indicacoes: [
    { id: 'ind-1', aplicadoraId: 'apl-1', indicadora: 'Indicadora Exemplo 1', telefoneIndicadora: '(21) 90000-0011', consentimento: true, cliente: 'Cliente Exemplo 1', telefone: '(21) 90000-0001', data: '2026-12-01', status: 'Novo', observacoes: '' },
    { id: 'ind-2', aplicadoraId: 'apl-1', indicadora: 'Indicadora Exemplo 2', telefoneIndicadora: '(21) 90000-0012', consentimento: true, cliente: 'Cliente Exemplo 2', telefone: '(21) 90000-0002', data: '2026-12-10', status: 'Agendado', observacoes: 'Prefere sábado' },
    { id: 'ind-3', aplicadoraId: 'apl-2', indicadora: 'Indicadora Exemplo 3', telefoneIndicadora: '(21) 90000-0013', consentimento: true, cliente: 'Cliente Exemplo 3', telefone: '(21) 90000-0003', data: '2026-12-18', status: 'Fechou Pacote', observacoes: '' },
  ],
};

const texto = (v) => (typeof v === 'string' ? v.trim() : '');

function dataValida(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

// Cada validador devolve só os campos conhecidos, já limpos.
const VALIDADORES = {
  retornos(item) {
    const nome = texto(item.nome);
    if (!nome) throw new Error('Informe o nome da cliente.');
    const dataRetorno = item.dataRetorno || '';
    if (dataRetorno && !dataValida(dataRetorno)) throw new Error('Data inválida.');
    const telefone = texto(item.telefone);
    return { id: item.id, nome, telefone, dataRetorno, areas: texto(item.areas), trecho: texto(item.trecho), situacao: texto(item.situacao), feito: item.feito === true };
  },
  aplicadoras(item) {
    const nome = texto(item.nome);
    if (!nome) throw new Error('Informe o nome da aplicadora.');
    return { id: item.id, nome };
  },
  indicacoes(item, estado) {
    const limpo = {
      id: item.id,
      aplicadoraId: item.aplicadoraId,
      indicadora: texto(item.indicadora),
      telefoneIndicadora: texto(item.telefoneIndicadora),
      consentimento: item.consentimento === true,
      cliente: texto(item.cliente),
      telefone: texto(item.telefone),
      data: item.data,
      status: STATUS_ANTIGOS[item.status] ?? item.status ?? STATUS.NOVO,
      observacoes: texto(item.observacoes),
    };
    if (!limpo.cliente) throw new Error('Informe o nome da cliente.');
    if (!estado.aplicadoras.some((a) => a.id === limpo.aplicadoraId)) throw new Error('Aplicadora não encontrada.');
    if (!dataValida(limpo.data)) throw new Error('Data inválida (use AAAA-MM-DD).');
    if (!LISTA_STATUS.includes(limpo.status)) throw new Error('Status inválido.');
    return limpo;
  },
};

function validarEstado(bruto) {
  if (bruto?.versao !== 1 || !Array.isArray(bruto.aplicadoras) || !Array.isArray(bruto.indicacoes)) {
    throw new Error('Formato de dados não reconhecido.');
  }
  const estado = { versao: 1, aplicadoras: [], indicacoes: [], retornos: [] };
  bruto = { retornos: [], ...bruto }; // backups antigos não têm retornos
  for (const colecao of ['aplicadoras', 'indicacoes', 'retornos']) {
    const ids = new Set();
    for (const item of bruto[colecao]) {
      if (typeof item?.id !== 'string' || !item.id || ids.has(item.id)) throw new Error('ID ausente ou repetido.');
      ids.add(item.id);
      estado[colecao].push(VALIDADORES[colecao](item, estado));
    }
  }
  return estado;
}

function celula(valor) {
  let s = String(valor ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // impede que o Excel execute como fórmula
  return `"${s.replaceAll('"', '""')}"`;
}

export function criarStore(storage = globalThis.localStorage, gerarId = () => crypto.randomUUID()) {
  const gravar = (estado) => {
    try {
      storage.setItem(CHAVE, JSON.stringify(estado));
    } catch (causa) {
      throw new Error('Não foi possível salvar: o armazenamento do navegador pode estar cheio. Exporte um backup e exclua retornos antigos.', { cause: causa });
    }
  };

  // Sempre lê do storage, para não sobrescrever o que outra aba salvou.
  function ler() {
    const salvo = storage.getItem(CHAVE);
    if (salvo === null) {
      gravar(DEMO);
      return structuredClone(DEMO);
    }
    try {
      return validarEstado(JSON.parse(salvo));
    } catch (causa) {
      // Não apaga nada: os dados continuam no storage para recuperação.
      throw new Error('Os dados salvos estão corrompidos. Restaure um backup.', { cause: causa });
    }
  }

  function crud(colecao) {
    const achar = (estado, id) => {
      const i = estado[colecao].findIndex((x) => x.id === id);
      if (i < 0) throw new Error('Registro não encontrado.');
      return i;
    };
    return {
      listar: () => ler()[colecao],
      criar(dados) {
        const estado = ler();
        const item = VALIDADORES[colecao]({ ...dados, id: gerarId() }, estado);
        if (colecao === 'indicacoes') {
          if (item.status !== STATUS.NOVO) throw new Error('Toda indicação começa como "Novo".');
          item.telefone = formatarCelular(item.telefone);
          if (!item.indicadora) throw new Error('Informe o nome da indicadora.');
          item.telefoneIndicadora = formatarCelular(item.telefoneIndicadora);
          if (item.telefone === item.telefoneIndicadora) throw new Error('Indicadora e indicada têm o mesmo telefone.');
          if (!item.consentimento) throw new Error('Marque o consentimento (LGPD).');
        }
        estado[colecao].push(item);
        gravar(estado);
        return item;
      },
      editar(id, mudancas) {
        const estado = ler();
        const i = achar(estado, id);
        const anterior = estado[colecao][i];
        const item = VALIDADORES[colecao]({ ...anterior, ...mudancas, id }, estado);
        if (colecao === 'indicacoes') {
          validarTransicao(anterior.status, item.status);
          for (const campo of ['telefone', 'telefoneIndicadora']) {
            if (item[campo] !== anterior[campo]) item[campo] = formatarCelular(item[campo]);
          }
          for (const campo of ['indicadora', 'telefoneIndicadora']) {
            if (!anterior[campo]) continue;
            if (!item[campo]) throw new Error('A indicadora não pode ficar em branco.');
            if (anterior.status === STATUS.FECHOU && item[campo] !== anterior[campo]) {
              throw new Error('Pacote fechado: a indicadora não pode mais ser alterada.');
            }
          }
        }
        estado[colecao][i] = item;
        gravar(estado);
        return item;
      },
      excluir(id) {
        const estado = ler();
        const i = achar(estado, id);
        if (colecao === 'aplicadoras' && estado.indicacoes.some((x) => x.aplicadoraId === id)) {
          throw new Error('Esta aplicadora tem indicações. Transfira ou exclua as indicações primeiro.');
        }
        estado[colecao].splice(i, 1);
        gravar(estado);
      },
    };
  }

  return {
    estado: ler,
    aplicadoras: crud('aplicadoras'),
    indicacoes: crud('indicacoes'),
    retornos: crud('retornos'),

    exportarRetornosCSV() {
      const linhas = [['Retornar em', 'Cliente', 'Telefone', 'Áreas', 'Situação', 'Anotações', 'Concluído'],
        ...ler().retornos.map((x) => [x.dataRetorno.split('-').reverse().join('/'), x.nome, x.telefone, x.areas, x.situacao, x.trecho.slice(0, 32000), x.feito ? 'Sim' : 'Não'])];
      return '\uFEFF' + linhas.map((l) => l.map(celula).join(';')).join('\r\n') + '\r\n';
    },

    // BOM + ponto e vírgula + CRLF: abre direto no Excel em português.
    exportarCSV() {
      const { aplicadoras, indicacoes } = ler();
      const nomes = new Map(aplicadoras.map((a) => [a.id, a.nome]));
      const linhas = [
        ['Data', 'Cliente', 'Telefone', 'Aplicadora', 'Status', 'Observações', 'Indicadora', 'Telefone da indicadora', 'Benefício', 'Consentimento'],
        ...indicacoes.map((x) => [x.data.split('-').reverse().join('/'), x.cliente, x.telefone, nomes.get(x.aplicadoraId), x.status, x.observacoes, x.indicadora, x.telefoneIndicadora, statusBeneficio(x.status), x.consentimento ? 'Sim' : 'Não']),
      ];
      return '\uFEFF' + linhas.map((l) => l.map(celula).join(';')).join('\r\n') + '\r\n';
    },

    exportarBackup: () => JSON.stringify(ler(), null, 2),

    // Valida tudo antes de gravar: arquivo ruim não altera os dados atuais.
    restaurarBackup(json) {
      const estado = validarEstado(JSON.parse(json.replace(/^\uFEFF/, '')));
      gravar(estado);
      return estado;
    },
  };
}

export function baixarArquivo(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
