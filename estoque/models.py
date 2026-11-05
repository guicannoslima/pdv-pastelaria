from django.db import models

# Create your models here.

class Insumo(models.Model):
    UNIDADE_CHOICES = [
        ('kg', 'Quilograma'),
        ('g', 'Grama'),
        ('l', 'Litro'),
        ('ml', 'Mililitro'),
        ('un', 'Unidade'),
    ]

    nome = models.CharField(max_length=100)
    unidade_medida = models.CharField(max_length=2, choices= UNIDADE_CHOICES)
    quantidade_atual = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    quantidade_minima = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    def __str__(self):
        return  f'{self.nome} ({self.get_unidade_medida_display()})'

    class Meta:
        verbose_name = 'Insumo'
        verbose_name_plural = 'Insumos'