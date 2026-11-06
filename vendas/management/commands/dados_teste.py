"""
Preenche o banco com dados FICTÍCIOS para testar o sistema.

    python manage.py dados_teste          (pede confirmação)
    python manage.py dados_teste --sim    (sem perguntar)

ATENÇÃO: apaga clientes, produtos, insumos, receitas, caixas e vendas antes de criar
os dados novos. Os usuários (login e senha) NÃO são apagados nem alterados.
Se o banco não tiver nenhum usuário, cria o login de teste "teste" / "teste123".
"""
import random
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from clientes.models import Cliente
from estoque.models import Insumo
from produtos.models import Produto, ReceitaItem
from vendas.models import CaixaSessao, ItemVenda, MovimentoCaixa, Venda

# ---------------------------------------------------------------------------
# Dados fictícios
# ---------------------------------------------------------------------------

# nome: (unidade, estoque final, estoque mínimo)
INSUMOS = {
    'Massa de pastel': ('un', 400, 100),
    'Carne moída': ('kg', 12, 3),
    'Queijo mussarela': ('kg', 10, 3),
    'Frango desfiado': ('kg', 8, 2),
    'Catupiry': ('kg', 4, 1),
    'Presunto': ('kg', 5, 1),
    'Calabresa': ('kg', 6, 2),
    'Palmito': ('kg', 3, 1),
    'Milho verde': ('kg', 4, 1),
    'Tomate': ('kg', 5, 1),
    'Cebola': ('kg', 6, 1),
    'Orégano': ('g', 400, 100),
    'Bacon': ('kg', 0.4, 1),        # abaixo do mínimo, de propósito
    'Banana': ('kg', 6, 2),
    'Açúcar com canela': ('kg', 2, 0.5),
    'Chocolate ao leite': ('kg', 3, 1),
    'Goiabada': ('kg', 2, 0.5),
    'Laranja': ('kg', 20, 5),
    'Cana-de-açúcar': ('kg', 30, 10),
    'Óleo de soja': ('l', 18, 5),
}

# nome: (código, preço, [(insumo, quantidade por unidade vendida)])
PASTEIS = {
    'Pastel de carne': ('P001', '10.00', [('Massa de pastel', 1), ('Carne moída', 0.08), ('Óleo de soja', 0.05)]),
    'Pastel de queijo': ('P002', '10.00', [('Massa de pastel', 1), ('Queijo mussarela', 0.08), ('Óleo de soja', 0.05)]),
    'Pastel de carne com queijo': ('P003', '12.00', [('Massa de pastel', 1), ('Carne moída', 0.06),
                                                     ('Queijo mussarela', 0.05), ('Óleo de soja', 0.05)]),
    'Pastel de frango': ('P004', '10.00', [('Massa de pastel', 1), ('Frango desfiado', 0.08), ('Óleo de soja', 0.05)]),
    'Pastel de frango com catupiry': ('P005', '13.00', [('Massa de pastel', 1), ('Frango desfiado', 0.07),
                                                        ('Catupiry', 0.04), ('Óleo de soja', 0.05)]),
    'Pastel de pizza': ('P006', '12.00', [('Massa de pastel', 1), ('Queijo mussarela', 0.05), ('Presunto', 0.04),
                                          ('Tomate', 0.03), ('Orégano', 2), ('Óleo de soja', 0.05)]),
    'Pastel de calabresa com cebola': ('P007', '12.00', [('Massa de pastel', 1), ('Calabresa', 0.07),
                                                         ('Cebola', 0.03), ('Óleo de soja', 0.05)]),
    'Pastel de palmito': ('P008', '14.00', [('Massa de pastel', 1), ('Palmito', 0.08), ('Óleo de soja', 0.05)]),
    'Pastel de milho com queijo': ('P009', '11.00', [('Massa de pastel', 1), ('Milho verde', 0.05),
                                                     ('Queijo mussarela', 0.05), ('Óleo de soja', 0.05)]),
    'Pastel de bacon com queijo': ('P010', '14.00', [('Massa de pastel', 1), ('Bacon', 0.06),
                                                     ('Queijo mussarela', 0.05), ('Óleo de soja', 0.05)]),
    'Pastel de banana com canela': ('P011', '11.00', [('Massa de pastel', 1), ('Banana', 0.1),
                                                      ('Açúcar com canela', 0.02), ('Óleo de soja', 0.05)]),
    'Pastel de chocolate': ('P012', '13.00', [('Massa de pastel', 1), ('Chocolate ao leite', 0.07), ('Óleo de soja', 0.05)]),
    'Pastel Romeu e Julieta': ('P013', '13.00', [('Massa de pastel', 1), ('Goiabada', 0.05),
                                                 ('Queijo mussarela', 0.05), ('Óleo de soja', 0.05)]),
    'Suco de laranja natural 500ml': ('B101', '9.00', [('Laranja', 0.6)]),
    'Caldo de cana 500ml': ('B102', '8.00', [('Cana-de-açúcar', 1)]),
}

