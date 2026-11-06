import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { Fechamento } from './fechamento';

const sessao = {
  id: 7, usuario: 'guilherme', status: 'aberto', valor_abertura: '100.00',
  data_abertura: '2026-11-05T12:00:00Z', valor_fechamento: null, data_fechamento: null,
  informado_pix: null, informado_debito: null, informado_credito: null,
};

/** Resposta do Django: faltam 2 no dinheiro, sobra 1 no pix, cartões certos -> total -1 */
const fechado = {
  sessao: {
    ...sessao, status: 'fechado', valor_fechamento: '118.00', informado_pix: '51.00',
    informado_debito: '20.00', informado_credito: '10.00',
    resumo: {
      quantidade_vendas: 4, vendas_canceladas: 0, total_vendas: '100.00',
      vendas_por_forma: { dinheiro: '20.00', pix: '50.00', debito: '20.00', credito: '10.00' },
      reforcos: '0.00', sangrias: '0.00', dinheiro_esperado: '120.00', total_esperado: '200.00',
      total_informado: '199.00', diferenca: '-1.00', conferencia_completa: true,
      conferencia: [
        { forma: 'dinheiro', nome: 'Dinheiro', esperado: '120.00', informado: '118.00', diferenca: '-2.00' },
        { forma: 'pix', nome: 'Pix', esperado: '50.00', informado: '51.00', diferenca: '1.00' },
        { forma: 'debito', nome: 'Cartão de Débito', esperado: '20.00', informado: '20.00', diferenca: '0.00' },
        { forma: 'credito', nome: 'Cartão de Crédito', esperado: '10.00', informado: '10.00', diferenca: '0.00' },
      ],
    },
  },
  diferenca: '-1.00',
};

registerLocaleData(localePt);

describe('Fechamento', () => {
  let http: HttpTestingController;

  async function abrirTela(sessaoAberta: unknown) {
    const fixture = TestBed.createComponent(Fechamento);
    http.expectOne('/api/caixa/').flush({ sessao_aberta: sessaoAberta, ultimo_fechado: null });
    await fixture.whenStable();
    return fixture;
  }

  function preencher(tela: any) {
    tela.dinheiro.set(118);
    tela.pix.set(51);
    tela.debito.set(20);
    tela.credito.set(10);
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Fechamento],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pt-BR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('avisa quando não há caixa aberto', async () => {
    const fixture = await abrirTela(null);
    expect(fixture.nativeElement.textContent).toContain('Nenhum caixa aberto');
  });

  it('envia as quatro formas e mostra a conferência de cada uma', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = await abrirTela(sessao);
    const tela: any = fixture.componentInstance;

    preencher(tela);
    expect(tela.totalInformado()).toBe(199);
    tela.fechar();

    const pedido = http.expectOne('/api/caixa/fechar/');
    expect(pedido.request.body).toEqual({ valor_informado: 118, valor_pix: 51, valor_debito: 20, valor_credito: 10 });
    pedido.flush(fechado);
    await fixture.whenStable();

    const texto = fixture.nativeElement.textContent.replace(/\s/g, ' ');
    expect(texto).toContain('Caixa nº 7 fechado');
    expect(texto).toContain('Conferência do fechamento');
    expect(texto).toContain('− R$ 2,00'); // dinheiro
    expect(texto).toContain('+ R$ 1,00'); // pix
    expect(texto).toContain('R$ 200,00'); // total esperado
    expect(texto).toContain('Faltou R$ 1,00 no total');
  });

  it('não deixa fechar sem preencher todas as formas (zero vale)', async () => {
    const fixture = await abrirTela(sessao);
    const tela: any = fixture.componentInstance;

    tela.dinheiro.set(100);
    tela.pix.set(0);
    expect(tela.podeFechar()).toBe(false);
    tela.fechar();
    http.expectNone('/api/caixa/fechar/');

    tela.debito.set(0);
    tela.credito.set(0);
    expect(tela.podeFechar()).toBe(true);
  });

  it('não envia nada se o operador cancelar a confirmação', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const fixture = await abrirTela(sessao);
    preencher(fixture.componentInstance);
    (fixture.componentInstance as any).fechar();
    http.expectNone('/api/caixa/fechar/');
  });
});
