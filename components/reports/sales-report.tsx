"use client"

import { useState, useEffect, useMemo } from "react"
import { DataGrid } from "@/components/erp/data-grid"
import { StatusBadge } from "@/components/erp/status-badge"
import { salesApi, companyApi } from "@/lib/api"
import type { Sale, Company } from "@/lib/types"
import { generatePDF } from "@/lib/utils/pdf-generator"
import { generateExcel } from "@/lib/utils/excel-generator"

const statusOptions = [
  { value: 'disputa', label: 'Disputa' },
  { value: 'aguardando_julgamento', label: 'Ag. Julgamento' },
  { value: 'homologado', label: 'Homologado' },
  { value: 'em_producao', label: 'Em Produção' },
  { value: 'em_transito', label: 'Em Trânsito' },
  { value: 'aguardando_pagamento', label: 'Ag. Pagamento' },
  { value: 'liquidado', label: 'Liquidado' },
]

const statusLabels: Record<string, string> = {
  disputa: 'Disputa',
  aguardando_julgamento: 'Ag. Julgamento',
  homologado: 'Homologado',
  em_producao: 'Em Produção',
  em_transito: 'Em Trânsito',
  aguardando_pagamento: 'Ag. Pagamento',
  liquidado: 'Liquidado',
}

export function SalesReport() {
  const [sales, setSales] = useState<(Sale & { customer: { name: string } | null })[]>([])
  const [company, setCompany] = useState<Company | null>(null)
  const [loading, setLoading] = useState(true)
  const [startDate, setStartDate] = useState(() => {
    const date = new Date()
    date.setDate(1)
    return date.toISOString().split('T')[0]
  })
  const [endDate, setEndDate] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() + 1)
    return date.toISOString().split('T')[0]
  })
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set())
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(new Set())
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    setSelectedItems(new Set())
  }, [startDate, endDate, selectedStatuses, searchQuery])

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    await Promise.all([loadSales(), loadCompany()])
  }

  const loadCompany = async () => {
    try {
      const companies = await companyApi.getAll()
      if (companies && companies.length > 0) {
        setCompany(companies[0])
      }
    } catch (error) {
      console.error("Erro ao carregar empresa:", error)
    }
  }

  const loadSales = async () => {
    try {
      setLoading(true)
      const data = await salesApi.getAll()
      setSales(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error("Erro ao carregar vendas:", error)
    } finally {
      setLoading(false)
    }
  }

  const toggleStatus = (status: string) => {
    const newStatuses = new Set(selectedStatuses)
    if (newStatuses.has(status)) {
      newStatuses.delete(status)
    } else {
      newStatuses.add(status)
    }
    setSelectedStatuses(newStatuses)
  }

  const filteredSales = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return sales.filter(sale => {
      const saleDate = new Date(sale.sale_date)
      const start = new Date(startDate)
      const end = new Date(endDate)
      end.setHours(23, 59, 59, 999)
      const matchesDate = saleDate >= start && saleDate <= end
      const matchesStatus = selectedStatuses.size === 0 || selectedStatuses.has(sale.status)
      const customerCode = (sale.customer_code || "").toLowerCase()
      const customerId = sale.customer != null ? String(sale.customer) : ""
      const customerName = (sale.customer_name || "").toLowerCase()
      const saleNumber = (sale.sale_number || "").toLowerCase()
      const matchesSearch =
        !query ||
        customerCode.includes(query) ||
        customerId === query ||
        customerName.includes(query) ||
        saleNumber.includes(query)
      return matchesDate && matchesStatus && matchesSearch
    })
  }, [sales, startDate, endDate, selectedStatuses, searchQuery])

  const expandedData = useMemo(() => {
    const rows: any[] = []
    filteredSales.forEach(sale => {
      if (sale.items && sale.items.length > 0) {
        sale.items.forEach(item => {
          rows.push({
            id: `${sale.id}-${item.id}`,
            sale_id: sale.id,
            sale_number: sale.sale_number,
            sale_date: sale.sale_date,
            customer_name: sale.customer_name || "Cliente não informado",
            customer_code: sale.customer_code || (sale.customer != null ? String(sale.customer) : "-"),
            customer_state: sale.customer_state || "",
            product_name: item.product_name || "",
            quantity: item.quantity,
            unit_price: item.unit_price,
            unit_cost: item.unit_cost,
            total_price: item.total_price,
            total_cost: Number(item.unit_cost) * Number(item.quantity),
            profit: item.profit,
            status: sale.status,
          })
        })
      }
    })
    return rows
  }, [filteredSales])

  const summary = useMemo(() => {
    const rows = selectedItems.size > 0
      ? expandedData.filter((_: any, idx: number) => selectedItems.has(idx))
      : expandedData
    const salesIds = new Set(rows.map((r: any) => r.sale_id))
    return {
      sale_count: salesIds.size,
      total_price: rows.reduce((s: number, r: any) => s + Number(r.total_price), 0),
      total_cost: rows.reduce((s: number, r: any) => s + Number(r.total_cost), 0),
      total_profit: rows.reduce((s: number, r: any) => s + Number(r.profit), 0),
      is_selection: selectedItems.size > 0,
    }
  }, [expandedData, selectedItems])

  const toggleSelectAll = () => {
    if (selectedItems.size === expandedData.length) {
      setSelectedItems(new Set())
    } else {
      setSelectedItems(new Set(expandedData.map((_, idx) => idx)))
    }
  }

  const toggleSelectItem = (index: number) => {
    const newSelected = new Set(selectedItems)
    if (newSelected.has(index)) {
      newSelected.delete(index)
    } else {
      newSelected.add(index)
    }
    setSelectedItems(newSelected)
  }

  const handleGenerateExcel = () => {
    const rows = selectedItems.size > 0
      ? expandedData.filter((_: any, idx: number) => selectedItems.has(idx))
      : expandedData
    if (rows.length === 0) { alert("Nenhum dado para exportar"); return }
    const excelData = rows.map((row: any) => ({
      "Nº Venda": row.sale_number,
      "Data": (() => { const [y, m, d] = row.sale_date.split('-'); return `${d}/${m}/${y}` })(),
      "UF": row.customer_state || '',
      "Cliente": row.customer_name,
      "ID do Cliente": row.customer_code || '-',
      "Produto": row.product_name,
      "Quantidade": Number(row.quantity),
      "Valor Unitário (R$)": Number(row.unit_price),
      "Valor Total (R$)": Number(row.total_price),
      "Custo Unitário (R$)": Number(row.unit_cost),
      "Custo Total (R$)": Number(row.total_cost),
      "Lucro (R$)": Number(row.profit),
      "Status": statusLabels[row.status] || row.status,
    }))
    generateExcel(excelData, `relatorio-vendas-${startDate}-${endDate}`, 'Vendas')
  }

  const handleGeneratePDF = async () => {
    if (selectedItems.size === 0) {
      alert("Selecione pelo menos um item para gerar o PDF")
      return
    }

    if (!company) {
      alert("Dados da empresa não encontrados. Cadastre a empresa primeiro.")
      return
    }

    const selectedData = expandedData.filter((_, index) => selectedItems.has(index))

    const n = selectedData.length || 1
    const pdfTotals = selectedData.reduce((acc, row) => ({
      qty: acc.qty + Number(row.quantity),
      unit_price: acc.unit_price + Number(row.unit_price),
      total_price: acc.total_price + Number(row.total_price),
      unit_cost: acc.unit_cost + Number(row.unit_cost),
      total_cost: acc.total_cost + Number(row.total_cost),
      profit: acc.profit + Number(row.profit),
    }), { qty: 0, unit_price: 0, total_price: 0, unit_cost: 0, total_cost: 0, profit: 0 })

    const pdfFooterRow: Record<string, string> = {
      "Venda": "TOTAIS",
      "Data": "",
      "UF": "",
      "Cliente": "",
      "ID do Cliente": "",
      "Produto": "",
      "Qtd": pdfTotals.qty.toFixed(0),
      "Valor Uni.": `R$ ${(pdfTotals.unit_price / n).toFixed(2)}`,
      "Valor Total": `R$ ${pdfTotals.total_price.toFixed(2)}`,
      "Custo Uni.": `R$ ${(pdfTotals.unit_cost / n).toFixed(2)}`,
      "C. Total": `R$ ${pdfTotals.total_cost.toFixed(2)}`,
      "Lucro": `R$ ${pdfTotals.profit.toFixed(2)}`,
      "Status": "",
    }

    const pdfData = selectedData.map(row => ({
      "Venda": row.sale_number,
      "Data": (() => { const [y, m, d] = row.sale_date.split('-'); return `${d}/${m}/${y}` })(),
      "UF": row.customer_state,
      "Cliente": row.customer_name,
      "ID do Cliente": row.customer_code || '-',
      "Produto": row.product_name,
      "Qtd": row.quantity.toString(),
      "Valor Uni.": `R$ ${Number(row.unit_price).toFixed(2)}`,
      "Valor Total": `R$ ${Number(row.total_price).toFixed(2)}`,
      "Custo Uni.": `R$ ${Number(row.unit_cost).toFixed(2)}`,
      "C. Total": `R$ ${Number(row.total_cost).toFixed(2)}`,
      "Lucro": `R$ ${Number(row.profit).toFixed(2)}`,
      "Status": statusLabels[row.status] || row.status,
    }))

    const address = [company.street, company.number, company.neighborhood].filter(Boolean).join(", ")
    const city = [company.city, company.state].filter(Boolean).join("/")

    generatePDF({
      reportType: "Relatório de Vendas",
      reportDate: new Date().toLocaleDateString('pt-BR'),
      companyInfo: {
        name: company.nome_fantasia,
        cnpj: company.cnpj,
        address: address,
        city: city,
        phone: company.phone,
        email: company.email,
        contact: company.responsavel || undefined,
      },
      columns: [
        { text: "Venda", width: 45 },
        { text: "Data", width: 50 },
        { text: "UF", width: 25 },
        { text: "Cliente", width: "*" },
        { text: "ID do Cliente", width: 55, alignment: "center" },
        { text: "Produto", width: 80 },
        { text: "Qtd", width: 35, alignment: "right" },
        { text: "Valor Uni.", width: 55, alignment: "right" },
        { text: "Valor Total", width: 55, alignment: "right" },
        { text: "Custo Uni.", width: 55, alignment: "right" },
        { text: "C. Total", width: 55, alignment: "right" },
        { text: "Lucro", width: 55, alignment: "right" },
        { text: "Status", width: 60, alignment: "center" },
      ],
      data: pdfData,
      footerRow: pdfFooterRow,
      observations: `Período: ${new Date(startDate).toLocaleDateString('pt-BR')} a ${new Date(endDate).toLocaleDateString('pt-BR')}`,
      orientation: "landscape",
    })
  }

  if (loading) {
    return <div className="text-[11px] p-2">Carregando vendas...</div>
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2 items-center mb-2 flex-wrap">
        <label className="text-[11px]">Data Início:</label>
        <input
          type="date"
          className="erp-input w-32"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <label className="text-[11px] ml-2">Data Fim:</label>
        <input
          type="date"
          className="erp-input w-32"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
        <button className="erp-button" onClick={handleGenerateExcel}>
          📊 Exportar Excel
        </button>
        <button className="erp-button ml-auto" onClick={handleGeneratePDF}>
          📄 Gerar PDF
        </button>
      </div>

      <div className="flex gap-2 items-center mb-2">
        <label className="text-[11px]">Buscar:</label>
        <input
          type="text"
          className="erp-input w-72"
          placeholder="Pesquisar por ID do Cliente, Cliente ou Venda..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button
            className="erp-button !min-w-0 !px-2 !py-1 !text-[10px]"
            onClick={() => setSearchQuery("")}
          >
            ✕ Limpar
          </button>
        )}
      </div>

      <div className="flex gap-2 items-center flex-wrap mb-2">
        <label className="text-[11px]">Filtrar por Status:</label>
        {statusOptions.map(status => (
          <button
            key={status.value}
            className={`erp-button !min-w-0 !px-2 !py-1 !text-[10px] ${
              selectedStatuses.has(status.value) ? '!bg-blue-200' : ''
            }`}
            onClick={() => toggleStatus(status.value)}
          >
            {selectedStatuses.has(status.value) ? '✓ ' : ''}{status.label}
          </button>
        ))}
        {selectedStatuses.size > 0 && (
          <button
            className="erp-button !min-w-0 !px-2 !py-1 !text-[10px]"
            onClick={() => setSelectedStatuses(new Set())}
          >
            ✕ Limpar
          </button>
        )}
      </div>

      <div className="flex gap-2 items-center mb-2">
        <input
          type="checkbox"
          checked={selectedItems.size === expandedData.length && expandedData.length > 0}
          onChange={toggleSelectAll}
        />
        <label className="text-[11px]">Selecionar Todos ({selectedItems.size} de {expandedData.length})</label>
      </div>

      <DataGrid
        maxHeight="300px"
        columns={[
          {
            key: "checkbox",
            header: "✓",
            width: "30px",
            render: (item, index) => (
              <input
                type="checkbox"
                checked={selectedItems.has(index!)}
                onChange={() => toggleSelectItem(index!)}
              />
            ),
          },
          { key: "sale_number", header: "Venda", width: "90px" },
          {
            key: "sale_date",
            header: "Data",
            width: "90px",
            render: (item) => {
              const [y, m, d] = item.sale_date.split('-')
              return `${d}/${m}/${y}`
            },
          },
          { key: "customer_state", header: "UF", width: "45px", align: "center" },
          { key: "customer_name", header: "Cliente", width: "140px" },
          { key: "customer_code", header: "ID do Cliente", width: "90px", align: "center" },
          { key: "product_name", header: "Produto", width: "140px" },
          {
            key: "quantity",
            header: "Qtd",
            width: "60px",
            align: "right",
            render: (item) => Math.round(Number(item.quantity)).toString(),
          },
          {
            key: "unit_price",
            header: "Valor Uni.",
            width: "85px",
            align: "right",
            render: (item) => `R$ ${Number(item.unit_price).toFixed(2)}`,
          },
          {
            key: "total_price",
            header: "Valor Total",
            width: "95px",
            align: "right",
            render: (item) => `R$ ${Number(item.total_price).toFixed(2)}`,
          },
          {
            key: "unit_cost",
            header: "Custo Uni.",
            width: "90px",
            align: "right",
            render: (item) => `R$ ${Number(item.unit_cost).toFixed(2)}`,
          },
          {
            key: "total_cost",
            header: "C. Total",
            width: "90px",
            align: "right",
            render: (item) => `R$ ${Number(item.total_cost).toFixed(2)}`,
          },
          {
            key: "profit",
            header: "Lucro",
            width: "90px",
            align: "right",
            render: (item) => `R$ ${Number(item.profit).toFixed(2)}`,
          },
          {
            key: "status",
            header: "Status",
            width: "110px",
            align: "center",
            render: (item) => {
              const statusMap: Record<string, { label: string; color: "green" | "yellow" | "cyan" | "orange" | "red" }> = {
                disputa: { label: "Disputa", color: "red" },
                aguardando_julgamento: { label: "Aguard Julg", color: "red" },
                homologado: { label: "Homologado", color: "yellow" },
                em_producao: { label: "Em Produção", color: "cyan" },
                em_transito: { label: "Em Trânsito", color: "cyan" },
                aguardando_pagamento: { label: "Aguard Pag", color: "orange" },
                liquidado: { label: "Liquidado", color: "green" },
              }
              const s = statusMap[item.status] || { label: item.status, color: "yellow" as const }
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>
            },
          },
        ]}
        data={expandedData}
        onRowClick={() => {}}
      />

      <div className="mt-2 text-[11px] erp-inset p-2">
        <div className="font-bold mb-1">
          Resumo {'>>'}{summary.is_selection && <span className="font-normal text-[10px] ml-1 text-blue-700">(seleção: {selectedItems.size} itens)</span>}
        </div>
        <div className="grid grid-cols-5 gap-2">
          <div><span className="font-bold">Vendas:</span> {summary.sale_count}</div>
          <div><span className="font-bold">V. Total:</span> R$ {summary.total_price.toFixed(2)}</div>
          <div><span className="font-bold">C. Total:</span> R$ {summary.total_cost.toFixed(2)}</div>
          <div><span className="font-bold">Lucro:</span> R$ {summary.total_profit.toFixed(2)}</div>
          <div>
            <span className="font-bold">Margem:</span>{" "}
            {summary.total_price > 0
              ? ((summary.total_profit / summary.total_price) * 100).toFixed(1)
              : "0.0"}%
          </div>
        </div>
      </div>

    </div>
  )
}
