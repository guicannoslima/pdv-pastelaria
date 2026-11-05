import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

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

  it('mostra os dados do cliente que está no endereço (?id=)', async () => {
    const fixture = TestBed.createComponent(Clientes);
    fixture.componentRef.setInput('id', '1');
    http.expectOne('/api/clientes/?busca=').flush([joao, maria]);
    await fixture.whenStable();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Rua das Flores, 10');
    expect(texto).toContain('Sem cebola');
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
