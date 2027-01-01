"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { ErpWindow } from "@/components/erp/window"
import { FieldGroup, FormField } from "@/components/erp/field-group"
import type { Expense, Category } from "@/lib/types"
import { expensesApi, categoriesApi } from "@/lib/api"

interface ExpenseFormProps {
  expense: Expense | null
  onSave: () => void
  onCancel: () => void
}

export function ExpenseForm({ expense, onSave, onCancel }: ExpenseFormProps) {
  const [formData, setFormData] = useState({
    name: expense?.name || "",
    amount: expense?.amount || 0,
    expense_type: expense?.expense_type || "FIXO",
    category: expense?.category ?? null,
    date: expense?.date || new Date().toISOString().split('T')[0],
    notes: expense?.notes || "",
    active: expense?.active ?? true,
  })
  const [isInstallment, setIsInstallment] = useState(false)
  const [installments, setInstallments] = useState(2)
  const [saving, setSaving] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])

  useEffect(() => {
    categoriesApi.getAll().then(setCategories).catch(() => {})
  }, [])

  const installmentPreview = (() => {
    if (expense || !isInstallment || installments < 2 || !formData.date) return null
    const [year, month] = formData.date.split('-').map(Number)
    if (!year || !month) return null
    const endMonthIndex = (month - 1) + (installments - 1)
    const endYear = year + Math.floor(endMonthIndex / 12)
    const endMonth = (endMonthIndex % 12) + 1
    const startLabel = `${String(month).padStart(2, '0')}/${year}`
    const endLabel = `${String(endMonth).padStart(2, '0')}/${endYear}`
    const total = Number(formData.amount) * installments
    return { startLabel, endLabel, total }
  })()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      if (expense) {
        await expensesApi.update(expense.id, formData)
      } else {
        await expensesApi.create({
          ...formData,
          installments: isInstallment ? installments : 1,
        })
      }
      onSave()
    } catch (error: any) {
      console.error("Erro ao salvar despesa:", error)
      const errorMessage = error?.response?.data ? JSON.stringify(error.response.data) : "Erro ao salvar despesa"
      alert(`Erro ao salvar despesa: ${errorMessage}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ErpWindow title={expense ? "Editar Despesa" : "Nova Despesa"}>
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-2">
          <FieldGroup label="Dados da Despesa">
            <div className="space-y-2">
              <FormField label="Nome da Despesa:" inline>
                <input
                  type="text"
                  className="erp-input w-full"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </FormField>
              <FormField label={isInstallment && !expense ? "Valor da Parcela:" : "Valor:"} inline>
                <input
                  type="text"
                  className="erp-input w-40"
                  value={formData.amount === 0 ? "" : `R$ ${Number(formData.amount).toFixed(2).replace('.', ',')}`}
                  onChange={(e) => {
                    const numericValue = e.target.value.replace(/\D/g, '')
                    const valueInReais = numericValue === "" ? 0 : Number(numericValue) / 100
                    setFormData({ ...formData, amount: valueInReais })
                  }}
                  placeholder="R$ 0,00"
                  required
                />
              </FormField>
              <FormField label="Tipo:" inline>
                <select
                  className="erp-input w-40"
                  value={formData.expense_type}
                  onChange={(e) => setFormData({ ...formData, expense_type: e.target.value as 'FIXO' | 'VARIAVEL' })}
                  required
                >
                  <option value="FIXO">Fixo</option>
                  <option value="VARIAVEL">Variável</option>
                </select>
              </FormField>
              <FormField label="Categoria:" inline>
                <select
                  className="erp-input w-40"
                  value={formData.category ?? ""}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value ? Number(e.target.value) : null })}
                >
                  <option value="">-- Nenhuma --</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </FormField>
              <FormField label={isInstallment && !expense ? "Data 1ª Parcela:" : "Data:"} inline>
                <input
                  type="date"
                  className="erp-input w-40"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  required
                />
              </FormField>
              {!expense && (
                <>
                  <FormField label="Parcelada?:" inline>
                    <input
                      type="checkbox"
                      checked={isInstallment}
                      onChange={(e) => setIsInstallment(e.target.checked)}
                    />
                  </FormField>
                  {isInstallment && (
                    <FormField label="Nº de Parcelas:" inline>
                      <input
                        type="number"
                        min={2}
                        max={120}
                        className="erp-input w-24"
                        value={installments}
                        onChange={(e) => setInstallments(Math.max(2, Math.min(120, Number(e.target.value) || 2)))}
                        required
                      />
                    </FormField>
                  )}
                  {installmentPreview && (
                    <div className="erp-inset p-2 text-[11px] bg-[#f4f7fb]">
                      Serão registradas <strong>{installments} parcelas mensais</strong> de{" "}
                      <strong>R$ {Number(formData.amount).toFixed(2).replace('.', ',')}</strong>{" "}
                      (Total: <strong>R$ {installmentPreview.total.toFixed(2).replace('.', ',')}</strong>), de{" "}
                      <strong>{installmentPreview.startLabel}</strong> até{" "}
                      <strong>{installmentPreview.endLabel}</strong>.
                    </div>
                  )}
                </>
              )}
              {expense?.installment_number && expense?.total_installments && (
                <div className="erp-inset p-2 text-[11px]">
                  Parcelamento: <strong>Parcela {expense.installment_number}/{expense.total_installments}</strong>
                </div>
              )}
            </div>
          </FieldGroup>

          <FieldGroup label="Informações Adicionais">
            <div className="space-y-2">
              <FormField label="Observações:" inline>
                <textarea
                  className="erp-input w-full h-32"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </FormField>
              <FormField label="Ativo:" inline>
                <input
                  type="checkbox"
                  checked={formData.active}
                  onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                />
              </FormField>
            </div>
          </FieldGroup>
        </div>

        <div className="flex justify-end gap-2 mt-4">
          <button type="submit" className="erp-button" disabled={saving}>
            {saving ? "Salvando..." : "💾 Salvar"}
          </button>
          <button type="button" className="erp-button" onClick={onCancel}>
            ❌ Cancelar
          </button>
        </div>
      </form>
    </ErpWindow>
  )
}