# Produtos "simples": controlam o próprio estoque. Códigos de barras fictícios.
# nome: (código, preço, estoque final)
BEBIDAS = {
    'Coca-Cola lata 350ml': ('7890000000011', '6.00', 48),
    'Coca-Cola Zero lata 350ml': ('7890000000028', '6.00', 24),
    'Coca-Cola 2L': ('7890000000035', '14.00', 10),
    'Guaraná lata 350ml': ('7890000000042', '5.50', 36),
    'Fanta Laranja lata 350ml': ('7890000000059', '5.50', 18),
    'Sprite lata 350ml': ('7890000000066', '5.50', 3),        # quase acabando, de propósito
    'Água mineral 500ml': ('7890000000073', '3.50', 60),
    'Água com gás 500ml': ('7890000000080', '4.00', 24),
    'Suco de uva lata 335ml': ('7890000000097', '6.50', 12),
    'Suco de pêssego lata 335ml': ('7890000000103', '6.50', 0),  # sem estoque, de propósito
    'Chá gelado limão 300ml': ('7890000000110', '6.00', 15),
}

PRODUTO_INATIVO = ('Pastel de camarão (fora do cardápio)', 'P099', '18.00')

# Nomes, telefones e endereços inventados
CLIENTES = [
    ('Ana Paula Ribeiro', '(11) 98123-4501', 'Rua das Acácias, 120 - Jardim Primavera', 'Prefere pastel bem sequinho.'),
    ('Bruno Carvalho', '(11) 97234-5602', 'Av. Brasil, 1450, ap 32 - Centro', ''),
    ('Carla Mendes', '(11) 96345-6703', 'Rua Sete de Setembro, 88 - Vila Nova', 'Alérgica a camarão.'),
    ('Diego Fernandes', '(11) 95456-7804', 'Rua Dom Pedro II, 300 - Bela Vista', 'Sempre pede caldo de cana junto.'),
    ('Eduarda Lima', '(11) 94567-8905', '', ''),
    ('Fábio Nogueira', '(11) 93678-9006', 'Travessa do Comércio, 15 - Centro', 'Paga no Pix.'),
    ('Gabriela Souza', '(11) 92789-0107', 'Rua dos Ipês, 742 - Parque das Flores',
     'Entregar no portão dos fundos.\nCachorro bravo na frente.'),
    ('Henrique Alves', '', 'Rua Marechal Deodoro, 51 - Vila Rica', ''),
    ('Isabela Rocha', '(11) 91890-1208', 'Av. das Palmeiras, 2020, bloco B - Jardim América', 'Cliente desde a inauguração.'),
    ('João Pedro Martins', '(11) 99901-2309', 'Rua Tiradentes, 9 - Centro', 'Sem cebola.'),
    ('Larissa Costa', '(11) 98012-3410', 'Rua Santa Luzia, 640 - São José', ''),
    ('Marcos Oliveira', '(11) 97123-4511', 'Rua Rio Branco, 1001 - Jardim Europa', 'Encomenda grande às sextas.'),
]

FORMAS = ['dinheiro', 'pix', 'debito', 'credito']


