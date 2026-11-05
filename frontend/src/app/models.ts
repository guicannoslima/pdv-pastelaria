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
  valor_fechamento: string | null;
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

/** Números de um caixa para conferência (vendas canceladas e movimentos desfeitos ficam de fora) */
export interface ResumoCaixa {
  quantidade_vendas: number;
  vendas_canceladas: number;
  total_vendas: string;
  vendas_por_forma: Record<FormaPagamento, string>;
  reforcos: string;
  sangrias: string;
  dinheiro_esperado: string; // abertura + vendas em dinheiro + reforços - sangrias
  diferenca: string | null; // contado - esperado (só em caixa fechado)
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

export interface ResultadoFechamento {
  sessao: CaixaSessao;
  diferenca: string; // positivo = sobrando, negativo = faltando
}

export type FormaPagamento = 'dinheiro' | 'pix' | 'debito' | 'credito';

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
