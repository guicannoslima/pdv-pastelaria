from django.db import models
from django.contrib.auth.models import User
from produtos.models import Produto
from django.db import transaction
from django.utils import timezone
from decimal import Decimal

class CaixaSessao(models.Model):
    STATUS_CHOICES = [
        ('aberto', 'Aberto'),
        ('fechado', 'Fechado'),
    ]

    usuario = models.ForeignKey(User, on_delete=models.PROTECT)
    valor_abertura = models.DecimalField(max_digits=10, decimal_places=2)
    data_abertura = models.DateTimeField(auto_now_add=True)
    valor_fechamento = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    data_fechamento = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=7, choices=STATUS_CHOICES, default='aberto')

    def fechar_caixa(self, valor_informado):
        with transaction.atomic():
            if self.status == 'fechado':
                raise ValueError('O caixa já está fechado.')

            total_esperado = self.valor_abertura

            for venda in self.vendas.filter(forma_pagamento='dinheiro', status='finalizada'):
                total_esperado += venda.valor_total

            for movimento in self.movimentos.all():
                if movimento.tipo == 'reforco':
                    total_esperado += movimento.valor
                elif movimento.tipo == 'sangria':
                    total_esperado -= movimento.valor

            diferenca = valor_informado - total_esperado

            self.valor_fechamento = valor_informado
            self.data_fechamento = timezone.now()
            self.status = 'fechado'
            self.save()

        return diferenca

    def __str__(self):
        return f'Caixa {self.id} - {self.status}'

    class Meta:
        verbose_name = 'Sessão de Caixa'
        verbose_name_plural = 'Sessões de Caixa'

class Venda(models.Model):

    STATUS_CHOICES = [
        ('pendente', 'Pendente'),
        ('finalizada', 'Finalizada'),
        ('cancelada', 'Cancelada'),
    ]

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pendente')

    FORMA_PAGAMENTO_CHOICES = [
        ('dinheiro', 'Dinheiro'),
        ('pix', 'Pix'),
        ('debito', 'Cartão de Débito'),
        ('credito', 'Cartão de Crédito'),
    ]

    caixa_sessao = models.ForeignKey(CaixaSessao, on_delete=models.PROTECT, related_name='vendas')
    # Opcional: a venda pode ou não ter cliente. Se o cliente for excluído,
    # as vendas dele são excluídas junto (CASCADE).
    cliente = models.ForeignKey('clientes.Cliente', on_delete=models.CASCADE, null=True, blank=True,
                                related_name='vendas')
    forma_pagamento = models.CharField(max_length=8, choices=FORMA_PAGAMENTO_CHOICES)
    valor_total = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    data_hora = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'Venda {self.id} - R$ {self.valor_total}'

    def finalizar_venda(self):
        with transaction.atomic():
            total = 0

            if self.status == 'finalizada':
                raise ValueError('A venda já foi finalizada.')

            for item in self.itens.all():
                produto = item.produto
                if produto.tipo == 'simples':
                    if produto.quantidade_estoque < item.quantidade:
                        raise ValueError(f'Estoque insuficiente para o produto {produto.nome}')
                elif produto.tipo == 'composto':
                    for receita_item in produto.receita.all():
                        insumo = receita_item.insumo
                        if insumo.quantidade_atual < receita_item.quantidade_necessaria * item.quantidade:
                                    raise ValueError(f'Estoque insuficiente para o insumo {insumo.nome} do produto {produto.nome}')
            for item in self.itens.all():
                item.subtotal = item.quantidade * item.preco_unitario
                item.save()
                total += item.subtotal

                produto = item.produto

                if produto.tipo == 'simples':
                    produto.quantidade_estoque -= item.quantidade
                    produto.save()

                elif produto.tipo == 'composto':
                    for receita_item in produto.receita.all():
                        insumo = receita_item.insumo
                        insumo.quantidade_atual -= receita_item.quantidade_necessaria * item.quantidade
                        insumo.save()

            self.valor_total = total
            self.status = 'finalizada'
            self.save()

    class Meta:
        verbose_name = 'Venda'
        verbose_name_plural = 'Vendas'

class ItemVenda(models.Model):
    venda = models.ForeignKey(Venda, on_delete=models.CASCADE, related_name='itens')
    produto = models.ForeignKey(Produto, on_delete=models.PROTECT)
    quantidade = models.DecimalField(max_digits=10, decimal_places=3)
    preco_unitario = models.DecimalField(max_digits=8, decimal_places=2)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f'{self.quantidade} x {self.produto.nome}'

    class Meta:
        verbose_name = 'Item da Venda'
        verbose_name_plural = 'Itens da Venda'

class MovimentoCaixa(models.Model):
    TIPO_CHOICES = [
        ('sangria', 'Sangria'),
        ('reforco', 'Reforço'),
    ]

    caixa_sessao = models.ForeignKey(CaixaSessao, on_delete=models.PROTECT, related_name='movimentos')
    tipo = models.CharField(max_length=7, choices=TIPO_CHOICES)
    valor = models.DecimalField(max_digits=10, decimal_places=2)
    descricao = models.CharField(max_length=200, blank=True)
    data_hora = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.tipo} - R$ {self.valor}'

    class Meta: 
        verbose_name = 'Movimento de Caixa'
        verbose_name_plural = 'Movimentos de Caixa'