from django.contrib import admin
from .models import Insumo

@admin.register(Insumo)
class InsumoAdmin(admin.ModelAdmin):
    list_display = ('nome', 'unidade_medida', 'quantidade_atual', 'quantidade_minima')
    list_filter = ('unidade_medida',)
    search_fields = ('nome',)