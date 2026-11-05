from django.contrib import admin
from .models import Produto, ReceitaItem

class ReceitaItemInline(admin.TabularInline):
    model = ReceitaItem
    extra = 1

@admin.register(Produto)
class ProdutoAdmin(admin.ModelAdmin):
    list_display = ('nome', 'codigo_barras', 'preco_venda', 'tipo')
    list_filter = ('tipo',)
    search_fields = ('nome', 'codigo_barras',)
    inlines = [ReceitaItemInline]