'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Layout } from '../../../components/common/Layout';
import { useAuth } from '../../../hooks/useAuth';
import api from '../../../lib/axios';
import toast from 'react-hot-toast';
import {
  Receipt,
  Plus,
  Search,
  Filter,
  Calendar,
  DollarSign,
  TrendingUp,
  Tag,
  CreditCard,
  FileText,
  Upload,
  Eye,
  Trash2,
  Edit2,
  X,
  CheckCircle,
  Loader2,
  FolderPlus,
  RefreshCw,
  Download,
  AlertCircle,
  Clock,
  Layers,
  ChevronRight,
  ExternalLink,
  Wallet
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ExpenseCategory {
  id: string;
  name: string;
  description?: string;
  color?: string;
  isActive: boolean;
  totalExpensesCount?: number;
  totalAmount?: number;
}

interface Expense {
  id: string;
  code: string;
  categoryId: string;
  amount: number;
  expenseDate: string;
  description: string;
  beneficiary?: string;
  paymentMethod: string;
  reference?: string;
  voucherUrl?: string;
  status: string;
  notes?: string;
  createdById?: string;
  createdAt: string;
  category: ExpenseCategory;
  createdBy?: {
    id: string;
    name: string;
    email: string;
  };
}

const PAYMENT_METHODS = [
  'EFECTIVO',
  'TRANSFERENCIA_BCP',
  'TRANSFERENCIA_BBVA',
  'TRANSFERENCIA_INTERBANK',
  'YAPE',
  'PLIN',
  'TARJETA',
  'CHEQUE',
  'OTRO',
];

const PRESET_COLORS = [
  '#3B82F6', // Blue
  '#8B5CF6', // Violet
  '#EC4899', // Pink
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#F97316', // Orange
  '#06B6D4', // Cyan
  '#EF4444', // Red
  '#6366F1', // Indigo
  '#64748B', // Slate
];

export default function ExpensesPage() {
  const { user } = useAuth();

  // Data states
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState<'ALL' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_YEAR' | 'CUSTOM'>('ALL');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [voucherPreviewUrl, setVoucherPreviewUrl] = useState<string>('');

  // Create Form State
  const [formData, setFormData] = useState({
    categoryId: '',
    amount: '',
    expenseDate: new Date().toISOString().split('T')[0],
    description: '',
    beneficiary: '',
    paymentMethod: 'EFECTIVO',
    reference: '',
    voucherUrl: '',
    notes: '',
  });
  const [isUploadingVoucher, setIsUploadingVoucher] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Form State
  const [editFormData, setEditFormData] = useState({
    id: '',
    categoryId: '',
    amount: '',
    expenseDate: '',
    description: '',
    beneficiary: '',
    paymentMethod: 'EFECTIVO',
    reference: '',
    voucherUrl: '',
    notes: '',
  });
  const [isEditing, setIsEditing] = useState(false);

  // Category Form State
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatColor, setNewCatColor] = useState('#3B82F6');
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);

  // Fetch all data
  const fetchData = async () => {
    try {
      setIsRefreshing(true);
      const [expRes, catRes, statsRes] = await Promise.all([
        api.get('/expenses').catch(() => ({ data: { expenses: [], totalAmount: 0 } })),
        api.get('/expenses/categories').catch(() => ({ data: [] })),
        api.get('/expenses/stats').catch(() => ({ data: null })),
      ]);

      setExpenses(expRes.data.expenses || []);
      setCategories(catRes.data || []);
      setStats(statsRes.data || null);
    } catch (err) {
      console.error('Error fetching expenses data:', err);
      toast.error('Error al cargar la información de gastos');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filtered expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter((exp) => {
      // Category filter
      if (selectedCategoryFilter && exp.categoryId !== selectedCategoryFilter) {
        return false;
      }

      // Payment method filter
      if (selectedPaymentFilter && exp.paymentMethod !== selectedPaymentFilter) {
        return false;
      }

      // Period filter
      if (periodFilter !== 'ALL') {
        const expDate = new Date(exp.expenseDate);
        const now = new Date();

        if (periodFilter === 'THIS_MONTH') {
          if (expDate.getMonth() !== now.getMonth() || expDate.getFullYear() !== now.getFullYear()) {
            return false;
          }
        } else if (periodFilter === 'LAST_MONTH') {
          const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
          const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
          if (expDate.getMonth() !== lastMonth || expDate.getFullYear() !== year) {
            return false;
          }
        } else if (periodFilter === 'THIS_YEAR') {
          if (expDate.getFullYear() !== now.getFullYear()) {
            return false;
          }
        } else if (periodFilter === 'CUSTOM') {
          if (customStartDate && new Date(exp.expenseDate) < new Date(customStartDate)) {
            return false;
          }
          if (customEndDate) {
            const end = new Date(customEndDate);
            end.setHours(23, 59, 59, 999);
            if (new Date(exp.expenseDate) > end) {
              return false;
            }
          }
        }
      }

      // Search term
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const matchCode = exp.code?.toLowerCase().includes(term);
        const matchDesc = exp.description?.toLowerCase().includes(term);
        const matchBene = exp.beneficiary?.toLowerCase().includes(term);
        const matchRef = exp.reference?.toLowerCase().includes(term);
        const matchCat = exp.category?.name?.toLowerCase().includes(term);
        return matchCode || matchDesc || matchBene || matchRef || matchCat;
      }

      return true;
    });
  }, [expenses, selectedCategoryFilter, selectedPaymentFilter, periodFilter, customStartDate, customEndDate, searchTerm]);

  // Total amount of currently filtered expenses
  const filteredTotal = useMemo(() => {
    return filteredExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  }, [filteredExpenses]);

  // Handle Voucher Upload
  const handleVoucherUpload = async (file: File, isEdit = false) => {
    try {
      setIsUploadingVoucher(true);
      const data = new FormData();
      data.append('file', file);

      const resp = await api.post('/uploads', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (isEdit) {
        setEditFormData((prev) => ({ ...prev, voucherUrl: resp.data.url }));
      } else {
        setFormData((prev) => ({ ...prev, voucherUrl: resp.data.url }));
      }

      toast.success('Comprobante subido exitosamente');
    } catch (err: any) {
      console.error('Error uploading voucher:', err);
      toast.error('Error al subir el comprobante');
    } finally {
      setIsUploadingVoucher(false);
    }
  };

  // Create Expense Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.categoryId) {
      toast.error('Selecciona una categoría');
      return;
    }
    if (!formData.amount || Number(formData.amount) <= 0) {
      toast.error('Ingresa un monto válido mayor a 0');
      return;
    }
    if (!formData.description.trim()) {
      toast.error('Ingresa el motivo o comentario del gasto');
      return;
    }

    try {
      setIsSubmitting(true);
      await api.post('/expenses', {
        ...formData,
        amount: parseFloat(formData.amount),
      });

      toast.success('Gasto registrado exitosamente');
      setShowCreateModal(false);
      setFormData({
        categoryId: '',
        amount: '',
        expenseDate: new Date().toISOString().split('T')[0],
        description: '',
        beneficiary: '',
        paymentMethod: 'EFECTIVO',
        reference: '',
        voucherUrl: '',
        notes: '',
      });
      fetchData();
    } catch (err: any) {
      console.error('Error creating expense:', err);
      toast.error(err.response?.data?.message || 'Error al registrar el gasto');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Edit Expense Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editFormData.id) return;
    if (!editFormData.amount || Number(editFormData.amount) <= 0) {
      toast.error('Ingresa un monto válido');
      return;
    }
    if (!editFormData.description.trim()) {
      toast.error('El motivo no puede estar vacío');
      return;
    }

    try {
      setIsEditing(true);
      await api.patch(`/expenses/${editFormData.id}`, {
        ...editFormData,
        amount: parseFloat(editFormData.amount),
      });

      toast.success('Gasto actualizado correctamente');
      setShowEditModal(false);
      fetchData();
    } catch (err: any) {
      console.error('Error updating expense:', err);
      toast.error(err.response?.data?.message || 'Error al actualizar el gasto');
    } finally {
      setIsEditing(false);
    }
  };

  // Delete Expense
  const handleDeleteExpense = async (id: string, code: string) => {
    if (!confirm(`¿Estás seguro de eliminar el registro de gasto ${code}?`)) return;

    try {
      await api.delete(`/expenses/${id}`);
      toast.success('Gasto eliminado');
      fetchData();
    } catch (err: any) {
      console.error('Error deleting expense:', err);
      toast.error(err.response?.data?.message || 'Error al eliminar el gasto');
    }
  };

  // Save Category Submit
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) {
      toast.error('Ingresa un nombre para la categoría');
      return;
    }

    try {
      setIsSavingCategory(true);
      if (editingCategory) {
        await api.patch(`/expenses/categories/${editingCategory.id}`, {
          name: newCatName.trim(),
          description: newCatDesc.trim(),
          color: newCatColor,
        });
        toast.success('Categoría actualizada');
      } else {
        await api.post('/expenses/categories', {
          name: newCatName.trim(),
          description: newCatDesc.trim(),
          color: newCatColor,
        });
        toast.success('Categoría creada exitosamente');
      }

      setNewCatName('');
      setNewCatDesc('');
      setNewCatColor('#3B82F6');
      setEditingCategory(null);
      fetchData();
    } catch (err: any) {
      console.error('Error saving category:', err);
      toast.error(err.response?.data?.message || 'Error al guardar la categoría');
    } finally {
      setIsSavingCategory(false);
    }
  };

  // Delete Category
  const handleDeleteCategory = async (id: string, name: string) => {
    if (!confirm(`¿Estás seguro de eliminar o desactivar la categoría "${name}"?`)) return;

    try {
      await api.delete(`/expenses/categories/${id}`);
      toast.success('Categoría procesada');
      fetchData();
    } catch (err: any) {
      console.error('Error deleting category:', err);
      toast.error(err.response?.data?.message || 'Error al eliminar la categoría');
    }
  };

  // Open Edit Modal
  const openEditModal = (exp: Expense) => {
    setEditFormData({
      id: exp.id,
      categoryId: exp.categoryId,
      amount: String(exp.amount),
      expenseDate: new Date(exp.expenseDate).toISOString().split('T')[0],
      description: exp.description || '',
      beneficiary: exp.beneficiary || '',
      paymentMethod: exp.paymentMethod || 'EFECTIVO',
      reference: exp.reference || '',
      voucherUrl: exp.voucherUrl || '',
      notes: exp.notes || '',
    });
    setShowEditModal(true);
  };

  // Export to CSV
  const exportToCSV = () => {
    if (filteredExpenses.length === 0) {
      toast.error('No hay datos para exportar');
      return;
    }

    const headers = ['Código', 'Fecha', 'Categoría', 'Motivo / Comentario', 'Beneficiario', 'Método Pago', 'Referencia', 'Monto S/.', 'Registrado Por'];
    const rows = filteredExpenses.map((e) => [
      e.code,
      new Date(e.expenseDate).toLocaleDateString('es-PE'),
      `"${e.category?.name || 'General'}"`,
      `"${e.description.replace(/"/g, '""')}"`,
      `"${(e.beneficiary || '').replace(/"/g, '""')}"`,
      e.paymentMethod,
      `"${e.reference || ''}"`,
      e.amount.toFixed(2),
      `"${e.createdBy?.name || ''}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Reporte_Gastos_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Reporte exportado en formato CSV');
  };

  return (
    <Layout>
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* TOP HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center text-white shadow-md shadow-rose-500/20">
              <Receipt className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-slate-800 tracking-tight">Gastos y Costos Operativos</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-600 border border-rose-200">
                  Administración
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 font-medium">
                Control y registro centralizado de todos los egresos, costos de operación y gastos de la empresa.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={fetchData}
              disabled={isRefreshing}
              className="p-2.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-2xl border border-slate-200 transition"
              title="Actualizar datos"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={() => setShowCategoryModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-2xl border border-slate-200 transition"
            >
              <Tag className="w-4 h-4 text-slate-500" />
              Categorías
            </button>

            <button
              onClick={exportToCSV}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-2xl border border-slate-200 transition"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Exportar
            </button>

            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-700 hover:to-rose-600 text-white text-xs font-bold rounded-2xl shadow-md shadow-rose-500/20 transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Registrar Gasto
            </button>
          </div>
        </div>

        {/* METRICS CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Acumulado */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Gastos Acumulados</span>
              <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-rose-600 tracking-tight">
                S/. {(stats?.totalAccumulated || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-[11px] text-slate-500 font-semibold mt-1">
                {stats?.totalCount || 0} registros en total
              </p>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-rose-500/5 rounded-full pointer-events-none" />
          </div>

          {/* Gastos Este Mes */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Gastos del Mes en Curso</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-800 tracking-tight">
                S/. {(stats?.currentMonthTotal || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-[11px] text-amber-600 font-semibold mt-1">
                {stats?.currentMonthCount || 0} gastos este mes
              </p>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-amber-500/5 rounded-full pointer-events-none" />
          </div>

          {/* Gastos de Hoy */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Gastos Registrados Hoy</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-800 tracking-tight">
                S/. {(stats?.todayTotal || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-[11px] text-blue-600 font-semibold mt-1">
                {stats?.todayCount || 0} operaciones de hoy
              </p>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-blue-500/5 rounded-full pointer-events-none" />
          </div>

          {/* Categoría Top */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Categoría con Mayor Gasto</span>
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-base font-black text-slate-800 truncate" title={stats?.topCategory?.categoryName || 'N/A'}>
                {stats?.topCategory?.categoryName || 'Sin datos'}
              </div>
              <p className="text-[11px] text-purple-600 font-bold mt-1">
                S/. {(stats?.topCategory?.total || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-purple-500/5 rounded-full pointer-events-none" />
          </div>
        </div>

        {/* FILTERS BAR */}
        <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="w-full md:w-80 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por motivo, código, beneficiario..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </div>

          <div className="w-full md:w-auto flex flex-wrap items-center gap-2">
            {/* Periodo */}
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as any)}
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-rose-500"
            >
              <option value="ALL">Todo el Historial</option>
              <option value="THIS_MONTH">Este Mes</option>
              <option value="LAST_MONTH">Mes Anterior</option>
              <option value="THIS_YEAR">Este Año</option>
              <option value="CUSTOM">Rango de Fechas</option>
            </select>

            {periodFilter === 'CUSTOM' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700"
                />
                <span className="text-xs text-slate-400">a</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700"
                />
              </div>
            )}

            {/* Categoría */}
            <select
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-rose-500 max-w-[180px]"
            >
              <option value="">Todas las Categorías</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Método de Pago */}
            <select
              value={selectedPaymentFilter}
              onChange={(e) => setSelectedPaymentFilter(e.target.value)}
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-rose-500"
            >
              <option value="">Todos los Métodos</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m.replace(/_/g, ' ')}
                </option>
              ))}
            </select>

            {(searchTerm || selectedCategoryFilter || selectedPaymentFilter || periodFilter !== 'ALL') && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategoryFilter('');
                  setSelectedPaymentFilter('');
                  setPeriodFilter('ALL');
                  setCustomStartDate('');
                  setCustomEndDate('');
                }}
                className="px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        {/* SUMMARY OF CURRENT FILTER */}
        <div className="flex items-center justify-between text-xs font-bold text-slate-600 px-2">
          <span>
            Mostrando {filteredExpenses.length} gastos filtrados
          </span>
          <div className="flex items-center gap-2">
            <span>Suma Filtrada:</span>
            <span className="text-base font-black text-rose-600">
              S/. {filteredTotal.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* EXPENSES TABLE / LIST */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mb-3 text-rose-500" />
              <p className="text-xs font-semibold">Cargando registros de gastos...</p>
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Receipt className="w-12 h-12 mb-3 text-slate-300" />
              <p className="text-sm font-bold text-slate-600">No se encontraron gastos</p>
              <p className="text-xs text-slate-400 mt-1">Registra nuevos gastos con el botón superior.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    <th className="py-4 px-5">Código / Fecha</th>
                    <th className="py-4 px-4">Categoría</th>
                    <th className="py-4 px-4">Motivo / Comentario</th>
                    <th className="py-4 px-4">Beneficiario / Ref.</th>
                    <th className="py-4 px-4">Método Pago</th>
                    <th className="py-4 px-4 text-right">Monto</th>
                    <th className="py-4 px-4 text-center">Voucher</th>
                    <th className="py-4 px-4">Registrado Por</th>
                    <th className="py-4 px-5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/60 transition group">
                      {/* Código / Fecha */}
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="font-black text-slate-800 block text-xs tracking-tight">
                          {exp.code}
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {new Date(exp.expenseDate).toLocaleDateString('es-PE', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </span>
                      </td>

                      {/* Categoría */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black tracking-tight uppercase"
                          style={{
                            backgroundColor: `${exp.category?.color || '#3B82F6'}15`,
                            color: exp.category?.color || '#3B82F6',
                            border: `1px solid ${exp.category?.color || '#3B82F6'}30`,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: exp.category?.color || '#3B82F6' }}
                          />
                          {exp.category?.name || 'General'}
                        </span>
                      </td>

                      {/* Motivo / Comentario */}
                      <td className="py-3.5 px-4 min-w-[200px] max-w-[340px]">
                        <p className="font-semibold text-slate-800 leading-relaxed text-xs break-words">
                          {exp.description}
                        </p>
                        {exp.notes && (
                          <p className="text-[10px] text-slate-400 italic mt-0.5 truncate" title={exp.notes}>
                            Nota: {exp.notes}
                          </p>
                        )}
                      </td>

                      {/* Beneficiario / Referencia */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-bold text-slate-700 block text-xs">
                          {exp.beneficiary || '—'}
                        </span>
                        {exp.reference && (
                          <span className="text-[10px] text-slate-400 font-medium block">
                            Ref: {exp.reference}
                          </span>
                        )}
                      </td>

                      {/* Método Pago */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-[10px] font-bold tracking-tight">
                          {exp.paymentMethod.replace(/_/g, ' ')}
                        </span>
                      </td>

                      {/* Monto */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="font-black text-rose-600 text-sm tracking-tight">
                          - S/. {exp.amount.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>

                      {/* Voucher */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {exp.voucherUrl ? (
                          <button
                            onClick={() => {
                              setVoucherPreviewUrl(exp.voucherUrl || '');
                              setShowVoucherModal(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl text-[10px] font-bold transition"
                            title="Ver Comprobante"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Ver
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-300 font-semibold">—</span>
                        )}
                      </td>

                      {/* Registrado Por */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="text-xs font-semibold text-slate-600">
                          {exp.createdBy?.name || 'Sistema'}
                        </span>
                      </td>

                      {/* Acciones */}
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEditModal(exp)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Editar gasto"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteExpense(exp.id, exp.code)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Eliminar gasto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          MODAL: REGISTRAR NUEVO GASTO
         ========================================================================= */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8"
            >
              <div className="p-6 bg-gradient-to-r from-rose-500 to-rose-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center">
                    <Receipt className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black tracking-tight">Registrar Nuevo Gasto</h2>
                    <p className="text-xs text-rose-100 font-medium">Ingresa el detalle y motivo del egreso</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
                {/* Categoría y Monto */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700">Categoría del Gasto *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateModal(false);
                          setShowCategoryModal(true);
                        }}
                        className="text-[10px] font-black text-rose-600 hover:underline"
                      >
                        + Nueva Categoría
                      </button>
                    </div>
                    <select
                      value={formData.categoryId}
                      onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    >
                      <option value="">-- Seleccionar Categoría --</option>
                      {categories
                        .filter((c) => c.isActive)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Monto del Gasto (S/.) *</label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-black text-xs text-slate-400">
                        S/.
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="0.00"
                        value={formData.amount}
                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                        required
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-black text-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Fecha y Método de Pago */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Fecha del Gasto *</label>
                    <input
                      type="date"
                      value={formData.expenseDate}
                      onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Método de Pago</label>
                    <select
                      value={formData.paymentMethod}
                      onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Comentario / Motivo */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Comentario / Motivo del Gasto *
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Escribe el motivo detallado: ¿Por qué se realizó este gasto?"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                {/* Beneficiario y Referencia */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Beneficiario / Proveedor</label>
                    <input
                      type="text"
                      placeholder="Ej: Luz del Sur, Grifo Repsol, Maestro"
                      value={formData.beneficiary}
                      onChange={(e) => setFormData({ ...formData, beneficiary: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">N° Operación / Boleta / Factura</label>
                    <input
                      type="text"
                      placeholder="Ej: OP-948271 o B001-0021"
                      value={formData.reference}
                      onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    />
                  </div>
                </div>

                {/* Voucher / Comprobante Upload */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Comprobante / Voucher (Opcional)
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-2xl border border-slate-200 cursor-pointer transition">
                      {isUploadingVoucher ? <Loader2 className="w-4 h-4 animate-spin text-rose-500" /> : <Upload className="w-4 h-4 text-slate-500" />}
                      {formData.voucherUrl ? 'Cambiar Comprobante' : 'Subir Archivo (Foto / PDF)'}
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleVoucherUpload(file, false);
                        }}
                        className="hidden"
                      />
                    </label>

                    {formData.voucherUrl && (
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                        <CheckCircle className="w-4 h-4" />
                        <span>Comprobante listo</span>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, voucherUrl: '' })}
                          className="text-slate-400 hover:text-rose-600 ml-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-2xl transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || isUploadingVoucher}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-700 hover:to-rose-600 text-white text-xs font-bold rounded-2xl shadow-md shadow-rose-500/20 transition disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    Guardar Gasto
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MODAL: EDITAR GASTO
         ========================================================================= */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8"
            >
              <div className="p-6 bg-slate-800 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                    <Edit2 className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black tracking-tight">Editar Gasto</h2>
                    <p className="text-xs text-slate-300 font-medium">Modifica los datos del registro</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Categoría *</label>
                    <select
                      value={editFormData.categoryId}
                      onChange={(e) => setEditFormData({ ...editFormData, categoryId: e.target.value })}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Monto (S/.) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={editFormData.amount}
                      onChange={(e) => setEditFormData({ ...editFormData, amount: e.target.value })}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-black text-rose-600 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Fecha del Gasto *</label>
                    <input
                      type="date"
                      value={editFormData.expenseDate}
                      onChange={(e) => setEditFormData({ ...editFormData, expenseDate: e.target.value })}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Método de Pago</label>
                    <select
                      value={editFormData.paymentMethod}
                      onChange={(e) => setEditFormData({ ...editFormData, paymentMethod: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Motivo / Comentario *</label>
                  <textarea
                    rows={2}
                    value={editFormData.description}
                    onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Beneficiario</label>
                    <input
                      type="text"
                      value={editFormData.beneficiary}
                      onChange={(e) => setEditFormData({ ...editFormData, beneficiary: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Referencia / Boleta</label>
                    <input
                      type="text"
                      value={editFormData.reference}
                      onChange={(e) => setEditFormData({ ...editFormData, reference: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Comprobante</label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-2xl border border-slate-200 cursor-pointer transition">
                      {isUploadingVoucher ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {editFormData.voucherUrl ? 'Cambiar Archivo' : 'Subir Archivo'}
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleVoucherUpload(file, true);
                        }}
                        className="hidden"
                      />
                    </label>

                    {editFormData.voucherUrl && (
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                        <CheckCircle className="w-4 h-4" />
                        <span>Adjunto</span>
                        <button
                          type="button"
                          onClick={() => setEditFormData({ ...editFormData, voucherUrl: '' })}
                          className="text-slate-400 hover:text-rose-600 ml-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-2xl transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isEditing || isUploadingVoucher}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-2xl transition disabled:opacity-50"
                  >
                    {isEditing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    Actualizar Cambios
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MODAL: GESTIONAR CATEGORÍAS
         ========================================================================= */}
      <AnimatePresence>
        {showCategoryModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8"
            >
              <div className="p-6 bg-slate-800 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                    <Tag className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black tracking-tight">Categorías de Gastos</h2>
                    <p className="text-xs text-slate-300 font-medium">Crea y administra los tipos de costos</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCategoryModal(false)}
                  className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* Formulario Crear/Editar Categoría */}
                <form onSubmit={handleSaveCategory} className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-slate-700 tracking-wider">
                      {editingCategory ? 'Editar Categoría' : 'Agregar Nueva Categoría'}
                    </h3>
                    {editingCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(null);
                          setNewCatName('');
                          setNewCatDesc('');
                          setNewCatColor('#3B82F6');
                        }}
                        className="text-[10px] font-bold text-rose-600 hover:underline"
                      >
                        Cancelar Edición
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Nombre de Categoría *</label>
                      <input
                        type="text"
                        placeholder="Ej: Mantenimiento, Viáticos..."
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        required
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Color Distintivo</label>
                      <div className="flex items-center gap-1.5">
                        {PRESET_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNewCatColor(c)}
                            className={`w-6 h-6 rounded-full transition transform ${newCatColor === c ? 'scale-125 ring-2 ring-slate-400' : 'hover:scale-110'}`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Descripción (Opcional)</label>
                    <input
                      type="text"
                      placeholder="Breve nota sobre qué gastos abarca esta categoría"
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={isSavingCategory}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition disabled:opacity-50"
                    >
                      {isSavingCategory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      {editingCategory ? 'Guardar Cambios' : 'Crear Categoría'}
                    </button>
                  </div>
                </form>

                {/* Lista de Categorías Existentes */}
                <div>
                  <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider mb-2">
                    Categorías Registradas ({categories.length})
                  </h4>
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                    {categories.map((cat) => (
                      <div key={cat.id} className="p-3 flex items-center justify-between hover:bg-slate-50 transition">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: cat.color || '#3B82F6' }}
                          />
                          <div>
                            <span className="text-xs font-bold text-slate-800 block">{cat.name}</span>
                            {cat.description && (
                              <span className="text-[10px] text-slate-400 block">{cat.description}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="text-xs font-black text-rose-600 block">
                              S/. {(cat.totalAmount || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                            </span>
                            <span className="text-[10px] text-slate-400 font-semibold block">
                              {cat.totalExpensesCount || 0} gastos
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                setEditingCategory(cat);
                                setNewCatName(cat.name);
                                setNewCatDesc(cat.description || '');
                                setNewCatColor(cat.color || '#3B82F6');
                              }}
                              className="p-1 text-slate-400 hover:text-blue-600 rounded-lg transition"
                              title="Editar categoría"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteCategory(cat.id, cat.name)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-lg transition"
                              title="Eliminar o desactivar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MODAL: VER COMPROBANTE / VOUCHER
         ========================================================================= */}
      <AnimatePresence>
        {showVoucherModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
            >
              <div className="p-4 bg-slate-800 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-rose-400" />
                  <span className="text-xs font-bold">Comprobante de Gasto</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={voucherPreviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition"
                    title="Abrir en pestaña nueva"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => setShowVoucherModal(false)}
                    className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 flex items-center justify-center max-h-[75vh] overflow-auto bg-slate-900/5">
                {voucherPreviewUrl.toLowerCase().endsWith('.pdf') ? (
                  <iframe src={voucherPreviewUrl} className="w-full h-[65vh] rounded-xl border border-slate-200" />
                ) : (
                  <img
                    src={voucherPreviewUrl}
                    alt="Comprobante de Gasto"
                    className="max-h-[70vh] object-contain rounded-xl shadow-sm mx-auto"
                  />
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Layout>
  );
}
