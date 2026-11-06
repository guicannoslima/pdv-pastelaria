import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { Produto } from '../../models';
import { Caixa } from './caixa';

const pastel: Produto = {
  id: 1, nome: 'Pastel de carne', codigo_barras: '001', preco_venda: '12.00',
  tipo: 'composto', quantidade_estoque: null, ativo: true,
};
const refri: Produto = {
  id: 2, nome: 'Refrigerante', codigo_barras: '789', preco_venda: '6.00',
  tipo: 'simples', quantidade_estoque: '10', ativo: true,
};
const sessao = {
  id: 7, usuario: 'guilherme', status: 'aberto', valor_abertura: '100.00',
  data_abertura: '', valor_fechamento: null, data_fechamento: null,
};

const maria = {
  id: 5, nome: 'Maria Souza', telefone: '(11) 98888-7777', endereco: '', observacoes: '',
  criado_em: '2026-11-05T15:30:00Z',
};

describe('Caixa', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Caixa>;
  let tela: any; // "any" para acessar os campos protegidos no teste

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Caixa],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Caixa);
    tela = fixture.componentInstance;
    // A tela pede a situação do caixa ao abrir; respondemos com um caixa aberto
    http.expectOne('/api/caixa/').flush({ sessao_aberta: sessao, ultimo_fechado: null });
  });

  afterEach(() => http.verify());

  it('soma a quantidade quando o mesmo produto é adicionado de novo e calcula o total', () => {
    tela.quantidade.set(2);
    tela.adicionar(pastel);
    tela.adicionar(pastel); // quantidade volta a ser 1 depois de adicionar
    tela.adicionar(refri);

    expect(tela.carrinho().length).toBe(2);
    expect(tela.carrinho()[0].quantidade).toBe(3);
    expect(tela.total()).toBe(42); // 3 x 12 + 1 x 6
  });

  it('venda à prazo só finaliza com cliente escolhido', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    tela.adicionar(pastel);
    tela.formaPagamento.set('prazo');

    expect(tela.faltaClienteAPrazo()).toBe(true);
    tela.finalizarVenda();
    http.expectNone('/api/vendas/');

    tela.escolherCliente(maria);
    expect(tela.faltaClienteAPrazo()).toBe(false);
    tela.finalizarVenda();
    const pedido = http.expectOne('/api/vendas/');
    expect(pedido.request.body.forma_pagamento).toBe('prazo');
    expect(pedido.request.body.cliente_id).toBe(5);
  });

  it('adiciona direto quando a busca encontra um único produto', () => {
    tela.busca.set('789');
    tela.buscar();
    http.expectOne((req) => req.url === '/api/produtos/' && req.params.get('busca') === '789').flush([refri]);

    expect(tela.carrinho()[0].produto.nome).toBe('Refrigerante');
    expect(tela.busca()).toBe('');
  });

  it('envia só id e quantidade ao finalizar e limpa o carrinho', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    tela.adicionar(pastel);
    tela.formaPagamento.set('pix');
    tela.finalizarVenda();

    const pedido = http.expectOne('/api/vendas/');
    expect(pedido.request.body).toEqual({
      forma_pagamento: 'pix', cliente_id: null, itens: [{ produto_id: 1, quantidade: 1 }],
    });
    pedido.flush({ id: 10, valor_total: '12.00', forma_pagamento: 'pix', forma_pagamento_display: 'Pix' });

    expect(tela.carrinho().length).toBe(0);
    expect(tela.sucesso()).toContain('Venda nº 10');
  });

  it('busca um cliente, vincula à venda e começa a próxima sem cliente', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    tela.buscaCliente.set('maria');
    tela.buscarCliente();
    http.expectOne('/api/clientes/?busca=maria').flush([maria]);
    expect(tela.clienteVenda().nome).toBe('Maria Souza'); // só um encontrado: já escolhe

    tela.adicionar(pastel);
    tela.finalizarVenda();
    const pedido = http.expectOne('/api/vendas/');
    expect(pedido.request.body.cliente_id).toBe(5);
    pedido.flush({ id: 11, valor_total: '12.00', forma_pagamento: 'dinheiro', forma_pagamento_display: 'Dinheiro',
                   cliente: 5, cliente_nome: 'Maria Souza' });

    expect(tela.sucesso()).toContain('para Maria Souza');
    expect(tela.clienteVenda()).toBeNull();
  });

  it('já escolhe o cliente quando vem de /caixa?cliente=5', () => {
    fixture.componentRef.setInput('cliente', '5');
    fixture.detectChanges(); // roda o ngOnInit
    http.expectOne('/api/clientes/5/').flush(maria);
    expect(tela.clienteVenda().nome).toBe('Maria Souza');

    // Remover o cliente também limpa o endereço
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.removerCliente();
    expect(tela.clienteVenda()).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/caixa'], { replaceUrl: true });
  });

  it('mostra a mensagem do Django quando falta estoque', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    tela.adicionar(pastel);
    tela.finalizarVenda();

    http.expectOne('/api/vendas/').flush({ erro: 'Estoque insuficiente para o insumo Massa' },
      { status: 400, statusText: 'Bad Request' });

    expect(tela.erro()).toBe('Estoque insuficiente para o insumo Massa');
    expect(tela.carrinho().length).toBe(1); // o carrinho continua lá para corrigir
  });
});
