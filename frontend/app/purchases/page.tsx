// frontend/app/purchases/page.tsx
'use client';

import { useState, useEffect, useMemo, Fragment, useRef } from 'react';
import { Layout } from '../../components/common/Layout';
import { useAuth } from '../../hooks/useAuth';
import api from '../../lib/axios';
import { getImageUrl } from '../../lib/imageUrl';
import {
    ShoppingBag,
    Plus,
    FileText,
    Calendar,
    Package,
    X,
    PlusCircle,
    Eye,
    Edit2,
    Trash2,
    Clock,
    User as UserIcon,
    Box,
    Truck,
    Settings,
    Droplets,
    AlertTriangle,
    CheckCircle,
    XCircle,
    Info,
    Download,
    FileSpreadsheet,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Wrench,
    Briefcase,
    Building2,
    Search,
    Upload,
    CreditCard,
    Paperclip,
    ExternalLink,
    Loader2,
    Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const PAYMENT_METHODS = [
    { id: 'EFECTIVO', label: 'Efectivo' },
    { id: 'TRANSFERENCIA', label: 'Transferencia' },
    { id: 'LETRAS', label: 'Letras' },
    { id: 'YAPE_PLIN', label: 'Yape / Plin' },
    { id: 'TARJETA', label: 'Tarjeta' },
    { id: 'CREDITO', label: 'Crédito / Por Pagar' },
    { id: 'CHEQUE', label: 'Cheque' },
    { id: 'OTRO', label: 'Otro' },
];

const getPaymentMethodLabel = (method?: string) => {
    if (!method) return 'Sin especificar';
    const found = PAYMENT_METHODS.find(m => m.id === method.toUpperCase());
    return found ? found.label : method.replace(/_/g, ' ');
};

const CATEGORIES = [
    { id: 'Materiales', label: 'Materiales', icon: Box, color: 'bg-blue-100 text-blue-700', unitHint: 'Metros' },
    { id: 'Avios', label: 'Avios', icon: Truck, color: 'bg-amber-100 text-amber-700', unitHint: 'Unidades' },
    { id: 'Maquinaria', label: 'Maquinaria', icon: Settings, color: 'bg-purple-100 text-purple-700', unitHint: 'Unidades' },
    { id: 'Productos Químicos', label: 'Productos Químicos', icon: Droplets, color: 'bg-teal-100 text-teal-700', unitHint: 'Litros' },
    { id: 'Servicio', label: 'Servicio / Mano de Obra', icon: Wrench, color: 'bg-indigo-100 text-indigo-700', unitHint: 'Servicio' },
];

function parsePrice(val: any): number {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (!val || typeof val !== 'string') return 0;
    const str = val.trim();
    if (!str) return 0;
    const clean = str.replace(/[^0-9.,]/g, '');
    if (!clean) return 0;

    const hasComma = clean.includes(',');
    const hasDot = clean.includes('.');

    if (hasComma && hasDot) {
        const lastComma = clean.lastIndexOf(',');
        const lastDot = clean.lastIndexOf('.');
        if (lastDot > lastComma) {
            const parsed = parseFloat(clean.replace(/,/g, ''));
            return isNaN(parsed) ? 0 : parsed;
        } else {
            const parsed = parseFloat(clean.replace(/\./g, '').replace(',', '.'));
            return isNaN(parsed) ? 0 : parsed;
        }
    }

    if (hasComma) {
        const parts = clean.split(',');
        if (parts.length > 2) {
            const decimals = parts.pop() || '';
            const integers = parts.join('');
            const parsed = parseFloat(decimals ? `${integers}.${decimals}` : integers);
            return isNaN(parsed) ? 0 : parsed;
        } else if (parts.length === 2) {
            const parsed = parseFloat(clean.replace(',', '.'));
            return isNaN(parsed) ? 0 : parsed;
        }
    }

    if (hasDot) {
        const parts = clean.split('.');
        if (parts.length > 2) {
            const decimals = parts.pop() || '';
            const integers = parts.join('');
            const parsed = parseFloat(decimals ? `${integers}.${decimals}` : integers);
            return isNaN(parsed) ? 0 : parsed;
        } else if (parts.length === 2) {
            const parsed = parseFloat(clean);
            return isNaN(parsed) ? 0 : parsed;
        }
    }

    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
}

const emptyItem = { name: '', description: '', category: 'Materiales', unit: 'Metros', quantity: 1, price: '' };
const ITEMS_PER_PAGE = 10;

export default function PurchasesPage() {
    const { user } = useAuth();
    const [allRecords, setAllRecords] = useState<any[]>([]);
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [moduleType, setModuleType] = useState<'PURCHASE' | 'SERVICE'>('PURCHASE');
    const [statusFilter, setStatusFilter] = useState<'EN_CALIDAD' | 'RECIBIDO_EN_PROCESO' | 'RECIBIDO' | 'RECHAZADO'>('EN_CALIDAD');
    const [serviceUsageFilter, setServiceUsageFilter] = useState<'ALL' | 'AVAILABLE' | 'USED'>('ALL');

    // Search & Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [paymentMethodFilter, setPaymentMethodFilter] = useState('');
    const [dateFilter, setDateFilter] = useState('');

    // Counts for services
    const allServices = useMemo(() => allRecords.filter(r => r.type === 'SERVICE'), [allRecords]);
    const availableServicesCount = useMemo(() => allServices.filter(r => r.status !== 'UTILIZADO' && !r.isUsed).length, [allServices]);
    const usedServicesCount = useMemo(() => allServices.filter(r => r.status === 'UTILIZADO' || r.isUsed).length, [allServices]);

    // Filter by type, status/service usage, and search/filters
    const purchases = useMemo(() => {
        let filtered = allRecords.filter(r => (r.type || 'PURCHASE') === moduleType);
        const hasSearchText = searchQuery.trim().length > 0;
        if (moduleType === 'PURCHASE') {
            if (!hasSearchText) {
                filtered = filtered.filter(r => r.status === statusFilter);
            }
        } else {
            if (!hasSearchText) {
                if (serviceUsageFilter === 'AVAILABLE') {
                    filtered = filtered.filter(r => r.status !== 'UTILIZADO' && !r.isUsed);
                } else if (serviceUsageFilter === 'USED') {
                    filtered = filtered.filter(r => r.status === 'UTILIZADO' || r.isUsed);
                }
            }
        }

        if (categoryFilter) {
            filtered = filtered.filter(p =>
                (p.items || []).some((it: any) => (it.category || '').toLowerCase() === categoryFilter.toLowerCase())
            );
        }

        if (paymentMethodFilter) {
            filtered = filtered.filter(p =>
                (p.paymentMethod || '').toUpperCase() === paymentMethodFilter.toUpperCase()
            );
        }

        if (dateFilter) {
            filtered = filtered.filter(p => {
                if (!p.createdAt) return false;
                const d = new Date(p.createdAt);
                const localIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                return localIso === dateFilter;
            });
        }

        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            filtered = filtered.filter(p => {
                const invoiceMatch = (p.invoiceNumber || '').toLowerCase().includes(q);
                const opMatch = (p.op || '').toLowerCase().includes(q);
                const supplierNameMatch = (p.supplier?.name || '').toLowerCase().includes(q);
                const supplierDocMatch = (p.supplier?.documentNumber || '').toLowerCase().includes(q);
                const userMatch = (p.user?.name || '').toLowerCase().includes(q);
                const notesMatch = (p.notes || '').toLowerCase().includes(q);
                const paymentMatch =
                    (p.paymentMethod || '').toLowerCase().includes(q) ||
                    getPaymentMethodLabel(p.paymentMethod).toLowerCase().includes(q);
                const d = p.createdAt ? new Date(p.createdAt) : null;
                const dateStrPe = d ? d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }).toLowerCase() : '';
                const dateStrIso = d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
                const dateMatch = dateStrPe.includes(q) || dateStrIso.includes(q);
                const itemMatch = (p.items || []).some((it: any) =>
                    (it.name || '').toLowerCase().includes(q) ||
                    (it.description || '').toLowerCase().includes(q) ||
                    (it.category || '').toLowerCase().includes(q) ||
                    (it.unit || '').toLowerCase().includes(q)
                );

                return invoiceMatch || opMatch || supplierNameMatch || supplierDocMatch || userMatch || notesMatch || paymentMatch || dateMatch || itemMatch;
            });
        }

        return filtered;
    }, [allRecords, moduleType, statusFilter, serviceUsageFilter, searchQuery, categoryFilter, paymentMethodFilter, dateFilter]);

    // Toast
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
    const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const totalPages = Math.ceil(purchases.length / ITEMS_PER_PAGE);
    const paginatedPurchases = useMemo(() => {
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        return purchases.slice(start, start + ITEMS_PER_PAGE);
    }, [purchases, currentPage]);

    // Modals
    const [showFormModal, setShowFormModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [selectedPurchase, setSelectedPurchase] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Form
    const [formData, setFormData] = useState({
        invoiceNumber: '',
        op: '',
        supplierId: '',
        notes: '',
        paymentMethod: '',
        invoiceFileUrl: '',
        items: [{ ...emptyItem }] as any[]
    });

    // Searchable Supplier Combobox state
    const [supplierSearch, setSupplierSearch] = useState('');
    const [isSupplierDropdownOpen, setIsSupplierDropdownOpen] = useState(false);
    const supplierDropdownRef = useRef<HTMLDivElement>(null);

    // Upload & Preview states
    const [isUploadingInvoice, setIsUploadingInvoice] = useState(false);
    const [isUploadingDetailInvoice, setIsUploadingDetailInvoice] = useState(false);
    const [isUpdatingDetailPayment, setIsUpdatingDetailPayment] = useState(false);
    const [previewFileUrl, setPreviewFileUrl] = useState<string | null>(null);

    const filteredSuppliers = useMemo(() => {
        const q = supplierSearch.trim().toLowerCase();
        if (!q) return suppliers;
        return suppliers.filter(s =>
            (s.name || '').toLowerCase().includes(q) ||
            (s.documentNumber || '').toLowerCase().includes(q)
        );
    }, [suppliers, supplierSearch]);

    const selectedSupplierObj = useMemo(() => {
        if (!formData.supplierId) return null;
        return suppliers.find(s => s.id === formData.supplierId) || null;
    }, [suppliers, formData.supplierId]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (supplierDropdownRef.current && !supplierDropdownRef.current.contains(event.target as Node)) {
                setIsSupplierDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => { fetchPurchases(); fetchSuppliers(); }, []);

    const fetchSuppliers = async () => {
        try {
            const resp = await api.get('/suppliers');
            setSuppliers(resp.data.data.filter((s: any) => s.isActive) || []);
        } catch (error) {
            console.error('Error fetching suppliers:', error);
        }
    };

    const fetchPurchases = async () => {
        try {
            const resp = await api.get('/purchases');
            setAllRecords(resp.data.data || []);
        } catch (error) {
            console.error('Error fetching purchases:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const resetForm = () => {
        const firstItem = moduleType === 'SERVICE'
            ? { ...emptyItem, category: 'Servicio', unit: 'Servicio' }
            : { ...emptyItem };
        setFormData({
            invoiceNumber: '',
            op: '',
            supplierId: '',
            notes: '',
            paymentMethod: '',
            invoiceFileUrl: '',
            items: [firstItem]
        });
        setSupplierSearch('');
        setIsSupplierDropdownOpen(false);
        setEditingId(null);
    };

    const openNewPurchase = () => { resetForm(); setShowFormModal(true); };
    const openEditPurchase = (p: any) => {
        setEditingId(p.id);
        setFormData({
            invoiceNumber: p.invoiceNumber || '',
            op: p.op || '',
            supplierId: p.supplierId || '',
            notes: p.notes || '',
            paymentMethod: p.paymentMethod || '',
            invoiceFileUrl: p.invoiceFileUrl || '',
            items: p.items.map((item: any) => ({
                name: item.name,
                description: item.description || '',
                category: item.category,
                unit: item.unit || '',
                quantity: item.quantity,
                price: item.price
            }))
        });
        const sup = suppliers.find(s => s.id === p.supplierId) || p.supplier;
        setSupplierSearch(sup ? `${sup.name} (${sup.documentNumber})` : '');
        setIsSupplierDropdownOpen(false);
        setShowFormModal(true);
    };
    const openDetails = (p: any) => { setSelectedPurchase(p); setShowDetailModal(true); };
    const openDelete = (id: string) => { setDeletingId(id); setShowDeleteModal(true); };

    const handleUploadInvoiceFile = async (file: File, target: 'form' | 'detail') => {
        try {
            if (target === 'form') setIsUploadingInvoice(true);
            else setIsUploadingDetailInvoice(true);

            const uploadData = new FormData();
            uploadData.append('file', file);
            const resp = await api.post('/uploads', uploadData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            const uploadedUrl = resp.data?.url;
            if (!uploadedUrl) throw new Error('No se recibió URL del archivo');

            if (target === 'form') {
                setFormData(prev => ({ ...prev, invoiceFileUrl: uploadedUrl }));
                showToast('Factura / PDF subido correctamente', 'success');
            } else if (selectedPurchase) {
                const patchResp = await api.patch(`/purchases/${selectedPurchase.id}/attachment`, {
                    invoiceFileUrl: uploadedUrl
                });
                if (patchResp.data?.success && patchResp.data?.data) {
                    const updatedPurchase = patchResp.data.data;
                    setSelectedPurchase(updatedPurchase);
                    setAllRecords(prev => prev.map(r => r.id === updatedPurchase.id ? updatedPurchase : r));
                    showToast('Factura PDF adjuntada a la compra', 'success');
                } else {
                    showToast(patchResp.data?.message || 'Error al guardar la factura', 'error');
                }
            }
        } catch (error: any) {
            console.error('Error uploading invoice PDF:', error);
            showToast(error.response?.data?.message || 'Error al subir el archivo PDF', 'error');
        } finally {
            if (target === 'form') setIsUploadingInvoice(false);
            else setIsUploadingDetailInvoice(false);
        }
    };

    const handleUpdateDetailPaymentMethod = async (newMethod: string) => {
        if (!selectedPurchase) return;
        try {
            setIsUpdatingDetailPayment(true);
            const patchResp = await api.patch(`/purchases/${selectedPurchase.id}/attachment`, {
                paymentMethod: newMethod
            });
            if (patchResp.data?.success && patchResp.data?.data) {
                const updatedPurchase = patchResp.data.data;
                setSelectedPurchase(updatedPurchase);
                setAllRecords(prev => prev.map(r => r.id === updatedPurchase.id ? updatedPurchase : r));
                showToast('Método de pago actualizado', 'success');
            } else {
                showToast(patchResp.data?.message || 'Error al actualizar método de pago', 'error');
            }
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Error al actualizar método de pago', 'error');
        } finally {
            setIsUpdatingDetailPayment(false);
        }
    };

    const addItem = () => {
        const newItem = moduleType === 'SERVICE'
            ? { ...emptyItem, category: 'Servicio', unit: 'Servicio' }
            : { ...emptyItem };
        setFormData({ ...formData, items: [...formData.items, newItem] });
    };
    const removeItem = (idx: number) => { if (formData.items.length <= 1) return; const n = [...formData.items]; n.splice(idx, 1); setFormData({ ...formData, items: n }); };
    const updateItem = (idx: number, field: string, value: any) => {
        const n = [...formData.items]; n[idx] = { ...n[idx], [field]: value };
        if (field === 'category') { const cat = CATEGORIES.find(c => c.id === value); if (cat) n[idx].unit = cat.unitHint; }
        setFormData({ ...formData, items: n });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (formData.items.length === 0 || !formData.items[0].name) return showToast('Completa al menos un ítem', 'error');

        const sanitizedItems = formData.items.map(it => ({
            ...it,
            quantity: parseFloat(it.quantity) || 0,
            price: parsePrice(it.price)
        }));

        const payload = {
            ...formData,
            items: sanitizedItems,
            type: moduleType
        };

        try {
            const response = editingId ? await api.put(`/purchases/${editingId}`, payload) : await api.post('/purchases', payload);
            if (response.data.success) {
                showToast(editingId ? 'Registro actualizado' : 'Registro exitoso', 'success');
                setShowFormModal(false); resetForm(); fetchPurchases();
            } else { showToast('Error: ' + response.data.message, 'error'); }
        } catch (error: any) { showToast(error.response?.data?.message || 'Error al procesar', 'error'); }
    };

    const handleDelete = async () => {
        if (!deletingId) return;
        try {
            const resp = await api.delete(`/purchases/${deletingId}`);
            if (resp.data.success) { showToast('Registro eliminado', 'success'); setShowDeleteModal(false); setDeletingId(null); fetchPurchases(); }
            else { showToast('Error: ' + resp.data.message, 'error'); }
        } catch (error: any) { showToast(error.response?.data?.message || 'Error al eliminar', 'error'); }
    };

    // ========== EXPORT PDF ==========
    const exportPDF = async () => {
        try {
            const jsPDFModule = await import('jspdf');
            const jsPDF = jsPDFModule.default;
            const { default: autoTable } = await import('jspdf-autotable') as any;

            const doc = new jsPDF('landscape', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const title = moduleType === 'PURCHASE' ? 'REPORTE DE COMPRAS' : 'REPORTE DE SERVICIOS';

            // Header
            doc.setFillColor(moduleType === 'PURCHASE' ? 16 : 79, moduleType === 'PURCHASE' ? 185 : 70, moduleType === 'PURCHASE' ? 129 : 229);
            doc.rect(0, 0, pageWidth, 28, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(18);
            doc.setFont('helvetica', 'bold');
            doc.text(title, 14, 14);
            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            doc.text(`Generado: ${new Date().toLocaleDateString('es-PE')} ${new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`, 14, 22);
            doc.text(`Total de registros: ${purchases.length}`, pageWidth - 60, 14);
            const totalGeneral = purchases.reduce((s, p) => s + p.totalAmount, 0);
            doc.text(`Monto total: S/ ${totalGeneral.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, pageWidth - 60, 22);

            // Summary table
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(11);
            doc.setFont('helvetica', 'bold');
            doc.text('Resumen General', 14, 36);

            autoTable(doc, {
                startY: 40,
                head: [['Nro', 'Factura/Ref', 'OP', 'Fecha', 'Hora', 'Registrado por', 'Ítems', 'Total (S/)']],
                body: purchases.map((p, i) => {
                    const d = new Date(p.createdAt);
                    return [
                        i + 1,
                        p.invoiceNumber || 'Sin Ref.',
                        p.op || '-',
                        d.toLocaleDateString('es-PE'),
                        d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
                        p.user?.name || '-',
                        p.items.map((it: any) => it.name).join(', '),
                        `S/ ${p.totalAmount.toFixed(2)}`
                    ];
                }),
                theme: 'grid',
                headStyles: { fillColor: moduleType === 'PURCHASE' ? [16, 185, 129] : [79, 70, 229], textColor: 255, fontStyle: 'bold', fontSize: 8 },
                bodyStyles: { fontSize: 8 },
                alternateRowStyles: { fillColor: [245, 245, 245] },
                foot: [['', '', '', '', '', '', 'TOTAL:', `S/ ${totalGeneral.toFixed(2)}`]],
                footStyles: { fillColor: moduleType === 'PURCHASE' ? [16, 185, 129] : [79, 70, 229], textColor: 255, fontStyle: 'bold', fontSize: 9 },
                margin: { left: 14, right: 14 },
            });

            doc.save(`Reporte_${moduleType}_${new Date().toISOString().split('T')[0]}.pdf`);
            showToast('PDF exportado correctamente', 'success');
        } catch (error) {
            console.error('Error al exportar PDF:', error);
            showToast('Error al generar el PDF', 'error');
        }
    };

    // ========== EXPORT EXCEL ==========
    const exportExcel = async () => {
        const XLSX = await import('xlsx');
        const sheetName = moduleType === 'PURCHASE' ? 'Reporte de Compras' : 'Reporte de Servicios';

        // Sheet 1: Summary
        const summaryData = purchases.map((p, i) => {
            const d = new Date(p.createdAt);
            return {
                'Nro': i + 1,
                'Factura/Ref': p.invoiceNumber || 'Sin Ref.',
                'OP': p.op || '-',
                'Fecha': d.toLocaleDateString('es-PE'),
                'Hora': d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
                'Registrado por': p.user?.name || '-',
                'Productos/Servicios': p.items.map((it: any) => it.name).join(', '),
                'Total (S/)': p.totalAmount
            };
        });
        const totalGeneral = purchases.reduce((s, p) => s + p.totalAmount, 0);
        summaryData.push({ 'Nro': '' as any, 'Factura/Ref': '', 'OP': '', 'Fecha': '', 'Hora': '', 'Registrado por': '', 'Productos/Servicios': 'TOTAL:' as any, 'Total (S/)': totalGeneral });

        const wb = XLSX.utils.book_new();
        const ws1 = XLSX.utils.json_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(wb, ws1, sheetName);
        XLSX.writeFile(wb, `Reporte_${moduleType}_${new Date().toISOString().split('T')[0]}.xlsx`);
        showToast('Excel exportado correctamente', 'success');
    };

    const getCategoryBadge = (category: string) => {
        const cat = CATEGORIES.find(c => c.id === category);
        const Icon = cat?.icon || Package;
        const colorClass = cat?.color || 'bg-gray-100 text-gray-600';
        return (
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${colorClass}`}>
                <Icon className="w-3 h-3" />{category}
            </span>
        );
    };

    const fmtDate = (s: string) => new Date(s).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const fmtTime = (s: string) => new Date(s).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });

    return (
        <Layout>
            {/* TOAST */}
            <AnimatePresence>
                {toast && (
                    <motion.div initial={{ opacity: 0, y: -40, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: -40, x: '-50%' }}
                        className={`fixed top-6 left-1/2 z-[100] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 min-w-[320px] border ${toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : toast.type === 'error' ? 'bg-red-50 border-red-200 text-red-800'
                                : 'bg-blue-50 border-blue-200 text-blue-800'
                            }`}>
                        {toast.type === 'success' && <CheckCircle className="w-6 h-6 text-emerald-500 flex-shrink-0" />}
                        {toast.type === 'error' && <XCircle className="w-6 h-6 text-red-500 flex-shrink-0" />}
                        {toast.type === 'info' && <Info className="w-6 h-6 text-blue-500 flex-shrink-0" />}
                        <p className="font-semibold text-sm flex-1">{toast.message}</p>
                        <button onClick={() => setToast(null)} className="p-1 hover:bg-white/50 rounded-lg transition flex-shrink-0"><X className="w-4 h-4" /></button>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Header */}
            <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">{moduleType === 'PURCHASE' ? 'Registro de Compras' : 'Registro de Servicios'}</h1>
                    <p className="text-gray-500 mt-1">Gestión de adquisiciones · {purchases.length} registros</p>
                </div>

                {/* Module Switcher */}
                <div className="flex flex-col gap-4">
                    <div className="bg-gray-100 p-1.5 rounded-2xl flex items-center shadow-inner self-start">
                        <button
                            onClick={() => { setModuleType('PURCHASE'); setCurrentPage(1); }}
                            className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${moduleType === 'PURCHASE' ? 'bg-white text-emerald-600 shadow-md' : 'text-gray-500 hover:bg-white/50'}`}
                        >
                            <ShoppingBag className="w-4 h-4" /> Compras
                        </button>
                        <button
                            onClick={() => { setModuleType('SERVICE'); setCurrentPage(1); }}
                            className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${moduleType === 'SERVICE' ? 'bg-white text-indigo-600 shadow-md' : 'text-gray-500 hover:bg-white/50'}`}
                        >
                            <Briefcase className="w-4 h-4" /> Servicios
                        </button>
                    </div>

                    {moduleType === 'PURCHASE' ? (
                        <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-xl self-start overflow-x-auto max-w-full no-scrollbar">
                            <button
                                onClick={() => { setStatusFilter('EN_CALIDAD'); setCurrentPage(1); }}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${statusFilter === 'EN_CALIDAD' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-gray-400 hover:bg-white hover:text-blue-500'}`}
                            >
                                <Truck className="w-3 h-3 inline mr-1.5" /> Enviadas
                            </button>
                            <button
                                onClick={() => { setStatusFilter('RECIBIDO_EN_PROCESO'); setCurrentPage(1); }}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${statusFilter === 'RECIBIDO_EN_PROCESO' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20' : 'text-gray-400 hover:bg-white hover:text-orange-500'}`}
                            >
                                <Clock className="w-3 h-3 inline mr-1.5" /> En Revisión
                            </button>
                            <button
                                onClick={() => { setStatusFilter('RECIBIDO'); setCurrentPage(1); }}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${statusFilter === 'RECIBIDO' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-gray-400 hover:bg-white hover:text-emerald-500'}`}
                            >
                                <CheckCircle className="w-3 h-3 inline mr-1.5" /> Registradas
                            </button>
                            <button
                                onClick={() => { setStatusFilter('RECHAZADO'); setCurrentPage(1); }}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${statusFilter === 'RECHAZADO' ? 'bg-red-600 text-white shadow-lg shadow-red-600/20' : 'text-gray-400 hover:bg-white hover:text-red-500'}`}
                            >
                                <XCircle className="w-3 h-3 inline mr-1.5" /> Rechazadas
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-xl self-start overflow-x-auto max-w-full no-scrollbar">
                            <button
                                onClick={() => { setServiceUsageFilter('ALL'); setCurrentPage(1); }}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${serviceUsageFilter === 'ALL' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-gray-400 hover:bg-white hover:text-indigo-600'}`}
                            >
                                <Briefcase className="w-3 h-3 inline mr-1.5" /> Todos ({allServices.length})
                            </button>
                            <button
                                onClick={() => { setServiceUsageFilter('AVAILABLE'); setCurrentPage(1); }}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${serviceUsageFilter === 'AVAILABLE' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-gray-400 hover:bg-white hover:text-emerald-600'}`}
                            >
                                <CheckCircle className="w-3 h-3 inline mr-1.5" /> Por Usar / Disponibles ({availableServicesCount})
                            </button>
                            <button
                                onClick={() => { setServiceUsageFilter('USED'); setCurrentPage(1); }}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${serviceUsageFilter === 'USED' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/20' : 'text-gray-400 hover:bg-white hover:text-purple-600'}`}
                            >
                                <Clock className="w-3 h-3 inline mr-1.5" /> Usados en Auditoría ({usedServicesCount})
                            </button>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                    {/* Export buttons */}
                    {purchases.length > 0 && (
                        <>
                            <button onClick={exportPDF}
                                className="flex items-center gap-2 px-4 py-2.5 bg-red-50 text-red-700 rounded-xl text-sm font-bold hover:bg-red-100 border border-red-100 transition active:scale-95">
                                <Download className="w-4 h-4" /> PDF
                            </button>
                            <button onClick={exportExcel}
                                className="flex items-center gap-2 px-4 py-2.5 bg-green-50 text-green-700 rounded-xl text-sm font-bold hover:bg-green-100 border border-green-100 transition active:scale-95">
                                <FileSpreadsheet className="w-4 h-4" /> Excel
                            </button>
                        </>
                    )}
                    <button onClick={openNewPurchase}
                        className={`flex items-center gap-2 text-white px-6 py-2.5 rounded-xl font-semibold transition shadow-lg active:scale-95 ${moduleType === 'PURCHASE' ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20' : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20'}`}>
                        <Plus className="w-5 h-5" /> {moduleType === 'PURCHASE' ? 'Nueva Compra' : 'Nuevo Servicio'}
                    </button>
                </div>
            </div>

            {/* SEARCH & FILTERS BAR */}
            <div className="mb-5 bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                <div className="relative flex-1">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                        placeholder="Buscar por nro. factura, proveedor, RUC, fecha, OP, tipo, producto o responsable..."
                        className="w-full pl-10 pr-9 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-800 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => { setSearchQuery(''); setCurrentPage(1); }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-0.5"
                            title="Limpiar búsqueda"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <select
                        value={categoryFilter}
                        onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); }}
                        className="px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-emerald-500 outline-none transition"
                        title="Filtrar por tipo / categoría"
                    >
                        <option value="">Todos los tipos</option>
                        {CATEGORIES.map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.label}</option>
                        ))}
                    </select>

                    <select
                        value={paymentMethodFilter}
                        onChange={(e) => { setPaymentMethodFilter(e.target.value); setCurrentPage(1); }}
                        className="px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-emerald-500 outline-none transition"
                        title="Filtrar por método de pago"
                    >
                        <option value="">Todos los pagos</option>
                        {PAYMENT_METHODS.map(pm => (
                            <option key={pm.id} value={pm.id}>{pm.label}</option>
                        ))}
                    </select>

                    <input
                        type="date"
                        value={dateFilter}
                        onChange={(e) => { setDateFilter(e.target.value); setCurrentPage(1); }}
                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:bg-white focus:border-emerald-500 outline-none transition"
                        title="Filtrar por fecha exacta"
                    />

                    {(searchQuery || categoryFilter || paymentMethodFilter || dateFilter) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setCategoryFilter('');
                                setPaymentMethodFilter('');
                                setDateFilter('');
                                setCurrentPage(1);
                            }}
                            className="px-3 py-2 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition flex items-center gap-1"
                        >
                            <X className="w-3.5 h-3.5" /> Limpiar
                        </button>
                    )}
                </div>
            </div>

            {/* TABLE */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {isLoading ? (
                    <div className="p-8 space-y-4">{[1, 2, 3].map(i => <div key={i} className="h-16 bg-gray-100 animate-pulse rounded-xl" />)}</div>
                ) : purchases.length === 0 ? (
                    <div className="text-center py-20">
                        <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                        <h3 className="text-xl font-bold text-gray-900 mb-1">No hay {moduleType === 'PURCHASE' ? 'compras' : 'servicios'} registrados</h3>
                        <p className="text-gray-500 mb-6">{moduleType === 'PURCHASE' ? 'Registra materiales, maquinaria o insumos' : 'Registra cortes, reparaciones o mano de obra'}</p>
                        <button onClick={openNewPurchase} className={`px-6 py-3 text-white rounded-xl font-semibold transition ${moduleType === 'PURCHASE' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
                            Registrar primer {moduleType === 'PURCHASE' ? 'compra' : 'servicio'}
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-100">
                                        <th className="text-left px-6 py-4 text-[11px] uppercase font-black text-gray-400 tracking-wider">Nro</th>
                                        <th className="text-left px-6 py-4 text-[11px] uppercase font-black text-gray-400 tracking-wider">{moduleType === 'PURCHASE' ? 'Factura' : 'Referencia'}</th>
                                        <th className="text-left px-6 py-4 text-[11px] uppercase font-black text-gray-400 tracking-wider">OP</th>
                                        <th className="text-left px-6 py-4 text-[11px] uppercase font-black text-gray-400 tracking-wider">Fecha / Hora</th>
                                        <th className="text-left px-6 py-4 text-[11px] uppercase font-black text-gray-400 tracking-wider">
                                            {moduleType === 'PURCHASE' ? 'Productos' : 'Servicios'}
                                        </th>
                                        <th className="text-left px-6 py-4 text-[11px] uppercase font-black text-gray-400 tracking-wider">Estado</th>
                                        <th className="text-right px-6 py-4 text-[11px] uppercase font-black text-gray-400 tracking-wider">Total</th>
                                        <th className="text-center px-6 py-4 text-[11px] uppercase font-black text-gray-400 tracking-wider">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {paginatedPurchases.map((p, idx) => (
                                        <motion.tr key={p.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}
                                            className="hover:bg-gray-50/50 transition-colors group">
                                            <td className="px-6 py-4 text-sm text-gray-500 font-mono">{(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}</td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${moduleType === 'PURCHASE' ? 'bg-emerald-50 text-emerald-600' : 'bg-indigo-50 text-indigo-600'}`}>
                                                        {moduleType === 'PURCHASE' ? <FileText className="w-4 h-4" /> : <Briefcase className="w-4 h-4" />}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="font-bold text-gray-900 text-sm">{p.invoiceNumber || <span className="text-gray-400 italic font-normal">Sin Nro.</span>}</span>
                                                            {p.invoiceFileUrl && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPreviewFileUrl(p.invoiceFileUrl)}
                                                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 text-[10px] font-black transition"
                                                                    title="Ver factura PDF adjunta"
                                                                >
                                                                    <Paperclip className="w-2.5 h-2.5" /> PDF
                                                                </button>
                                                            )}
                                                        </div>
                                                        {p.supplier?.name && (
                                                            <span className="text-[11px] text-gray-500 font-medium block truncate max-w-[180px]" title={p.supplier.name}>
                                                                {p.supplier.name}
                                                            </span>
                                                        )}
                                                        {p.paymentMethod && (
                                                            <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                                                                <CreditCard className="w-2.5 h-2.5" /> {getPaymentMethodLabel(p.paymentMethod)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="font-mono font-semibold text-gray-700">{p.op || '-'}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-sm font-medium text-gray-900">{fmtDate(p.createdAt)}</div>
                                                <div className="text-xs text-gray-400 flex items-center gap-1 mt-0.5"><Clock className="w-3 h-3" />{fmtTime(p.createdAt)}</div>
                                            </td>
                                            <td className="px-6 py-4 max-w-[200px]">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-bold text-gray-900 truncate" title={p.items.map((i: any) => i.name).join(', ')}>
                                                        {p.items[0]?.name || '-'}
                                                        {p.items.length > 1 && <span className="text-xs text-emerald-600 font-normal ml-1">... y {p.items.length - 1} más</span>}
                                                    </span>
                                                    <span className="text-[10px] text-gray-400 uppercase font-medium mt-0.5">
                                                        {p.items.length} {p.items.length !== 1 ? 'registros' : 'registro'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {moduleType === 'SERVICE' ? (
                                                    p.isUsed || p.status === 'UTILIZADO' ? (
                                                        <div>
                                                            <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-700 inline-flex items-center gap-1">
                                                                <CheckCircle className="w-3 h-3" /> Utilizado
                                                            </span>
                                                            <span className="text-[11px] text-gray-700 font-bold block mt-1">
                                                                OP: {p.usageInfo?.usedInOp || p.op || '-'} {p.usageInfo?.usedProcess ? `· ${p.usageInfo.usedProcess}` : ''}
                                                            </span>
                                                            <span className="text-[10px] text-gray-400 block font-medium">
                                                                {p.usageInfo?.usedAt ? `${fmtDate(p.usageInfo.usedAt)} ${fmtTime(p.usageInfo.usedAt)}` : fmtDate(p.updatedAt)}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div>
                                                            <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 inline-flex items-center gap-1">
                                                                <CheckCircle className="w-3 h-3" /> Por Usar / Disponible
                                                            </span>
                                                            <span className="text-[10px] text-gray-400 block mt-1 font-medium">
                                                                Listo para auditoría UDP
                                                            </span>
                                                        </div>
                                                    )
                                                ) : (
                                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${p.status === 'RECIBIDO' ? 'bg-emerald-100 text-emerald-700' :
                                                        p.status === 'RECHAZADO' ? 'bg-red-100 text-red-700' :
                                                            'bg-blue-100 text-blue-700'
                                                        }`}>
                                                        {p.status === 'EN_CALIDAD' ? 'En Calidad' : p.status}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className={`text-lg font-black ${moduleType === 'PURCHASE' ? 'text-gray-900' : 'text-indigo-900'}`}>S/ {p.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-center gap-1">
                                                    <button onClick={() => openDetails(p)} className="p-2 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-600 transition" title="Ver detalles"><Eye className="w-4 h-4" /></button>
                                                    {((p.status === 'EN_CALIDAD') || (moduleType === 'SERVICE' && !p.isUsed && p.status !== 'UTILIZADO')) && (
                                                        <>
                                                            <button onClick={() => openEditPurchase(p)} className="p-2 rounded-lg hover:bg-amber-50 text-gray-400 hover:text-amber-600 transition" title="Editar"><Edit2 className="w-4 h-4" /></button>
                                                            <button onClick={() => openDelete(p.id)} className="p-2 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 transition" title="Eliminar"><Trash2 className="w-4 h-4" /></button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </motion.tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* PAGINATION */}
                        {totalPages > 1 && (
                            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between bg-gray-50/50">
                                <p className="text-sm text-gray-500">
                                    Mostrando <span className="font-bold text-gray-700">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> - <span className="font-bold text-gray-700">{Math.min(currentPage * ITEMS_PER_PAGE, purchases.length)}</span> de <span className="font-bold text-gray-700">{purchases.length}</span> registros
                                </p>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1}
                                        className="p-2 rounded-lg hover:bg-white text-gray-400 hover:text-gray-700 transition disabled:opacity-30 disabled:cursor-not-allowed"><ChevronsLeft className="w-4 h-4" /></button>
                                    <button onClick={() => setCurrentPage(currentPage - 1)} disabled={currentPage === 1}
                                        className="p-2 rounded-lg hover:bg-white text-gray-400 hover:text-gray-700 transition disabled:opacity-30 disabled:cursor-not-allowed"><ChevronLeft className="w-4 h-4" /></button>

                                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                                        .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                                        .reduce((acc: (number | string)[], p, i, arr) => {
                                            if (i > 0 && typeof arr[i - 1] === 'number' && (p as number) - (arr[i - 1] as number) > 1) acc.push('...');
                                            acc.push(p);
                                            return acc;
                                        }, [])
                                        .map((p, i) =>
                                            typeof p === 'string' ? (
                                                <span key={`dots-${i}`} className="px-2 text-gray-400">…</span>
                                            ) : (
                                                <button key={p} onClick={() => setCurrentPage(p as number)}
                                                    className={`w-9 h-9 rounded-lg text-sm font-bold transition ${currentPage === p ? (moduleType === 'PURCHASE' ? 'bg-emerald-600 text-white shadow-md' : 'bg-indigo-600 text-white shadow-md') : 'hover:bg-white text-gray-600'}`}>
                                                    {p}
                                                </button>
                                            )
                                        )}

                                    <button onClick={() => setCurrentPage(currentPage + 1)} disabled={currentPage === totalPages}
                                        className="p-2 rounded-lg hover:bg-white text-gray-400 hover:text-gray-700 transition disabled:opacity-30 disabled:cursor-not-allowed"><ChevronRight className="w-4 h-4" /></button>
                                    <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages}
                                        className="p-2 rounded-lg hover:bg-white text-gray-400 hover:text-gray-700 transition disabled:opacity-30 disabled:cursor-not-allowed"><ChevronsRight className="w-4 h-4" /></button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* ===== MODAL DETALLES ===== */}
            <AnimatePresence>
                {showDetailModal && selectedPurchase && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowDetailModal(false)} />
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                            <div className={`p-6 border-b border-gray-100 flex justify-between items-start ${moduleType === 'PURCHASE' ? 'bg-emerald-50/30' : 'bg-indigo-50/30'}`}>
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-900">Detalle de {moduleType === 'PURCHASE' ? 'Compra' : 'Servicio'}</h2>
                                    <p className={`text-sm font-medium mt-1 ${moduleType === 'PURCHASE' ? 'text-emerald-600' : 'text-indigo-600'}`}>
                                        {selectedPurchase.invoiceNumber ? `Ref: ${selectedPurchase.invoiceNumber}` : 'Sin referencia'}
                                        {selectedPurchase.op && ` • OP: ${selectedPurchase.op}`}
                                    </p>
                                </div>
                                <button onClick={() => setShowDetailModal(false)} className="p-2 hover:bg-white rounded-full transition"><X className="w-5 h-5 text-gray-400" /></button>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="bg-gray-50 p-4 rounded-xl">
                                        <p className="text-[10px] uppercase font-black text-gray-400 mb-1">Fecha</p>
                                        <p className="font-bold text-gray-900 flex items-center gap-1.5"><Calendar className="w-4 h-4 text-gray-400" />{fmtDate(selectedPurchase.createdAt)}</p>
                                    </div>
                                    <div className="bg-gray-50 p-4 rounded-xl">
                                        <p className="text-[10px] uppercase font-black text-gray-400 mb-1">Hora</p>
                                        <p className="font-bold text-gray-900 flex items-center gap-1.5"><Clock className="w-4 h-4 text-gray-400" />{fmtTime(selectedPurchase.createdAt)}</p>
                                    </div>
                                    <div className="bg-gray-50 p-4 rounded-xl">
                                        <p className="text-[10px] uppercase font-black text-gray-400 mb-1">Registrado por</p>
                                        <p className="font-bold text-gray-900 flex items-center gap-1.5"><UserIcon className="w-4 h-4 text-gray-400" />{selectedPurchase.user?.name}</p>
                                    </div>
                                    <div className={`${moduleType === 'PURCHASE' ? 'bg-emerald-50' : 'bg-indigo-50'} p-4 rounded-xl`}>
                                        <p className={`text-[10px] uppercase font-black mb-1 ${moduleType === 'PURCHASE' ? 'text-emerald-500' : 'text-indigo-500'}`}>Total</p>
                                        <p className={`font-black text-xl ${moduleType === 'PURCHASE' ? 'text-emerald-700' : 'text-indigo-700'}`}>S/ {selectedPurchase.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                                    </div>
                                </div>
                                {(selectedPurchase.notes || selectedPurchase.supplier) && (
                                    <div className="bg-yellow-50 border border-yellow-100 p-4 rounded-xl">
                                        <p className="text-[10px] uppercase font-black text-yellow-500 mb-1">Notas / Proveedor</p>
                                        {selectedPurchase.supplier && (
                                            <p className="text-sm font-bold text-yellow-900 mb-1 flex items-center gap-1">
                                                <Building2 className="w-4 h-4" /> {selectedPurchase.supplier.name} <span className="text-xs text-yellow-700 font-normal">({selectedPurchase.supplier.documentNumber})</span>
                                            </p>
                                        )}
                                        {selectedPurchase.notes && <p className="text-sm text-yellow-800 italic">{selectedPurchase.notes}</p>}
                                    </div>
                                )}

                                {/* MÉTODO DE PAGO Y FACTURA PDF DEL PROVEEDOR */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Método de Pago */}
                                    <div className="bg-slate-50 border border-slate-200/80 p-4 rounded-2xl flex flex-col justify-between gap-2">
                                        <div className="flex items-center justify-between">
                                            <p className="text-[10px] uppercase font-black text-slate-400 tracking-wider flex items-center gap-1.5">
                                                <CreditCard className="w-3.5 h-3.5 text-slate-500" /> Método de Pago
                                            </p>
                                            {isUpdatingDetailPayment && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={selectedPurchase.paymentMethod || ''}
                                                disabled={isUpdatingDetailPayment}
                                                onChange={(e) => handleUpdateDetailPaymentMethod(e.target.value)}
                                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:border-emerald-500 outline-none transition"
                                            >
                                                <option value="">-- Sin especificar --</option>
                                                {PAYMENT_METHODS.map(pm => (
                                                    <option key={pm.id} value={pm.id}>{pm.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    {/* Factura PDF del Proveedor */}
                                    <div className="bg-blue-50/50 border border-blue-200/70 p-4 rounded-2xl flex flex-col justify-between gap-2.5">
                                        <div className="flex items-center justify-between">
                                            <p className="text-[10px] uppercase font-black text-blue-600 tracking-wider flex items-center gap-1.5">
                                                <Paperclip className="w-3.5 h-3.5" /> Factura / Comprobante Proveedor (PDF)
                                            </p>
                                            {selectedPurchase.invoiceFileUrl && (
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
                                                    Adjunta
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            {selectedPurchase.invoiceFileUrl ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewFileUrl(selectedPurchase.invoiceFileUrl)}
                                                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" /> Ver Factura
                                                    </button>
                                                    <a
                                                        href={getImageUrl(selectedPurchase.invoiceFileUrl)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" /> Abrir
                                                    </a>
                                                </>
                                            ) : (
                                                <span className="text-xs text-slate-500 font-medium">Sin archivo PDF subido aún</span>
                                            )}

                                            <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold cursor-pointer transition">
                                                {isUploadingDetailInvoice ? (
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                                                ) : (
                                                    <Upload className="w-3.5 h-3.5 text-emerald-600" />
                                                )}
                                                {selectedPurchase.invoiceFileUrl ? 'Cambiar PDF' : 'Subir Factura PDF'}
                                                <input
                                                    type="file"
                                                    accept="application/pdf,image/*"
                                                    className="hidden"
                                                    disabled={isUploadingDetailInvoice}
                                                    onChange={(e) => {
                                                        const f = e.target.files?.[0];
                                                        if (f) handleUploadInvoiceFile(f, 'detail');
                                                        e.target.value = '';
                                                    }}
                                                />
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                {moduleType === 'SERVICE' && (
                                    <div className={`p-4 rounded-xl border ${selectedPurchase.isUsed || selectedPurchase.status === 'UTILIZADO' ? 'bg-purple-50/70 border-purple-200' : 'bg-emerald-50/70 border-emerald-200'}`}>
                                        <div className="flex items-center justify-between mb-2">
                                            <p className={`text-[10px] uppercase font-black tracking-wider ${selectedPurchase.isUsed || selectedPurchase.status === 'UTILIZADO' ? 'text-purple-700' : 'text-emerald-700'}`}>
                                                {selectedPurchase.isUsed || selectedPurchase.status === 'UTILIZADO' ? '✓ Servicio Utilizado en Auditoría de OP' : '✓ Servicio Disponible / Por Usar'}
                                            </p>
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${selectedPurchase.isUsed || selectedPurchase.status === 'UTILIZADO' ? 'bg-purple-200 text-purple-900' : 'bg-emerald-200 text-emerald-900'}`}>
                                                {selectedPurchase.isUsed || selectedPurchase.status === 'UTILIZADO' ? 'UTILIZADO' : 'DISPONIBLE'}
                                            </span>
                                        </div>
                                        {selectedPurchase.isUsed || selectedPurchase.status === 'UTILIZADO' ? (
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs mt-2">
                                                <div>
                                                    <span className="text-gray-500 font-bold block">OP Utilizada:</span>
                                                    <span className="font-mono font-black text-purple-900">{selectedPurchase.usageInfo?.usedInOp || selectedPurchase.op || '-'}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 font-bold block">Proceso Auditado:</span>
                                                    <span className="font-bold text-gray-800">{selectedPurchase.usageInfo?.usedProcess || 'N/A'}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 font-bold block">Fecha de Uso:</span>
                                                    <span className="font-semibold text-gray-800">{selectedPurchase.usageInfo?.usedAt ? fmtDate(selectedPurchase.usageInfo.usedAt) : fmtDate(selectedPurchase.updatedAt)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 font-bold block">Hora de Uso:</span>
                                                    <span className="font-semibold text-gray-800">{selectedPurchase.usageInfo?.usedAt ? fmtTime(selectedPurchase.usageInfo.usedAt) : fmtTime(selectedPurchase.updatedAt)}</span>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-xs text-emerald-800 font-medium">
                                                Este servicio se encuentra disponible para ser asignado en una auditoría de OP en el módulo de UDP.
                                            </p>
                                        )}
                                    </div>
                                )}
                                <div>
                                    <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                                        {moduleType === 'PURCHASE' ? <Package className="w-4 h-4 text-emerald-600" /> : <Wrench className="w-4 h-4 text-indigo-600" />}
                                        Descripción de {moduleType === 'PURCHASE' ? 'Productos' : 'Servicios'} ({selectedPurchase.items.length})
                                    </h3>
                                    <div className="border border-gray-100 rounded-xl overflow-hidden">
                                        <table className="w-full text-sm">
                                            <thead><tr className="bg-gray-50">
                                                <th className="text-left px-4 py-3 text-[10px] uppercase font-black text-gray-400">{moduleType === 'PURCHASE' ? 'Producto' : 'Servicio'}</th>
                                                <th className="text-left px-4 py-3 text-[10px] uppercase font-black text-gray-400">Categoría</th>
                                                <th className="text-right px-4 py-3 text-[10px] uppercase font-black text-gray-400">Cantidad</th>
                                                <th className="text-right px-4 py-3 text-[10px] uppercase font-black text-gray-400">Precio Unit.</th>
                                                <th className="text-right px-4 py-3 text-[10px] uppercase font-black text-gray-400">Subtotal</th>
                                            </tr></thead>
                                            <tbody className="divide-y divide-gray-50">
                                                {selectedPurchase.items.map((item: any, i: number) => (
                                                    <Fragment key={i}>
                                                        <tr className="hover:bg-gray-50/50">
                                                            <td className="px-4 py-3">
                                                                <p className="font-semibold text-gray-900">{item.name}</p>
                                                                {item.description && <p className="text-xs text-gray-400 italic">{item.description}</p>}
                                                            </td>
                                                            <td className="px-4 py-3">{getCategoryBadge(item.category)}</td>
                                                            <td className="px-4 py-3 text-right font-bold text-gray-900">{item.quantity} <span className="text-xs text-gray-400">{item.unit}</span></td>
                                                            <td className="px-4 py-3 text-right text-gray-700">S/ {typeof item.price === 'number' && item.price % 1 !== 0 && item.price.toString().split('.')[1]?.length > 2 ? item.price : Number(item.price || 0).toFixed(2)}</td>
                                                            <td className="px-4 py-3 text-right font-bold text-gray-900">S/ {((item.quantity || 0) * (item.price || 0)).toFixed(2)}</td>
                                                        </tr>
                                                        {item.qualityControl && (
                                                            <tr className="bg-gray-50/30">
                                                                <td colSpan={5} className="px-4 py-3">
                                                                    <div className={`p-4 rounded-2xl border ${item.qualityControl.status === 'RECIBIDO'
                                                                        ? 'bg-emerald-50 border-emerald-100'
                                                                        : 'bg-red-50 border-red-100'
                                                                        }`}>
                                                                        <div className="flex items-center justify-between mb-2">
                                                                            <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg ${item.qualityControl.status === 'RECIBIDO' ? 'bg-emerald-200 text-emerald-800' : 'bg-red-200 text-red-800'
                                                                                }`}>
                                                                                {item.qualityControl.status === 'RECIBIDO' ? 'Aprobado por Calidad' : 'Rechazado por Calidad'}
                                                                            </span>
                                                                            <span className="text-[10px] font-bold text-gray-400">
                                                                                Firmado por: {item.qualityControl.confirmedBy?.name || 'Sistema'}
                                                                            </span>
                                                                        </div>
                                                                        {item.qualityControl.rejectionReason && (
                                                                            <p className="text-xs text-red-700 mb-1">
                                                                                <span className="font-black">MOTIVO DE RECHAZO:</span> {item.qualityControl.rejectionReason}
                                                                            </p>
                                                                        )}
                                                                        {item.qualityControl.observations && (
                                                                            <p className="text-xs text-gray-600 italic">
                                                                                <span className="font-black not-italic text-gray-500 uppercase">NOTAS ODP:</span> {item.qualityControl.observations}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        )}
                                                    </Fragment>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                            <div className="p-4 border-t border-gray-100 flex justify-end gap-3">
                                <button onClick={() => { setShowDetailModal(false); openEditPurchase(selectedPurchase); }}
                                    className="px-5 py-2.5 bg-amber-50 text-amber-700 rounded-xl font-bold text-sm hover:bg-amber-100 transition flex items-center gap-2"><Edit2 className="w-4 h-4" /> Editar</button>
                                <button onClick={() => setShowDetailModal(false)}
                                    className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-bold text-sm hover:bg-gray-200 transition">Cerrar</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ===== MODAL DELETE ===== */}
            <AnimatePresence>
                {showDeleteModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowDeleteModal(false)} />
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 text-center">
                            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4"><AlertTriangle className="w-8 h-8 text-red-600" /></div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">¿Eliminar este registro?</h3>
                            <p className="text-gray-500 mb-6 text-sm">Esta acción no se puede deshacer.</p>
                            <div className="flex gap-3 justify-center">
                                <button onClick={() => setShowDeleteModal(false)} className="px-6 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition">Cancelar</button>
                                <button onClick={handleDelete} className="px-6 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition shadow-lg shadow-red-600/30">Sí, eliminar</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ===== MODAL FORM ===== */}
            <AnimatePresence>
                {showFormModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowFormModal(false)} />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="relative bg-white w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                            <div className={`p-6 border-b border-gray-100 flex justify-between items-center ${moduleType === 'PURCHASE' ? 'bg-emerald-50' : 'bg-indigo-50'}`}>
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-900">{editingId ? 'Editar' : 'Registrar'} {moduleType === 'PURCHASE' ? 'Compra' : 'Servicio'}</h2>
                                    <p className={`text-sm font-medium ${moduleType === 'PURCHASE' ? 'text-emerald-600' : 'text-indigo-600'}`}>
                                        {editingId ? 'Modifica los datos del registro' : `Ingresa los detalles del nuevo ${moduleType === 'PURCHASE' ? 'gasto por compra' : 'gasto por servicio'}`}
                                    </p>
                                </div>
                                <button onClick={() => setShowFormModal(false)} className="p-2 hover:bg-white rounded-full transition shadow-sm"><X className="w-6 h-6 text-gray-400" /></button>
                            </div>
                            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">{moduleType === 'PURCHASE' ? 'Nro. Factura / Correlativo' : 'Referencia'}</label>
                                        <div className="relative">
                                            {moduleType === 'PURCHASE' ? <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" /> : <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />}
                                            <input type="text" className="w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition"
                                                placeholder={moduleType === 'PURCHASE' ? "Ej: F001-000123" : "Ej: Juan Pérez"} value={formData.invoiceNumber} onChange={e => setFormData({ ...formData, invoiceNumber: e.target.value })} />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">Orden de Prod. (OP)</label>
                                        <div className="relative">
                                            <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                            <input type="text" className="w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition uppercase font-mono"
                                                placeholder="Ej: OP-050" value={formData.op} onChange={e => setFormData({ ...formData, op: e.target.value })} />
                                        </div>
                                    </div>
                                    <div ref={supplierDropdownRef} className="relative">
                                        <label className="block text-sm font-bold text-gray-700 mb-2">Proveedor</label>
                                        <div className="relative">
                                            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                                            <input
                                                type="text"
                                                value={supplierSearch}
                                                onFocus={() => setIsSupplierDropdownOpen(true)}
                                                onChange={(e) => {
                                                    setSupplierSearch(e.target.value);
                                                    setIsSupplierDropdownOpen(true);
                                                    if (!e.target.value.trim()) {
                                                        setFormData(prev => ({ ...prev, supplierId: '' }));
                                                    }
                                                }}
                                                placeholder="Escribir nombre o RUC del proveedor..."
                                                className="w-full pl-10 pr-9 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition text-sm font-medium"
                                            />
                                            {(supplierSearch || formData.supplierId) && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSupplierSearch('');
                                                        setFormData(prev => ({ ...prev, supplierId: '' }));
                                                        setIsSupplierDropdownOpen(true);
                                                    }}
                                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700"
                                                    title="Quitar proveedor"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>

                                        {isSupplierDropdownOpen && (
                                            <div className="absolute left-0 right-0 mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-2xl z-40 max-h-60 overflow-y-auto divide-y divide-gray-100">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setFormData(prev => ({ ...prev, supplierId: '' }));
                                                        setSupplierSearch('');
                                                        setIsSupplierDropdownOpen(false);
                                                    }}
                                                    className={`w-full text-left px-3.5 py-2.5 text-xs font-bold hover:bg-emerald-50 transition flex items-center justify-between ${!formData.supplierId ? 'bg-emerald-50/70 text-emerald-700' : 'text-gray-600'}`}
                                                >
                                                    <span>Compra externa (Sin Proveedor)</span>
                                                    {!formData.supplierId && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                                                </button>
                                                {filteredSuppliers.map(s => (
                                                    <button
                                                        key={s.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setFormData(prev => ({ ...prev, supplierId: s.id }));
                                                            setSupplierSearch(`${s.name} (${s.documentNumber})`);
                                                            setIsSupplierDropdownOpen(false);
                                                        }}
                                                        className={`w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 transition flex items-center justify-between gap-2 ${formData.supplierId === s.id ? 'bg-emerald-50/70' : ''}`}
                                                    >
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-gray-900 truncate">{s.name}</p>
                                                            <p className="text-[10px] text-gray-500 font-medium">{s.documentType}: {s.documentNumber}</p>
                                                        </div>
                                                        {formData.supplierId === s.id && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                                                    </button>
                                                ))}
                                                {filteredSuppliers.length === 0 && (
                                                    <div className="px-3.5 py-4 text-center text-xs text-gray-400">
                                                        No se encontraron proveedores para "{supplierSearch}"
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">Notas adicionales</label>
                                        <input type="text" className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition"
                                            placeholder="Detalles" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} />
                                    </div>
                                </div>

                                {/* MÉTODO DE PAGO Y FACTURA PDF DEL PROVEEDOR */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80">
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">Método de Pago</label>
                                        <div className="relative">
                                            <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                                            <select
                                                value={formData.paymentMethod}
                                                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                                                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none transition text-sm font-semibold text-gray-800"
                                            >
                                                <option value="">Seleccionar cómo se pagó (Efectivo, Transferencia, Letras...)</option>
                                                {PAYMENT_METHODS.map(pm => (
                                                    <option key={pm.id} value={pm.id}>{pm.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">Factura del Proveedor (PDF o Imagen)</label>
                                        <div className="flex flex-wrap items-center gap-3">
                                            <label className="inline-flex items-center gap-2 px-4 py-3 bg-white hover:bg-emerald-50 text-gray-700 hover:text-emerald-700 border border-gray-200 hover:border-emerald-300 rounded-xl text-sm font-bold cursor-pointer transition shadow-sm">
                                                {isUploadingInvoice ? (
                                                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                                                ) : (
                                                    <Upload className="w-4 h-4 text-emerald-600" />
                                                )}
                                                {formData.invoiceFileUrl ? 'Cambiar Factura PDF' : 'Subir Factura PDF'}
                                                <input
                                                    type="file"
                                                    accept="application/pdf,image/*"
                                                    className="hidden"
                                                    disabled={isUploadingInvoice}
                                                    onChange={(e) => {
                                                        const f = e.target.files?.[0];
                                                        if (f) handleUploadInvoiceFile(f, 'form');
                                                        e.target.value = '';
                                                    }}
                                                />
                                            </label>

                                            {formData.invoiceFileUrl && (
                                                <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-2 rounded-xl text-xs font-bold">
                                                    <CheckCircle className="w-4 h-4 shrink-0" />
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewFileUrl(formData.invoiceFileUrl)}
                                                        className="underline hover:text-emerald-900"
                                                    >
                                                        Ver factura adjunta
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormData(prev => ({ ...prev, invoiceFileUrl: '' }))}
                                                        className="text-emerald-500 hover:text-rose-600 ml-1"
                                                        title="Quitar archivo"
                                                    >
                                                        <X className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                            {moduleType === 'PURCHASE' ? <Package className="w-5 h-5 text-emerald-600" /> : <Wrench className="w-5 h-5 text-indigo-600" />}
                                            Lista de {moduleType === 'PURCHASE' ? 'Productos' : 'Servicios / Actividades'}
                                        </h3>
                                        <button type="button" onClick={addItem} className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition ${moduleType === 'PURCHASE' ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}>
                                            <PlusCircle className="w-4 h-4" /> Agregar Item
                                        </button>
                                    </div>
                                    {formData.items.map((item, idx) => (
                                        <div key={idx} className="p-5 bg-gray-50 rounded-2xl border border-gray-100 relative group transition-all hover:border-emerald-200 hover:bg-white">
                                            {formData.items.length > 1 && (
                                                <button type="button" onClick={() => removeItem(idx)} className="absolute -top-2 -right-2 p-1.5 bg-white border border-red-100 text-red-400 hover:text-red-600 rounded-full shadow-sm hover:shadow transition opacity-0 group-hover:opacity-100"><X className="w-4 h-4" /></button>
                                            )}
                                            <div className="grid grid-cols-12 gap-3">
                                                <div className="col-span-12 sm:col-span-2">
                                                    <label className="text-[10px] uppercase font-black text-gray-400 mb-1 block">Tipo</label>
                                                    <select className="w-full px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-sm"
                                                        value={item.category} onChange={e => updateItem(idx, 'category', e.target.value)}>
                                                        {CATEGORIES.map(cat => <option key={cat.id} value={cat.id}>{cat.label}</option>)}
                                                    </select>
                                                </div>
                                                <div className="col-span-12 sm:col-span-3">
                                                    <label className="text-[10px] uppercase font-black text-gray-400 mb-1 block">{moduleType === 'PURCHASE' ? 'Nombre del Producto' : 'Nombre del Servicio'}</label>
                                                    <input required type="text" className="w-full px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-sm"
                                                        placeholder={moduleType === 'PURCHASE' ? "Ej: Tela Denim" : "Ej: Corte de tela"} value={item.name} onChange={e => updateItem(idx, 'name', e.target.value)} />
                                                </div>
                                                <div className="col-span-4 sm:col-span-2">
                                                    <label className={`text-[10px] uppercase font-black mb-1 block ${moduleType === 'PURCHASE' ? 'text-emerald-600' : 'text-indigo-600'}`}>Cantidad</label>
                                                    <input required type="number" step="0.01" min="0.01"
                                                        className="w-full px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-bold text-base text-center"
                                                        value={item.quantity} onChange={e => updateItem(idx, 'quantity', parseFloat(e.target.value) || 0)} />
                                                </div>
                                                <div className="col-span-4 sm:col-span-2">
                                                    <label className="text-[10px] uppercase font-black text-gray-400 mb-1 block">Unidad</label>
                                                    <input type="text" className="w-full px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-sm"
                                                        value={item.unit} placeholder={moduleType === 'PURCHASE' ? "Metros" : "Servicio"} onChange={e => updateItem(idx, 'unit', e.target.value)} />
                                                </div>
                                                <div className="col-span-4 sm:col-span-2">
                                                    <label className="text-[10px] uppercase font-black text-gray-400 mb-1 block">Costo Unit.</label>
                                                    <div className="relative">
                                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold pointer-events-none">S/ </span>
                                                        <input required type="text" inputMode="decimal" placeholder="0.00"
                                                            className="w-full pl-7 pr-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-sm"
                                                            value={item.price ?? ''}
                                                            onChange={e => {
                                                                const raw = e.target.value;
                                                                const val = raw.replace(/[^0-9.,]/g, '');
                                                                updateItem(idx, 'price', val);
                                                            }} />
                                                    </div>
                                                </div>
                                                <div className="col-span-12 sm:col-span-1 flex flex-col justify-end items-end pb-1">
                                                    <p className="text-[10px] text-gray-400 font-bold">Subtotal</p>
                                                    <p className="font-bold text-gray-900 text-sm">S/ {(parsePrice(item.price) * (parseFloat(item.quantity) || 0)).toFixed(2)}</p>
                                                </div>
                                            </div>
                                            <div className="mt-2">
                                                <input type="text" placeholder="Descripción o detalles específicos (opcional)..."
                                                    className="w-full px-3 py-1.5 rounded-lg border border-transparent text-sm bg-transparent outline-none focus:border-emerald-200 text-gray-500 italic"
                                                    value={item.description} onChange={e => updateItem(idx, 'description', e.target.value)} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="pt-6 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6">
                                    <div className="bg-gray-50 px-6 py-4 rounded-2xl border border-gray-100 text-center md:text-left">
                                        <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1">Total de la Factura / Honorarios</p>
                                        <p className="text-3xl font-black text-gray-900">S/ {formData.items.reduce((sum, i) => sum + (parsePrice(i.price) * (parseFloat(i.quantity) || 0)), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                                    </div>
                                    <button type="submit" disabled={isUploadingInvoice}
                                        className={`w-full md:w-auto px-14 py-4 text-white rounded-2xl font-black shadow-xl transition active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50 ${moduleType === 'PURCHASE' ? 'bg-emerald-600 shadow-emerald-500/40 hover:bg-emerald-700' : 'bg-indigo-600 shadow-indigo-500/40 hover:bg-indigo-700'}`}>
                                        <ShoppingBag className="w-5 h-5" /> {editingId ? 'Guardar Cambios' : 'Confirmar Registro'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ===== MODAL VISOR DE FACTURA PDF / IMAGEN ===== */}
            <AnimatePresence>
                {previewFileUrl && (
                    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-gray-900/75 backdrop-blur-sm" onClick={() => setPreviewFileUrl(null)} />
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="relative bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-emerald-400" />
                                    <span className="text-sm font-bold">Factura / Comprobante del Proveedor</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <a
                                        href={getImageUrl(previewFileUrl)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" /> Abrir en nueva pestaña
                                    </a>
                                    <button
                                        onClick={() => setPreviewFileUrl(null)}
                                        className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                            <div className="p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center">
                                {previewFileUrl.toLowerCase().endsWith('.pdf') ? (
                                    <iframe
                                        src={getImageUrl(previewFileUrl)}
                                        className="w-full h-[72vh] rounded-xl border border-slate-200 bg-white"
                                        title="Factura PDF"
                                    />
                                ) : (
                                    <img
                                        src={getImageUrl(previewFileUrl)}
                                        alt="Factura del Proveedor"
                                        className="max-h-[72vh] object-contain rounded-xl shadow-md mx-auto"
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
