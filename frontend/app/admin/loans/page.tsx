// frontend/app/admin/loans/page.tsx
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Layout } from '../../../components/common/Layout';
import api from '../../../lib/axios';
import { useAuth } from '../../../hooks/useAuth';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Banknote,
  Landmark,
  Wallet,
  Calendar,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  Eye,
  X,
  Upload,
  Loader2,
  ExternalLink,
  TrendingUp,
  TrendingDown,
  Scale,
  ArrowRight,
  FileSignature,
  DollarSign,
  Plus,
  CreditCard,
  PieChart,
  Trash2,
  Sprout,
  Receipt,
  FileText,
  Building2,
  Sparkles,
  ArrowUpRight
} from 'lucide-react';
import { toast } from 'react-hot-toast';

const SERVER_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace('/api', '');

export default function LoansPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [loans, setLoans] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVO' | 'CANCELADO'>('ALL');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedLoanForSchedule, setSelectedLoanForSchedule] = useState<any | null>(null);
  const [selectedLoanForInvestments, setSelectedLoanForInvestments] = useState<any | null>(null);
  const [selectedInstallmentToPay, setSelectedInstallmentToPay] = useState<any | null>(null);
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);
  const [investmentToEdit, setInvestmentToEdit] = useState<any | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Create Loan Form States
  const [newEntityName, setNewEntityName] = useState('');
  const [newTotalAmount, setNewTotalAmount] = useState('');
  const [newInterestRate, setNewInterestRate] = useState('');
  const [newTotalToPay, setNewTotalToPay] = useState('');
  const [newInstallmentsCount, setNewInstallmentsCount] = useState<number>(12);
  const [newDisbursementDate, setNewDisbursementDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [newFirstDueDate, setNewFirstDueDate] = useState<string>(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  });
  const [newDestination, setNewDestination] = useState('');
  const [newDocumentUrl, setNewDocumentUrl] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [isSubmittingLoan, setIsSubmittingLoan] = useState(false);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);

  // Pay Installment Form States
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payMethod, setPayMethod] = useState<string>('TRANSFERENCIA');
  const [payOperationNum, setPayOperationNum] = useState<string>('');
  const [payVoucherUrl, setPayVoucherUrl] = useState<string>('');
  const [payNotes, setPayNotes] = useState<string>('');
  const [isUploadingVoucher, setIsUploadingVoucher] = useState(false);
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  // Investment Form States
  const [invTitle, setInvTitle] = useState('');
  const [invCategory, setInvCategory] = useState('MATERIA_PRIMA');
  const [invAmount, setInvAmount] = useState('');
  const [invExpectedReturn, setInvExpectedReturn] = useState('');
  const [invActualReturn, setInvActualReturn] = useState('');
  const [invDate, setInvDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [invStatus, setInvStatus] = useState('EN_CURSO');
  const [invNotes, setInvNotes] = useState('');
  const [invEvidenceUrl, setInvEvidenceUrl] = useState('');
  const [isSubmittingInvestment, setIsSubmittingInvestment] = useState(false);
  const [isUploadingInvEvidence, setIsUploadingInvEvidence] = useState(false);

  useEffect(() => {
    if (!authLoading && user && user.role !== 'ADMIN' && user.role !== 'CONTABILIDAD') {
      router.push('/');
    }
  }, [user, authLoading, router]);

  const fetchLoansData = async () => {
    try {
      setIsLoading(true);
      const [loansResp, statsResp] = await Promise.all([
        api.get('/loans'),
        api.get('/loans/stats')
      ]);
      setLoans(loansResp.data || []);
      setStats(statsResp.data || null);
    } catch (err) {
      console.error('Error al cargar préstamos:', err);
      toast.error('No se pudo cargar la información de préstamos');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLoansData();
  }, []);

  // Recalculate default totalToPay when net amount or interest rate changes
  useEffect(() => {
    const net = parseFloat(newTotalAmount) || 0;
    const rate = parseFloat(newInterestRate) || 0;
    if (net > 0 && !newTotalToPay) {
      if (rate > 0) {
        const calculated = Math.round((net * (1 + rate / 100)) * 100) / 100;
        setNewTotalToPay(calculated.toString());
      } else {
        setNewTotalToPay(net.toString());
      }
    }
  }, [newTotalAmount, newInterestRate]);

  // Upload handler helper
  const handleFileUpload = async (file: File, setUrl: (url: string) => void, setLoading: (l: boolean) => void) => {
    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('file', file);
      const resp = await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUrl(resp.data.url);
      toast.success('Comprobante subido exitosamente');
    } catch (err) {
      console.error('Error al subir archivo:', err);
      toast.error('Error al subir el archivo');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntityName.trim() || !newTotalAmount || Number(newTotalAmount) <= 0) {
      toast.error('Ingresa la entidad financiera y el monto del préstamo');
      return;
    }

    try {
      setIsSubmittingLoan(true);
      await api.post('/loans', {
        entityName: newEntityName.trim(),
        totalAmount: Number(newTotalAmount),
        interestRate: Number(newInterestRate) || 0,
        totalToPay: newTotalToPay ? Number(newTotalToPay) : Number(newTotalAmount),
        installmentsCount: Number(newInstallmentsCount) || 1,
        disbursementDate: newDisbursementDate,
        firstDueDate: newFirstDueDate,
        destination: newDestination.trim(),
        documentUrl: newDocumentUrl,
        notes: newNotes.trim(),
      });

      toast.success('Préstamo registrado exitosamente con su cronograma de cuotas');
      setShowCreateModal(false);
      resetCreateForm();
      fetchLoansData();
    } catch (err: any) {
      console.error('Error al registrar préstamo:', err);
      toast.error(err.response?.data?.message || 'Error al registrar el préstamo');
    } finally {
      setIsSubmittingLoan(false);
    }
  };

  const resetCreateForm = () => {
    setNewEntityName('');
    setNewTotalAmount('');
    setNewInterestRate('');
    setNewTotalToPay('');
    setNewInstallmentsCount(12);
    setNewDestination('');
    setNewDocumentUrl('');
    setNewNotes('');
  };

  const handleOpenPayInstallment = (installment: any) => {
    setSelectedInstallmentToPay(installment);
    setPayAmount(installment.amount.toString());
    setPayDate(new Date().toISOString().split('T')[0]);
    setPayMethod('TRANSFERENCIA');
    setPayOperationNum('');
    setPayVoucherUrl('');
    setPayNotes('');
  };

  const handleConfirmInstallmentPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoanForSchedule || !selectedInstallmentToPay) return;

    try {
      setIsSubmittingPay(true);
      await api.post(`/loans/${selectedLoanForSchedule.id}/installments/${selectedInstallmentToPay.id}/pay`, {
        paymentDate: payDate,
        amount: Number(payAmount) || selectedInstallmentToPay.amount,
        paymentMethod: payMethod,
        operationNumber: payOperationNum.trim(),
        voucherUrl: payVoucherUrl,
        notes: payNotes.trim(),
      });

      toast.success(`Cuota #${selectedInstallmentToPay.installmentNumber} registrada como PAGADA`);
      setSelectedInstallmentToPay(null);

      // Refresh loan details in modal and main list
      const updatedLoan = await api.get(`/loans/${selectedLoanForSchedule.id}`);
      setSelectedLoanForSchedule(updatedLoan.data);
      fetchLoansData();
    } catch (err: any) {
      console.error('Error al pagar cuota:', err);
      toast.error(err.response?.data?.message || 'Error al registrar el pago de la cuota');
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const handleSaveInvestment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoanForInvestments || !invTitle.trim() || !invAmount || Number(invAmount) <= 0) {
      toast.error('Ingresa el concepto y el monto invertido');
      return;
    }

    try {
      setIsSubmittingInvestment(true);
      if (investmentToEdit) {
        await api.patch(`/loans/${selectedLoanForInvestments.id}/investments/${investmentToEdit.id}`, {
          title: invTitle.trim(),
          category: invCategory,
          investedAmount: Number(invAmount),
          expectedReturn: Number(invExpectedReturn) || 0,
          actualReturn: Number(invActualReturn) || 0,
          investmentDate: invDate,
          status: invStatus,
          notes: invNotes.trim(),
          evidenceUrl: invEvidenceUrl,
        });
        toast.success('Inversión y rendimiento actualizados');
      } else {
        await api.post(`/loans/${selectedLoanForInvestments.id}/investments`, {
          title: invTitle.trim(),
          category: invCategory,
          investedAmount: Number(invAmount),
          expectedReturn: Number(invExpectedReturn) || 0,
          actualReturn: Number(invActualReturn) || 0,
          investmentDate: invDate,
          status: invStatus,
          notes: invNotes.trim(),
          evidenceUrl: invEvidenceUrl,
        });
        toast.success('Inversión registrada para este préstamo');
      }

      setShowInvestmentModal(false);
      resetInvestmentForm();

      // Refresh loan investments view
      const updatedLoan = await api.get(`/loans/${selectedLoanForInvestments.id}`);
      setSelectedLoanForInvestments(updatedLoan.data);
      fetchLoansData();
    } catch (err: any) {
      console.error('Error al guardar inversión:', err);
      toast.error(err.response?.data?.message || 'Error al guardar la inversión');
    } finally {
      setIsSubmittingInvestment(false);
    }
  };

  const resetInvestmentForm = () => {
    setInvestmentToEdit(null);
    setInvTitle('');
    setInvCategory('MATERIA_PRIMA');
    setInvAmount('');
    setInvExpectedReturn('');
    setInvActualReturn('');
    setInvDate(new Date().toISOString().split('T')[0]);
    setInvStatus('EN_CURSO');
    setInvNotes('');
    setInvEvidenceUrl('');
  };

  const handleOpenEditInvestment = (inv: any) => {
    setInvestmentToEdit(inv);
    setInvTitle(inv.title);
    setInvCategory(inv.category || 'MATERIA_PRIMA');
    setInvAmount(inv.investedAmount.toString());
    setInvExpectedReturn((inv.expectedReturn || 0).toString());
    setInvActualReturn((inv.actualReturn || 0).toString());
    setInvDate(new Date(inv.investmentDate).toISOString().split('T')[0]);
    setInvStatus(inv.status || 'EN_CURSO');
    setInvNotes(inv.notes || '');
    setInvEvidenceUrl(inv.evidenceUrl || '');
    setShowInvestmentModal(true);
  };

  const handleDeleteInvestment = async (investmentId: string) => {
    if (!selectedLoanForInvestments) return;
    if (!confirm('¿Estás seguro de eliminar este registro de inversión?')) return;

    try {
      await api.delete(`/loans/${selectedLoanForInvestments.id}/investments/${investmentId}`);
      toast.success('Inversión eliminada');
      const updatedLoan = await api.get(`/loans/${selectedLoanForInvestments.id}`);
      setSelectedLoanForInvestments(updatedLoan.data);
      fetchLoansData();
    } catch (err: any) {
      toast.error('Error al eliminar inversión');
    }
  };

  const handleDeleteLoan = async (loanId: string) => {
    if (!confirm('¿Estás seguro de eliminar este préstamo? Esta acción es irreversible.')) return;
    try {
      await api.delete(`/loans/${loanId}`);
      toast.success('Préstamo eliminado exitosamente');
      fetchLoansData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'No se pudo eliminar el préstamo');
    }
  };

  // Filtered Loans
  const filteredLoans = useMemo(() => {
    return loans.filter(l => {
      const matchStatus = statusFilter === 'ALL' || l.status === statusFilter;
      const term = searchTerm.toLowerCase();
      const matchSearch =
        l.code.toLowerCase().includes(term) ||
        l.entityName.toLowerCase().includes(term) ||
        (l.destination && l.destination.toLowerCase().includes(term));
      return matchStatus && matchSearch;
    });
  }, [loans, statusFilter, searchTerm]);

  return (
    <Layout>
      <div className="space-y-6 max-w-[1600px] mx-auto pb-16">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-3 bg-gradient-to-tr from-emerald-600 to-teal-500 rounded-2xl text-white shadow-md shadow-emerald-500/20">
                <Banknote className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-gray-900 tracking-tight">Préstamos y Financiamiento</h1>
                <p className="text-xs text-gray-400 font-medium mt-0.5">
                  Control de préstamos adquiridos por la empresa, cronograma de cuotas/letras e inversiones de capital para ver sus frutos.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/accounting"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition"
            >
              <Scale className="w-4 h-4 text-gray-600" />
              Ir a Contabilidad
            </Link>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              Nuevo Préstamo
            </button>
          </div>
        </div>

        {/* Global Financial KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Capital Prestado</span>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                <Landmark className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-gray-900 tracking-tight">
              S/. {(stats?.totalPrestado || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-emerald-600 font-bold mt-1 inline-block">
              Entrada neta a tesorería
            </span>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total a Devolver</span>
              <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                <FileSignature className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-blue-700 tracking-tight">
              S/. {(stats?.totalADevolver || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-gray-400 font-bold mt-1 inline-block">
              Capital + intereses
            </span>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total Pagado</span>
              <div className="p-2 bg-teal-50 text-teal-600 rounded-xl">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-teal-600 tracking-tight">
              S/. {(stats?.totalPagado || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-teal-600 font-bold mt-1 inline-block">
              {stats?.cuotasPagadasCount || 0} cuotas/letras pagadas
            </span>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Saldo Pendiente</span>
              <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-rose-600 tracking-tight">
              S/. {(stats?.totalPendiente || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-rose-500 font-bold mt-1 inline-block">
              {stats?.cuotasPendientesCount || 0} cuotas por vencer
            </span>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Capital Invertido</span>
              <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                <PieChart className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-amber-700 tracking-tight">
              S/. {(stats?.totalInvertido || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-amber-600 font-bold mt-1 inline-block">
              Destinado a compras y mejoras
            </span>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden bg-gradient-to-br from-white to-emerald-50/30">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Frutos Obtenidos</span>
              <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                <Sprout className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-emerald-700 tracking-tight">
              S/. {(stats?.totalRetornoReal || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-emerald-600 font-bold mt-1 inline-block">
              Ganancia neta: +S/. {(stats?.gananciaNetaInversiones || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por código, banco, entidad o destino..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            {(['ALL', 'ACTIVO', 'CANCELADO'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-4 py-2 rounded-2xl text-xs font-bold transition ${
                  statusFilter === st
                    ? 'bg-gray-900 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {st === 'ALL' ? 'Todos los Estados' : st === 'ACTIVO' ? 'Préstamos Activos' : 'Cancelados / Pagados'}
              </button>
            ))}
          </div>
        </div>

        {/* Loans Cards Grid */}
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mb-3" />
            <p className="text-xs font-bold text-gray-400">Cargando préstamos de la empresa...</p>
          </div>
        ) : filteredLoans.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
            <div className="w-16 h-16 mx-auto bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mb-4">
              <Landmark className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-gray-900 mb-1">No hay préstamos registrados</h3>
            <p className="text-xs text-gray-400 max-w-md mx-auto mb-6">
              Registra los préstamos bancarios o externos de la empresa para controlar su cronograma de cuotas, su entrada a contabilidad y sus inversiones.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              Registrar Primer Préstamo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredLoans.map((loan) => {
              const paidCount = (loan.installments || []).filter((i: any) => i.status === 'PAGADO').length;
              const totalCount = loan.installmentsCount || (loan.installments || []).length || 1;
              const progressPct = Math.round((loan.paidAmount / (loan.totalToPay || 1)) * 100);
              const totalInv = (loan.investments || []).reduce((acc: number, inv: any) => acc + (Number(inv.investedAmount) || 0), 0);
              const totalRet = (loan.investments || []).reduce((acc: number, inv: any) => acc + (Number(inv.actualReturn) || 0), 0);
              const availableToInvest = Math.max(0, Math.round((loan.totalAmount - totalInv) * 100) / 100);

              return (
                <div
                  key={loan.id}
                  className="bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-6">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-black text-gray-400">{loan.code}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              loan.status === 'ACTIVO'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {loan.status}
                          </span>
                        </div>
                        <h3 className="text-lg font-black text-gray-900 leading-tight">{loan.entityName}</h3>
                        <p className="text-[11px] text-gray-400 font-medium mt-0.5">
                          Desembolso: {new Date(loan.disbursementDate).toLocaleDateString('es-PE')}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Capital Neto</span>
                        <span className="text-xl font-black text-emerald-600">
                          S/. {loan.totalAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    {/* Destination / Purpose */}
                    {loan.destination && (
                      <div className="bg-gray-50/70 p-3 rounded-2xl border border-gray-100 text-xs text-gray-600 font-medium mb-4 flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">{loan.destination}</span>
                      </div>
                    )}

                    {/* Progress Bar of Payback */}
                    <div className="space-y-1.5 mb-5">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-gray-500">Amortización de Letras</span>
                        <span className="text-gray-900 font-black">
                          {paidCount} de {totalCount} cuotas ({progressPct}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, progressPct)}%` }}
                        />
                      </div>
                    </div>

                    {/* Financial details grid */}
                    <div className="grid grid-cols-2 gap-3 py-3 border-t border-b border-gray-100 text-xs mb-4">
                      <div>
                        <span className="text-gray-400 font-medium text-[11px] block">Total a Pagar</span>
                        <span className="font-bold text-gray-800">
                          S/. {loan.totalToPay.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-gray-400 font-medium text-[11px] block">Saldo Pendiente</span>
                        <span className="font-black text-rose-600">
                          S/. {loan.remainingAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                        </span>
                      </div>

                      <div>
                        <span className="text-gray-400 font-medium text-[11px] block">Capital Invertido</span>
                        <span className="font-bold text-amber-600">
                          S/. {totalInv.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-gray-400 font-medium text-[11px] block">Frutos / Retorno</span>
                        <span className="font-bold text-emerald-600">
                          S/. {totalRet.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom Actions */}
                  <div className="bg-gray-50/80 px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => setSelectedLoanForSchedule(loan)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-gray-200 hover:border-emerald-500 text-gray-700 hover:text-emerald-700 text-xs font-bold rounded-xl shadow-sm transition"
                    >
                      <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                      Cronograma / Pagar
                    </button>

                    <button
                      onClick={() => setSelectedLoanForInvestments(loan)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-gray-200 hover:border-amber-500 text-gray-700 hover:text-amber-700 text-xs font-bold rounded-xl shadow-sm transition"
                    >
                      <Sprout className="w-3.5 h-3.5 text-amber-500" />
                      Inversiones ({loan.investments?.length || 0})
                    </button>

                    {loan.documentUrl && (
                      <button
                        onClick={() => setPreviewImageUrl(loan.documentUrl.startsWith('http') ? loan.documentUrl : `${SERVER_URL}${loan.documentUrl}`)}
                        className="p-2 text-gray-400 hover:text-blue-600 bg-white border border-gray-200 rounded-xl transition"
                        title="Ver Contrato o Comprobante"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                    )}

                    {loan.paidAmount === 0 && (
                      <button
                        onClick={() => handleDeleteLoan(loan.id)}
                        className="p-2 text-gray-400 hover:text-rose-600 bg-white border border-gray-200 rounded-xl transition"
                        title="Eliminar Préstamo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* MODAL: REGISTRAR NUEVO PRÉSTAMO */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-100 shadow-2xl p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-2xl">
                    <Banknote className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-gray-900">Registrar Nuevo Préstamo</h3>
                    <p className="text-xs text-gray-400 font-medium">
                      El dinero ingresará a contabilidad y se generará el cronograma de cuotas/letras.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateLoan} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Entidad Financiera o Prestamista *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Banco BCP, BBVA, Interbank, Financiera Confianza, Particular..."
                      value={newEntityName}
                      onChange={(e) => setNewEntityName(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Monto Neto Desembolsado (S/.) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="Ej: 50000.00"
                      value={newTotalAmount}
                      onChange={(e) => setNewTotalAmount(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-black text-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                    <span className="text-[10px] text-gray-400 mt-1 block">Capital real ingresado a caja/banco</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Total a Devolver con Intereses (S/.) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="Ej: 55000.00"
                      value={newTotalToPay}
                      onChange={(e) => setNewTotalToPay(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-black text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <span className="text-[10px] text-gray-400 mt-1 block">Monto total de amortización</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Número de Cuotas / Letras *
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="120"
                      required
                      value={newInstallmentsCount}
                      onChange={(e) => setNewInstallmentsCount(parseInt(e.target.value) || 1)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                    {newTotalToPay && newInstallmentsCount > 0 && (
                      <span className="text-[10px] text-blue-600 font-bold mt-1 block">
                        Cuota aprox: S/. {(Number(newTotalToPay) / newInstallmentsCount).toFixed(2)} / mes
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Tasa de Interés Anual / Total (%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Ej: 10.5"
                      value={newInterestRate}
                      onChange={(e) => setNewInterestRate(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Fecha de Desembolso / Ingreso *
                    </label>
                    <input
                      type="date"
                      required
                      value={newDisbursementDate}
                      onChange={(e) => setNewDisbursementDate(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Vencimiento de la 1ra Cuota *
                    </label>
                    <input
                      type="date"
                      required
                      value={newFirstDueDate}
                      onChange={(e) => setNewFirstDueDate(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Destino / Motivo de la Inversión
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Inversión en tela para campaña navideña, compra de máquina bordadora..."
                      value={newDestination}
                      onChange={(e) => setNewDestination(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Contrato o Pagaré Adjunto (PDF o Foto)
                    </label>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-2xl cursor-pointer transition">
                        {isUploadingDoc ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                        {newDocumentUrl ? 'Cambiar Documento' : 'Subir Documento / Contrato'}
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileUpload(f, setNewDocumentUrl, setIsUploadingDoc);
                          }}
                        />
                      </label>
                      {newDocumentUrl && (
                        <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" /> Documento adjuntado
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Observaciones / Notas
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Condiciones bancarias, número de contrato, persona de contacto..."
                      value={newNotes}
                      onChange={(e) => setNewNotes(e.target.value)}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-bold rounded-2xl transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingLoan}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider rounded-2xl shadow-md shadow-emerald-600/20 transition disabled:opacity-50"
                  >
                    {isSubmittingLoan ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Guardar Préstamo
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: CRONOGRAMA DE CUOTAS Y PAGO DE LETRAS */}
        {selectedLoanForSchedule && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-gray-100 shadow-2xl p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-gray-400">{selectedLoanForSchedule.code}</span>
                    <h3 className="text-xl font-black text-gray-900">{selectedLoanForSchedule.entityName}</h3>
                  </div>
                  <p className="text-xs text-gray-400 font-medium mt-0.5">
                    Cronograma de cuotas / letras a pagar de este préstamo. Los pagos se reflejan en contabilidad.
                  </p>
                </div>
                <button
                  onClick={() => setSelectedLoanForSchedule(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Loan mini summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-100 text-xs">
                <div>
                  <span className="text-gray-400 font-medium block">Capital Desembolsado</span>
                  <span className="font-black text-emerald-600 text-sm">
                    S/. {selectedLoanForSchedule.totalAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-medium block">Total con Intereses</span>
                  <span className="font-bold text-gray-800 text-sm">
                    S/. {selectedLoanForSchedule.totalToPay.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-medium block">Total Amortizado</span>
                  <span className="font-bold text-teal-600 text-sm">
                    S/. {selectedLoanForSchedule.paidAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-medium block">Saldo Restante</span>
                  <span className="font-black text-rose-600 text-sm">
                    S/. {selectedLoanForSchedule.remainingAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Installments Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-gray-100 text-gray-400 uppercase tracking-wider text-[10px] font-black">
                      <th className="pb-3">Cuota / Letra</th>
                      <th className="pb-3">Vencimiento</th>
                      <th className="pb-3 text-right">Monto</th>
                      <th className="pb-3 text-center">Estado</th>
                      <th className="pb-3">Datos de Pago</th>
                      <th className="pb-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {(selectedLoanForSchedule.installments || []).map((inst: any) => {
                      const isPaid = inst.status === 'PAGADO';
                      return (
                        <tr key={inst.id} className="hover:bg-gray-50/50 transition">
                          <td className="py-3 font-bold text-gray-900">
                            Cuota #{inst.installmentNumber}
                          </td>
                          <td className="py-3 font-medium text-gray-600">
                            {new Date(inst.dueDate).toLocaleDateString('es-PE')}
                          </td>
                          <td className="py-3 text-right font-black text-gray-900">
                            S/. {inst.amount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                isPaid
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                              {inst.status}
                            </span>
                          </td>
                          <td className="py-3 text-[11px] text-gray-500">
                            {isPaid ? (
                              <div>
                                <span className="font-bold text-gray-700">
                                  {inst.paymentDate ? new Date(inst.paymentDate).toLocaleDateString('es-PE') : '-'}
                                </span>
                                {inst.operationNumber && (
                                  <span className="block text-[10px] text-gray-400">Op: {inst.operationNumber}</span>
                                )}
                                {inst.paymentMethod && (
                                  <span className="block text-[10px] text-gray-400">{inst.paymentMethod}</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-gray-300">Pendiente de abono</span>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {inst.voucherUrl && (
                                <button
                                  onClick={() => setPreviewImageUrl(inst.voucherUrl.startsWith('http') ? inst.voucherUrl : `${SERVER_URL}${inst.voucherUrl}`)}
                                  className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg text-xs"
                                  title="Ver Voucher"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!isPaid && (
                                <button
                                  onClick={() => handleOpenPayInstallment(inst)}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-[11px] transition"
                                >
                                  Pagar Letra
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUB-MODAL: REGISTRAR PAGO DE LETRA */}
        {selectedInstallmentToPay && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-md w-full border border-gray-100 shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-black text-gray-900">
                      Pagar Letra #{selectedInstallmentToPay.installmentNumber}
                    </h4>
                    <span className="text-xs text-gray-400 font-medium">
                      Vencimiento: {new Date(selectedInstallmentToPay.dueDate).toLocaleDateString('es-PE')}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedInstallmentToPay(null)}
                  className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmInstallmentPayment} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Monto de la Cuota (S/.) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-black text-emerald-600 text-sm focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">Fecha de Pago *</label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">Método de Pago</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                  >
                    <option value="TRANSFERENCIA">Transferencia Bancaria</option>
                    <option value="DEPOSITO">Depósito Bancario</option>
                    <option value="EFECTIVO">Efectivo / Caja</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">N° de Operación Bancaria</label>
                  <input
                    type="text"
                    placeholder="Ej: OP-984210"
                    value={payOperationNum}
                    onChange={(e) => setPayOperationNum(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">Voucher de Pago (Foto / PDF)</label>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl cursor-pointer">
                      {isUploadingVoucher ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      {payVoucherUrl ? 'Cambiar Voucher' : 'Subir Comprobante'}
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload(f, setPayVoucherUrl, setIsUploadingVoucher);
                        }}
                      />
                    </label>
                    {payVoucherUrl && (
                      <span className="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Subido
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">Notas / Observaciones</label>
                  <input
                    type="text"
                    placeholder="Detalles del abono..."
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                  />
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedInstallmentToPay(null)}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingPay}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-wider rounded-xl shadow-md transition disabled:opacity-50"
                  >
                    {isSubmittingPay ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Confirmar Pago'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: INVERSIONES DEL PRÉSTAMO ("VER SI DA FRUTOS") */}
        {selectedLoanForInvestments && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-gray-100 shadow-2xl p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-50 text-amber-600 rounded-2xl">
                    <Sprout className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-gray-900">
                      Inversiones del Préstamo ({selectedLoanForInvestments.code})
                    </h3>
                    <p className="text-xs text-gray-400 font-medium">
                      Registra en qué se invierte el capital prestado para monitorear si genera rendimientos ("dar frutos").
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      resetInvestmentForm();
                      setShowInvestmentModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-sm transition"
                  >
                    <Plus className="w-4 h-4" />
                    Nueva Inversión
                  </button>
                  <button
                    onClick={() => setSelectedLoanForInvestments(null)}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Investment balance summary */}
              {(() => {
                const totalInv = (selectedLoanForInvestments.investments || []).reduce((acc: number, inv: any) => acc + (Number(inv.investedAmount) || 0), 0);
                const totalRet = (selectedLoanForInvestments.investments || []).reduce((acc: number, inv: any) => acc + (Number(inv.actualReturn) || 0), 0);
                const available = Math.max(0, Math.round((selectedLoanForInvestments.totalAmount - totalInv) * 100) / 100);
                const netProfit = Math.round((totalRet - totalInv) * 100) / 100;

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gradient-to-r from-amber-50/50 to-orange-50/30 p-4 rounded-2xl border border-amber-200/60 text-xs">
                    <div>
                      <span className="text-gray-500 font-medium block">Capital del Préstamo</span>
                      <span className="font-black text-gray-900 text-sm">
                        S/. {selectedLoanForInvestments.totalAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 font-medium block">Total Invertido</span>
                      <span className="font-black text-amber-700 text-sm">
                        S/. {totalInv.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 font-medium block">Disponible para Invertir</span>
                      <span className="font-black text-emerald-600 text-sm">
                        S/. {available.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 font-medium block">Rendimiento Real (Frutos)</span>
                      <span className={`font-black text-sm ${netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        S/. {totalRet.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                        <span className="text-[10px] block font-bold">
                          {netProfit >= 0 ? `+S/. ${netProfit.toFixed(2)} (Rentable)` : `-S/. ${Math.abs(netProfit).toFixed(2)} (Recuperando)`}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Investments List */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-gray-400">
                  Historial de Inversiones Registradas
                </h4>

                {(selectedLoanForInvestments.investments || []).length === 0 ? (
                  <div className="text-center py-10 bg-gray-50 rounded-2xl border border-gray-100 text-xs text-gray-400">
                    Aún no has registrado inversiones con este préstamo. Presiona <strong>"Nueva Inversión"</strong> para comenzar a monitorear el destino del capital.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                    {selectedLoanForInvestments.investments.map((inv: any) => {
                      const net = (inv.actualReturn || 0) - inv.investedAmount;
                      const isProfit = net >= 0;

                      return (
                        <div key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-gray-50/50 transition">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gray-900 text-sm">{inv.title}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gray-100 text-gray-600">
                                {inv.category}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                  inv.status === 'RENTABLE'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : inv.status === 'RECUPERADO'
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {inv.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-gray-400">
                              Fecha: {new Date(inv.investmentDate).toLocaleDateString('es-PE')}
                              {inv.notes && ` • ${inv.notes}`}
                            </p>
                          </div>

                          <div className="flex items-center gap-6">
                            <div className="text-right">
                              <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider">Invertido</span>
                              <span className="font-black text-gray-800 text-xs">
                                S/. {inv.investedAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                              </span>
                            </div>

                            <div className="text-right">
                              <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider">Frutos / Retorno</span>
                              <span className={`font-black text-xs ${isProfit ? 'text-emerald-600' : 'text-amber-600'}`}>
                                S/. {(inv.actualReturn || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleOpenEditInvestment(inv)}
                                className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition"
                              >
                                Actualizar Frutos
                              </button>
                              <button
                                onClick={() => handleDeleteInvestment(inv.id)}
                                className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg transition"
                                title="Eliminar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SUB-MODAL: CREAR / EDITAR INVERSIÓN */}
        {showInvestmentModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-md w-full border border-gray-100 shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                    <Sprout className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-black text-gray-900">
                      {investmentToEdit ? 'Actualizar Inversión y Frutos' : 'Nueva Inversión de Préstamo'}
                    </h4>
                    <span className="text-xs text-gray-400 font-medium">
                      Control del destino del capital y sus retornos.
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setShowInvestmentModal(false)}
                  className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveInvestment} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Concepto / Destino de la Inversión *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Compra de lote de tela, Maquinaria de costura, Campaña..."
                    value={invTitle}
                    onChange={(e) => setInvTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-600 mb-1">Categoría</label>
                    <select
                      value={invCategory}
                      onChange={(e) => setInvCategory(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                    >
                      <option value="MATERIA_PRIMA">Materia Prima / Telas</option>
                      <option value="MAQUINARIA">Maquinaria / Equipos</option>
                      <option value="PRODUCCION">Producción / Talleres</option>
                      <option value="AVIOS">Avíos de Confección</option>
                      <option value="MARKETING">Marketing y Ventas</option>
                      <option value="OPERATIVO">Capital Operativo</option>
                      <option value="OTRO">Otro Destino</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-gray-600 mb-1">Monto Invertido (S/.) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="Ej: 15000.00"
                      value={invAmount}
                      onChange={(e) => setInvAmount(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-black text-amber-700 text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-600 mb-1">Retorno Esperado (S/.)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Ej: 20000.00"
                      value={invExpectedReturn}
                      onChange={(e) => setInvExpectedReturn(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-600 mb-1">Retorno Real Obtenido (S/.)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Ej: 22500.00"
                      value={invActualReturn}
                      onChange={(e) => setInvActualReturn(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-black text-emerald-600 text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-600 mb-1">Fecha de Inversión</label>
                    <input
                      type="date"
                      value={invDate}
                      onChange={(e) => setInvDate(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-600 mb-1">Estado</label>
                    <select
                      value={invStatus}
                      onChange={(e) => setInvStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold focus:outline-none"
                    >
                      <option value="EN_CURSO">En Curso / Produciendo</option>
                      <option value="RENTABLE">Rentable / Dio Frutos</option>
                      <option value="RECUPERADO">Capital Recuperado</option>
                      <option value="FINALIZADO">Finalizado</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">Notas / Detalles del Rendimiento</label>
                  <textarea
                    rows={2}
                    placeholder="Ventas generadas con este lote, prendas producidas..."
                    value={invNotes}
                    onChange={(e) => setInvNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:outline-none"
                  />
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowInvestmentModal(false)}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingInvestment}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-black uppercase tracking-wider rounded-xl shadow-md transition disabled:opacity-50"
                  >
                    {isSubmittingInvestment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Guardar Inversión'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* IMAGE / DOCUMENT PREVIEW MODAL */}
        {previewImageUrl && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-4 border border-gray-100 shadow-2xl relative">
              <button
                onClick={() => setPreviewImageUrl(null)}
                className="absolute top-4 right-4 p-2 bg-white/80 hover:bg-white rounded-full text-gray-600 hover:text-gray-900 shadow transition"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="mt-2 text-center">
                {previewImageUrl.endsWith('.pdf') ? (
                  <iframe src={previewImageUrl} className="w-full h-[70vh] rounded-2xl border" />
                ) : (
                  <img src={previewImageUrl} alt="Comprobante" className="max-h-[75vh] mx-auto rounded-2xl object-contain shadow-sm" />
                )}
                <div className="mt-4">
                  <a
                    href={previewImageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Abrir en pestaña nueva
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
