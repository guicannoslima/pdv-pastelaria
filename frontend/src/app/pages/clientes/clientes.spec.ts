import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { Clientes } from './clientes';

const maria = {
  id: 1, nome: 'Maria Souza', telefone: '(11) 98888-7777', endereco: 'Rua das Flores, 10',
  observacoes: 'Sem cebola', criado_em: '2026-11-05T15:30:00Z',
};
const joao = { ...maria, id: 2, nome: 'João', telefone: '', endereco: '', observacoes: '' };

describe('Clientes (pesquisa)', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Clientes],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista os clientes e pede para escolher um', async () => {
    const fixture = TestBed.createComponent(Clientes);
    http.expectOne('/api/clientes/?busca=').flush([joao, maria]);
    await fixture.whenStable();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Maria Souza');
    expect(texto).toContain('Escolha um cliente na lista');
  });

  it('mostra os dados e as compras do cliente que está no endereço (?id=)', async () => {
    const fixture = TestBed.createComponent(Clientes);
    fixture.componentRef.setInput('id', '1');
    http.expectOne('/api/clientes/?busca=').flush([joao, maria]);
    TestBed.tick(); // deixa o httpResource fazer o pedido das compras
    http.expectOne('/api/clientes/1/vendas/').flush({
      total: '24.00',
      vendas: [{
        id: 9, data_hora: '2026-11-05T15:30:00Z', status: 'finalizada', forma_pagamento: 'pix',
        forma_pagamento_display: 'Pix', valor_total: '24.00', cliente: 1, cliente_nome: 'Maria Souza',
        itens: [{ produto: 1, produto_nome: 'Pastel de carne', quantidade: '2.000', preco_unitario: '12.00', subtotal: '24.00' }],
      }],
    });
    await fixture.whenStable();
    const texto = fixture.nativeElement.textContent.replace(/\s/g, ' ');
    expect(texto).toContain('Rua das Flores, 10');
    expect(texto).toContain('Sem cebola');
    expect(texto).toContain('1 compra(s)');
    expect(texto).toContain('2x Pastel de carne');
  });

  it('avisa quantas vendas serão excluídas junto com o cliente', async () => {
    const fixture = TestBed.createComponent(Clientes);
    fixture.componentRef.setInput('id', '1');
    http.expectOne('/api/clientes/?busca=').flush([maria]);
    TestBed.tick();
    http.expectOne('/api/clientes/1/vendas/').flush({ total: '0', vendas: [{ id: 9, itens: [] }, { id: 10, itens: [] }] });
    await fixture.whenStable();

    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    (fixture.componentInstance as any).excluir(maria);
    expect(confirmar.mock.calls[0][0]).toContain('2 venda(s) no nome dele também serão excluídas');
  });

  it('pesquisa pelo texto digitado', () => {
    const fixture = TestBed.createComponent(Clientes);
    http.expectOne('/api/clientes/?busca=').flush([]);
    const tela: any = fixture.componentInstance;
    tela.busca.set(' 98888 ');
    tela.carregar();
    http.expectOne('/api/clientes/?busca=98888').flush([maria]);
    expect(tela.clientes().length).toBe(1);
  });
});