class Command(BaseCommand):
    help = 'Apaga os dados de teste e cria clientes, produtos, insumos e vendas fictícios (não mexe nos usuários).'

    def add_arguments(self, parser):
        parser.add_argument('--sim', action='store_true', help='Não pede confirmação.')

    def handle(self, *args, **opcoes):
        if not opcoes['sim']:
            resposta = input('Isso APAGA clientes, produtos, insumos, caixas e vendas (os usuários ficam). '
                             'Continuar? [s/N] ')
            if resposta.strip().lower() not in ('s', 'sim'):
                raise CommandError('Cancelado. Nada foi alterado.')

        self.sorteio = random.Random(42)  # sempre os mesmos dados "aleatórios"

        with transaction.atomic():
            usuario = self.usuario()
            self.apagar_tudo()
            insumos = self.criar_insumos()
            produtos = self.criar_produtos(insumos)
            clientes = self.criar_clientes()
            self.criar_vendas(usuario, produtos, clientes)
            self.ajustar_estoque(insumos, produtos)

        self.stdout.write(self.style.SUCCESS(
            f'\nPronto! {len(insumos)} insumos, {Produto.objects.count()} produtos, {len(clientes)} clientes, '
            f'{CaixaSessao.objects.count()} caixas e {Venda.objects.count()} vendas criados.'
        ))

    # ---------------------------------------------------------------------

    def usuario(self):
        """
        Usa um usuário existente (de preferência quem abriu o último caixa);
        só cria o login de teste se o banco não tiver nenhum.
        """
        ultimo_caixa = CaixaSessao.objects.order_by('-data_abertura').first()
        usuario = (ultimo_caixa.usuario if ultimo_caixa else None) \
            or User.objects.filter(is_superuser=True).order_by('id').first() \
            or User.objects.order_by('id').first()
        if usuario:
            self.stdout.write(f'Usuários mantidos. Caixas de teste ficam no nome de "{usuario.username}".')
            return usuario
        usuario = User.objects.create_superuser('teste', password='teste123')
        self.stdout.write(self.style.WARNING('Nenhum usuário encontrado: criado o login "teste", senha "teste123".'))
        return usuario

    def apagar_tudo(self):
        # Ordem importa: primeiro quem depende dos outros
        ItemVenda.objects.all().delete()
        Venda.objects.all().delete()
        MovimentoCaixa.objects.all().delete()
        CaixaSessao.objects.all().delete()
        Cliente.objects.all().delete()
        ReceitaItem.objects.all().delete()
        Produto.objects.all().delete()
        Insumo.objects.all().delete()
        self.stdout.write('Dados antigos apagados.')

    def criar_insumos(self):
        # Começam com estoque alto para as vendas de teste passarem; depois ajustar_estoque acerta os valores
        return {
            nome: Insumo.objects.create(nome=nome, unidade_medida=unidade, quantidade_atual=100000,
                                        quantidade_minima=Decimal(str(minimo)))
            for nome, (unidade, _final, minimo) in INSUMOS.items()
        }

    def criar_produtos(self, insumos):
        produtos = {}
        for nome, (codigo, preco, receita) in PASTEIS.items():
            produto = Produto.objects.create(nome=nome, codigo_barras=codigo, preco_venda=Decimal(preco),
                                             tipo='composto', quantidade_estoque=None)
            for insumo, quantidade in receita:
                ReceitaItem.objects.create(produto=produto, insumo=insumos[insumo],
                                           quantidade_necessaria=Decimal(str(quantidade)))
            produtos[nome] = produto

        for nome, (codigo, preco, _final) in BEBIDAS.items():
            produtos[nome] = Produto.objects.create(nome=nome, codigo_barras=codigo, preco_venda=Decimal(preco),
                                                    tipo='simples', quantidade_estoque=100000)

        nome, codigo, preco = PRODUTO_INATIVO
        Produto.objects.create(nome=nome, codigo_barras=codigo, preco_venda=Decimal(preco),
                               tipo='simples', quantidade_estoque=0, ativo=False)
        return produtos

    def criar_clientes(self):
        agora = timezone.now()
        clientes = []
        for nome, telefone, endereco, observacoes in CLIENTES:
            cliente = Cliente.objects.create(nome=nome, telefone=telefone, endereco=endereco, observacoes=observacoes)
            # "Cliente desde" espalhado pelos últimos meses
            Cliente.objects.filter(pk=cliente.pk).update(criado_em=agora - timedelta(days=self.sorteio.randint(10, 200)))
            clientes.append(cliente)
        return clientes

    def criar_vendas(self, usuario, produtos, clientes):
        pasteis = [p for nome, p in produtos.items() if nome.startswith('Pastel')]
        bebidas = [p for nome, p in produtos.items() if not nome.startswith('Pastel')]
        # Alguns clientes compram bastante, outros pouco, e dois nunca compraram
        frequentes = clientes[:4]
        ocasionais = clientes[4:10]

        agora = timezone.now()
        hoje = agora.replace(hour=0, minute=0, second=0, microsecond=0)

        # 5 dias anteriores com caixa já fechado + hoje com o caixa aberto
        for dias_atras in (6, 5, 4, 2, 1, 0):
            dia = hoje - timedelta(days=dias_atras)
            # O banco guarda em UTC: 13h UTC = 10h em Brasília. Hoje, o caixa abriu há 2 horas.
            abertura = agora - timedelta(hours=2) if dias_atras == 0 else dia + timedelta(hours=13)
            caixa = CaixaSessao.objects.create(usuario=usuario, valor_abertura=Decimal('100.00'))

            qtd_vendas = 4 if dias_atras == 0 else self.sorteio.randint(8, 14)
            for i in range(qtd_vendas):
                passo = 25 if dias_atras == 0 else self.sorteio.randint(15, 35)
                quando = abertura + timedelta(minutes=10 + i * passo)
                sorteio = self.sorteio.random()
                if sorteio < 0.35:
                    cliente = self.sorteio.choice(frequentes)
                elif sorteio < 0.6:
                    cliente = self.sorteio.choice(ocasionais)
                else:
                    cliente = None  # venda de balcão, sem cliente

                venda = Venda.objects.create(caixa_sessao=caixa, cliente=cliente,
                                             forma_pagamento=self.sorteio.choice(FORMAS))
                for pastel in self.sorteio.sample(pasteis, self.sorteio.randint(1, 3)):
                    self.item(venda, pastel, self.sorteio.randint(1, 3))
                if self.sorteio.random() < 0.7:
                    self.item(venda, self.sorteio.choice(bebidas), self.sorteio.randint(1, 2))
                venda.finalizar_venda()  # calcula o total e baixa o estoque, como no caixa de verdade
                Venda.objects.filter(pk=venda.pk).update(data_hora=quando)

            CaixaSessao.objects.filter(pk=caixa.pk).update(data_abertura=abertura)

            # Alguns dias com reforço de troco no começo e sangria no meio do dia
            if self.sorteio.random() < 0.5:
                self.movimento(caixa, 'reforco', '50.00', 'Troco', abertura + timedelta(minutes=5))
            if dias_atras > 0 and self.sorteio.random() < 0.6:
                self.movimento(caixa, 'sangria', '80.00', 'Depósito no banco', abertura + timedelta(hours=3))

            if dias_atras > 0:
                # Fecha com uma pequena diferença às vezes (sobra ou falta) no dinheiro, para testar
                # o relatório. Pix e cartões são informados certinhos, como viriam do extrato/maquininha.
                caixa.refresh_from_db()
                resumo = caixa.resumo()
                por_forma = resumo['vendas_por_forma']
                diferenca = Decimal(self.sorteio.choice(['0', '0', '0', '2.00', '-1.50', '-5.00']))
                caixa.fechar_caixa(resumo['dinheiro_esperado'] + diferenca, pix=por_forma['pix'],
                                   debito=por_forma['debito'], credito=por_forma['credito'])
                # 24h UTC = 21h em Brasília
                CaixaSessao.objects.filter(pk=caixa.pk).update(data_fechamento=dia + timedelta(hours=24))

    def movimento(self, caixa, tipo, valor, descricao, quando):
        movimento = MovimentoCaixa.objects.create(caixa_sessao=caixa, tipo=tipo, valor=Decimal(valor),
                                                  descricao=descricao)
        MovimentoCaixa.objects.filter(pk=movimento.pk).update(data_hora=quando)

    def item(self, venda, produto, quantidade):
        ItemVenda.objects.create(venda=venda, produto=produto, quantidade=quantidade,
                                 preco_unitario=produto.preco_venda, subtotal=0)

    def ajustar_estoque(self, insumos, produtos):
        """Deixa o estoque em valores realistas (inclusive alguns baixos ou zerados, de propósito)."""
        for nome, (_unidade, final, _minimo) in INSUMOS.items():
            Insumo.objects.filter(pk=insumos[nome].pk).update(quantidade_atual=Decimal(str(final)))
        for nome, (_codigo, _preco, final) in BEBIDAS.items():
            Produto.objects.filter(pk=produtos[nome].pk).update(quantidade_estoque=final)
