// "Formatos" dos dados que vêm da API do Django.
// Uma interface não vira código: serve só para o TypeScript conferir
// se estamos usando os campos certos (e o editor sugerir os nomes).

export interface Produto {
  id: number;
  nome: string;
  codigo_barras: string;
  preco_venda: string; // o Django manda decimais como texto, ex.: "12.00"
  tipo: 'simples' | 'composto';
  quantidade_estoque: string | null;
  ativo: boolean;
}

export interface CaixaSessao {
  id: number;
  usuario: string;
  status: 'aberto' | 'fechado';
  valor_abertura: string;
  data_abertura: string;
  valor_fechamento: string | null; // dinheiro contado na gaveta
  informado_pix: string | null; // extrato do Pix (vazio em caixas antigos)
  informado_debito: string | null; // relatório da maquininha
  informado_credito: string | null;
  data_fechamento: string | null;
}

export interface SituacaoCaixa {
  sessao_aberta: CaixaSessao | null;
  ultimo_fechado: CaixaSessao | null;
}

export interface ItemVenda {
  produto: number;
  produto_nome: string;
  quantidade: string;
  preco_unitario: string;
  subtotal: string;
}

export interface Venda {
  id: number;
  data_hora: string;
  status: string;
  forma_pagamento: FormaPagamento;
  forma_pagamento_display: string;
  valor_total: string;
  cliente: number | null; // null = venda sem cliente
  cliente_nome: string | null;
  caixa_sessao: number;
  cancelada_em: string | null;
  pode_cancelar: boolean; // finalizada e do caixa aberto
  itens: ItemVenda[];
}

export interface VendasDoDia {
  vendas: Venda[];
  total: string;
}

/** Tudo o que foi vendido para um cliente (/api/clientes/<id>/vendas/) */
export interface ComprasDoCliente {
  vendas: Venda[];
  total: string;
}

export type TipoMovimento = 'sangria' | 'reforco';

/** Sangria (tira dinheiro da gaveta) ou reforço (coloca dinheiro na gaveta) */
export interface MovimentoCaixa {
  id: number;
  tipo: TipoMovimento;
  tipo_display: string;
  valor: string;
  descricao: string;
  data_hora: string;
  cancelado: boolean; // desfeito: continua na lista, mas não conta na gaveta
  cancelado_em: string | null;
}

/** Resposta de /api/caixa/movimentos/ */
export interface MovimentosDoCaixa {
  movimentos: MovimentoCaixa[];
  dinheiro_esperado: string; // abertura + vendas em dinheiro + reforços - sangrias
}

/** Uma linha da conferência: esperado x informado de uma forma de pagamento */
export interface LinhaConferencia {
  forma: FormaPagamento;
  nome: string;
  esperado: string; // dinheiro: o que deve ter na gaveta; outras: o que foi vendido
  informado: string | null; // null = caixa aberto ou caixa antigo (só dinheiro)
  diferenca: string | null; // positivo = sobrou, negativo = faltou
}

/** Números de um caixa para conferência (vendas canceladas e movimentos desfeitos ficam de fora) */
export interface ResumoCaixa {
  quantidade_vendas: number;
  vendas_canceladas: number;
  total_vendas: string;
  vendas_por_forma: Record<FormaPagamento, string>;
  vendas_a_prazo: string; // fora do caixa do dia
  reforcos: string;
  sangrias: string;
  dinheiro_esperado: string; // abertura + vendas em dinheiro + reforços - sangrias
  total_esperado: string; // gaveta + Pix + débito + crédito
  conferencia: LinhaConferencia[];
  total_informado: string | null; // só em caixa fechado
  diferenca: string | null; // soma das diferenças das formas informadas (só em caixa fechado)
  conferencia_completa: boolean; // false em caixas antigos, conferidos só pelo dinheiro
}

export interface CaixaComResumo extends CaixaSessao {
  resumo: ResumoCaixa;
}

/** Resposta de /api/caixas/<id>/ */
export interface DetalheCaixa {
  sessao: CaixaComResumo;
  movimentos: MovimentoCaixa[];
  vendas: Venda[];
}

/** Valores conferidos no fechamento */
export interface ValoresFechamento {
  dinheiro: number; // contado na gaveta
  pix: number; // extrato do Pix
  debito: number; // relatório da maquininha
  credito: number;
}

export interface ResultadoFechamento {
  sessao: CaixaComResumo;
  diferenca: string; // total: positivo = sobrando, negativo = faltando
}

/** 'prazo' = venda à prazo: o cliente paga depois, não entra no caixa do dia */
export type FormaPagamento = 'dinheiro' | 'pix' | 'debito' | 'credito' | 'prazo';

// Item do carrinho: existe só no Angular, até a venda ser finalizada.
export interface ItemCarrinho {
  produto: Produto;
  quantidade: number;
}

export interface Cliente {
  id: number;
  nome: string;
  telefone: string;
  endereco: string;
  observacoes: string;
  criado_em: string;
}

// Dados que a tela envia para cadastrar/alterar (o id e a data quem cria é o Django)
export type DadosCliente = Omit<Cliente, 'id' | 'criado_em'>;
