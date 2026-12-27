import apiClient from "./client"
import type { Product, Sale } from "@/lib/types"

interface DashboardData {
  totalProducts: number
  totalCustomers: number
  totalSuppliers: number
  lowStockProducts: Product[]
  recentSales: Sale[]
  monthlyResult: number
  monthlyProfit: number
  monthlyExpenses: number
  cumulativeResult: number
  cumulativeProfit: number
  cumulativeExpenses: number
  annualRevenue: number
  selectedMonth: number
  selectedYear: number
  expensesByCategory: { categoria: string; total: number }[]
  fixedExpensesByCategory: { categoria: string; total: number }[]
}

export const dashboardApi = {
  getData: async (
    month?: number,
    year?: number,
    startDate?: string,
    endDate?: string,
  ): Promise<DashboardData> => {
    const params = new URLSearchParams()
    if (month) params.append('month', month.toString())
    if (year) params.append('year', year.toString())
    if (startDate) params.append('start_date', startDate)
    if (endDate) params.append('end_date', endDate)
    
    const url = params.toString() ? `/dashboard/?${params.toString()}` : "/dashboard/"
    const response = await apiClient.get<DashboardData>(url)
    return response.data
  },
}
