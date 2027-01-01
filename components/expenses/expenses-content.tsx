"use client"

import { useState, useMemo, useEffect } from "react"
import { ErpWindow } from "@/components/erp/window"
import { DataGrid } from "@/components/erp/data-grid"
import { Toolbar } from "@/components/erp/toolbar"
import { StatusBadge } from "@/components/erp/status-badge"
import { ExpenseForm } from "@/components/expenses/expense-form"
import type { Expense } from "@/lib/types"
import { expensesApi } from "@/lib/api"

export function ExpensesContent() {
  const [expenses, setExpenses] = useState<Expense[]>([])

  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null)
  const [selectedIndex, setSelectedIndex] = useState<number | undefined>()
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter] = useState("")
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    return `${year}-${month}`
  })

  const refreshExpenses = async () => {
    try {
      const data = await expensesApi.getAll()
      setExpenses(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error("Erro ao atualizar despesas:", error)
    }
  }

  useEffect(() => {
    refreshExpenses()
  }, [])

  const handleNew = () => {
    setSelectedExpense(null)
    setShowForm(true)
  }

  const handleEdit = () => {
    if (selectedExpense) {
      setShowForm(true)
    }
  }

  const handleDelete = async () => {
    if (!selectedExpense) return
    if (!confirm("Deseja realmente excluir esta despesa?")) return

    let deleteGroup = false
    if (selectedExpense.installment_group) {
      deleteGroup = confirm(
        `Esta despesa faz parte de um parcelamento (${selectedExpense.installment_number}/${selectedExpense.total_installments}).\n\nClique em OK para excluir TODAS as parcelas ou em Cancelar para excluir apenas esta parcela.`
      )
    }

    try {
      await expensesApi.delete(selectedExpense.id, deleteGroup)
      await refreshExpenses()
      setSelectedExpense(null)
      setSelectedIndex(undefined)
    } catch (error) {
      console.error("Erro ao excluir despesa:", error)
      alert("Erro ao excluir despesa")
    }
  }

  const handleSave = async () => {
    await refreshExpenses()
    setShowForm(false)
    setSelectedExpense(null)
    setSelectedIndex(undefined)
  }

  // Filtrar despesas por período
  const monthlyExpenses = useMemo(() => {
    return expenses.filter((expense: Expense) => {
      const [expenseYear, expenseMonth] = expense.date.split('-').map(Number)
      const [year, month] = selectedMonth.split('-').map(Number)
      return expenseYear === year && expenseMonth === month
    })
  }, [expenses, selectedMonth])

  const filteredExpenses = monthlyExpenses.filter(
    (e) =>
      e.name.toLowerCase().includes(filter.toLowerCase()) ||
      e.expense_type.toLowerCase().includes(filter.toLowerCase()),
  )

  const totalExpenses = filteredExpenses.reduce((acc, exp) => acc + Number(exp.amount), 0)

  return (
    <div className="space-y-2">
      <ErpWindow title="Cadastro de Despesas">
        <Toolbar
          buttons={[
            { label: "Novo", icon: "➕", onClick: handleNew },
            { label: "Editar", icon: "✏️", onClick: handleEdit, disabled: !selectedExpense },
            { label: "Excluir", icon: "🗑️", onClick: handleDelete, disabled: !selectedExpense },
            { label: "Atualizar", icon: "🔄", onClick: refreshExpenses },
          ]}
        />

        <div className="flex gap-2 mb-2 items-center">
          <label className="text-[11px]">Mês:</label>
          <input
            type="month"
            className="erp-input w-40"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          />
          <label className="text-[11px] ml-4">Filtrar:</label>
          <input
            type="text"
            className="erp-input flex-1"
            placeholder="Digite o nome ou tipo..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>

        <DataGrid
          columns={[
            { key: "name", header: "Nome da Despesa" },
            {
              key: "installment_number",
              header: "Parcela",
              width: "80px",
              align: "center",
              render: (item) =>
                item.installment_number && item.total_installments
                  ? `${item.installment_number}/${item.total_installments}`
                  : "-",
            },
            {
              key: "amount",
              header: "Valor",
              width: "120px",
              align: "right",
              render: (item) => `R$ ${Number(item.amount).toFixed(2).replace('.', ',')}`,
            },
            {
              key: "expense_type",
              header: "Tipo",
              width: "100px",
              render: (item) => (
                <StatusBadge color={item.expense_type === "FIXO" ? "green" : "yellow"}>
                  {item.expense_type === "FIXO" ? "FIXO" : "VARIÁVEL"}
                </StatusBadge>
              ),
            },
            {
              key: "category_name",
              header: "Categoria",
              width: "120px",
              render: (item) => item.category_name || "-",
            },
            {
              key: "date",
              header: "Data",
              width: "100px",
              render: (item) => { const [y, m, d] = item.date.split('-'); return `${d}/${m}/${y}` },
            },
            {
              key: "active",
              header: "Status",
              width: "80px",
              render: (item) => (
                <StatusBadge color={item.active ? "green" : "red"}>{item.active ? "ATIVO" : "INATIVO"}</StatusBadge>
              ),
            },
          ]}
          data={filteredExpenses}
          selectedIndex={selectedIndex}
          onRowClick={(item, index) => {
            setSelectedExpense(item)
            setSelectedIndex(index)
          }}
        />

        <div className="mt-2 text-[11px] erp-inset p-1 flex justify-between">
          <span>Total de registros: {filteredExpenses.length}</span>
          <span className="font-bold">Total de Despesas: R$ {totalExpenses.toFixed(2).replace('.', ',')}</span>
        </div>
      </ErpWindow>

      {showForm && <ExpenseForm expense={selectedExpense} onSave={handleSave} onCancel={() => setShowForm(false)} />}
    </div>
  )
}
