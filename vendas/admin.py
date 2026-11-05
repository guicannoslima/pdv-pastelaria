from django.contrib import admin
from .models import CaixaSessao, MovimentoCaixa, Venda, ItemVenda

class ItemVendaInline(admin.TabularInline):
    model = ItemVenda
    extra = 1

@admin.register(CaixaSessao)
class CaixaSessaoAdmin(admin.ModelAdmin):
    list_display = ('valor_abertura', 'status', 'data_abertura')

@admin.register(MovimentoCaixa)
class MovimentoCaixaAdmin(admin.ModelAdmin):
    list_display = ('tipo', 'valor', 'data_hora')

@admin.register(Venda)
class VendaAdmin(admin.ModelAdmin):
    inlines = [ItemVendaInline]
    list_display = ('id', 'data_hora', 'cliente', 'forma_pagamento', 'valor_total', 'status')
    autocomplete_fields = ['cliente']