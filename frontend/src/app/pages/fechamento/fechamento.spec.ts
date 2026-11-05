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

  it('fecha o caixa e mostra quanto está faltando, com o valor esperado', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = await abrirTela(sessao);
    const tela: any = fixture.componentInstance;

    tela.valorContado.set(140);
    tela.fechar();

    const pedido = http.expectOne('/api/caixa/fechar/');
    expect(pedido.request.body).toEqual({ valor_informado: 140 });
    pedido.flush({ sessao: { ...sessao, status: 'fechado', valor_fechamento: '140.00' }, diferenca: '-8.00' });
    await fixture.whenStable();

    const texto = fixture.nativeElement.textContent.replace(/\s/g, ' ');
    expect(texto).toContain('Está faltando R$ 8,00');
    expect(texto).toContain('R$ 148,00'); // esperado = 140 contado + 8 faltando
  });

  it('não envia nada se o operador cancelar a confirmação', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const fixture = await abrirTela(sessao);
    const tela: any = fixture.componentInstance;
    tela.valorContado.set(100);
    tela.fechar();
    http.expectNone('/api/caixa/fechar/');
  });
});
