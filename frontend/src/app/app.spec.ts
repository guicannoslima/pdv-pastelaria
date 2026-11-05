import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('deve criar o app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('deve mostrar o logo e esconder o botão Sair sem login', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const tela = fixture.nativeElement as HTMLElement;
    const logo = tela.querySelector<HTMLImageElement>('h1 img.logo');
    expect(logo?.getAttribute('src')).toBe('/logo-cabecalho.png');
    expect(logo?.alt).toBe('Pastelaria Cannos');
    expect(tela.textContent).not.toContain('Sair');
  });
});
