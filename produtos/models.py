from django.db import models
from estoque.models import Insumo

class Produto(models.Model):
    TIPO_CHOICES = [
        ('simples', 'Simples'),
        ('composto', 'Composto')
    ]

    nome = models.CharField(max_length=100)
    codigo_barras = models.CharField(max_length=48, unique=True)
    preco_venda = models.DecimalField(max_digits=8, decimal_places=2)
    tipo = models.CharField(max_length=8, choices=TIPO_CHOICES)

    #So usado quando tipo == 'simples'
    quantidade_estoque = models.DecimalField(max_digits=10, decimal_places=3, default=0, blank=True, null=True)

    ativo = models.BooleanField(default=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.nome

    class Meta:
        verbose_name = 'Produto'
        verbose_name_plural = 'Produtos'

class ReceitaItem(models.Model):
    produto = models.ForeignKey(Produto, on_delete=models.CASCADE, related_name='receita')
    insumo = models.ForeignKey(Insumo, on_delete=models.PROTECT)
    quantidade_necessaria = models.DecimalField(max_digits=10, decimal_places=3)

    def __str__(self):
        return f'{self.produto.nome} usa {self.quantidade_necessaria} de {self.insumo.nome}'

    class Meta:
        verbose_name = 'Item da receita'
        verbose_name_plural = 'Itens da Receita'
        unique_together = ('produto', 'insumo')