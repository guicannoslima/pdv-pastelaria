import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ControleCaixa } from './controle-caixa';

const sessao = {
  id: 7, usuario: 'Guilherme', status: 'aberto', valor_abertura: '100.00',
  data_abertura: '2026-11-05T12:00:00Z', valor_fechamento: null, data_fechamento: null,
};

registerLocaleData(localePt);

describe('ControleCaixa', () => {
  let http: HttpTestingController;

  async function abrirTela(sessaoAberta: unknown) {
    const fixture = TestBed.createComponent(ControleCaixa);
    http.expectOne('/api/caixa/').flush({ sessao_aberta: sessaoAberta, ultimo_fechado: null });
    await fixture.whenStable();
    return fixture;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ControleCaixa],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pt-BR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mostra o caixa aberto com o botão de fechar', async () => {
    const fixture = await abrirTela(sessao);
    const tela: HTMLElement = fixture.nativeElement;
    // A moeda usa espaço especial (não separável) entre "R$" e o número
    const texto = tela.textContent!.replace(/\s/g, ' ');
    expect(texto).toContain('Caixa nº 7');
    expect(texto).toContain('R$ 100,00');
    const botao = tela.querySelector('a[href="/controle-caixa/fechar"]');
    expect(botao?.textContent).toContain('Fechar caixa');
  });

  it('avisa quando não há caixa aberto e não mostra o botão de fechar', async () => {
    const fixture = await abrirTela(null);
    const tela: HTMLElement = fixture.nativeElement;
    expect(tela.textContent).toContain('Nenhum caixa aberto');
    expect(tela.querySelector('a[href="/controle-caixa/fechar"]')).toBeNull();
  });
});
