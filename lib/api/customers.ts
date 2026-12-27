import apiClient from "./client"
import type { Customer } from "@/lib/types"

export const customersApi = {
  getAll: async () => {
    const response = await apiClient.get<any>("/customers/")
    if (response.data && typeof response.data === 'object' && 'results' in response.data) {
      return response.data.results as Customer[]
    }
    return Array.isArray(response.data) ? response.data : []
  },

  getById: async (id: number) => {
    const response = await apiClient.get<Customer>(`/customers/${id}/`)
    return response.data
  },

  create: async (data: Partial<Customer> | FormData) => {
    const response = await apiClient.post<Customer>("/customers/", data, {
      headers: data instanceof FormData ? { "Content-Type": "multipart/form-data" } : {},
    })
    return response.data
  },

  update: async (id: number, data: Partial<Customer> | FormData) => {
    const response = await apiClient.put<Customer>(`/customers/${id}/`, data, {
      headers: data instanceof FormData ? { "Content-Type": "multipart/form-data" } : {},
    })
    return response.data
  },

  downloadLayout: async (id: number, filename?: string) => {
    const response = await apiClient.get(`/customers/${id}/download_layout/`, {
      responseType: "blob",
    })
    const blob = new Blob([response.data])
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.setAttribute("download", filename || `layout-cliente-${id}`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  },

  delete: async (id: number) => {
    await apiClient.delete(`/customers/${id}/`)
  },
}
