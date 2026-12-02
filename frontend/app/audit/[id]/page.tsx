'use client';

import { useState, useEffect } from 'react';
import { Layout } from '../../../components/common/Layout';
import { useAuth } from '../../../hooks/useAuth';
import api from '../../../lib/axios';
import {
    ArrowLeft,
    Download,
    CheckCircle2,
    XCircle,
    Clock,
    User,
    Calendar,
    Box,
    CheckSquare,
    Search,
    FileText,
    AlertTriangle,
    MessageSquare,
    ShieldCheck,
    Truck,
    Info,
    Check,
    Camera,
    Building2,
    Save,
    Flag,
    ListTodo,
    History,
    MoreHorizontal,
    Barcode,
    Printer,
    DollarSign,
    X,
    Briefcase,
    Sparkles,
    Tag,
    Layers,
    Upload,
    Paperclip,
    ExternalLink,
    Trash2,
    Loader2,
    Eye
} from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { OPBarcodeModal } from '../../../components/samples/OPBarcodeModal';
import { getImageUrl } from '../../../lib/imageUrl';

const DEFAULT_AUDIT_PROCESSES = [
    { id: 'default-corte', name: 'Corte', color: 'orange', sortOrder: 1 },
    { id: 'default-bordado', name: 'Bordado', color: 'pink', sortOrder: 2 },
    { id: 'default-confeccion', name: 'Confección', color: 'blue', sortOrder: 3 },
    { id: 'default-lavado', name: 'Lavado', color: 'cyan', sortOrder: 4 },
    { id: 'default-acabados', name: 'Acabados', color: 'purple', sortOrder: 5 },
];

const COLOR_BADGE_MAP: Record<string, string> = {
    orange: 'bg-orange-100 text-orange-700',
    blue: 'bg-blue-100 text-blue-700',
    pink: 'bg-pink-100 text-pink-700',
    cyan: 'bg-cyan-100 text-cyan-700',
    purple: 'bg-purple-100 text-purple-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    rose: 'bg-rose-100 text-rose-700',
    indigo: 'bg-indigo-100 text-indigo-700',
};

const PROCESS_INFO: Record<string, { color: string; icon: any }> = {
    'Corte': { color: 'bg-orange-100 text-orange-700', icon: Box },
    'Confección': { color: 'bg-blue-100 text-blue-700', icon: CheckSquare },
    'Bordado': { color: 'bg-pink-100 text-pink-700', icon: Sparkles },
    'Lavado': { color: 'bg-cyan-100 text-cyan-700', icon: Search },
    'Acabados': { color: 'bg-purple-100 text-purple-700', icon: FileText },
};

export default function AuditDetailPage() {
    const { user } = useAuth();
    const router = useRouter();
    const params = useParams();
    const auditId = params.id as string;

    const [audit, setAudit] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Editable progress fields
    const [qGood, setQGood] = useState(0);
    const [qProcess, setQProcess] = useState(0);
    const [qSecond, setQSecond] = useState(0);
    const [editObs, setEditObs] = useState('');
    const [showFinalizeModal, setShowFinalizeModal] = useState(false);
    const [adminNotes, setAdminNotes] = useState('');
    const [showAdminReviewModal, setShowAdminReviewModal] = useState(false);
    const [adminReviewStatus, setAdminReviewStatus] = useState<'APROBADO' | 'RECHAZADO' | null>(null);
    const [sizeBreakdown, setSizeBreakdown] = useState<any[]>([]);
    const [showBreakdownModal, setShowBreakdownModal] = useState(false);
    const [showSentToLogisticsModal, setShowSentToLogisticsModal] = useState(false);
    
    // Process change cost modal
    const [showCostModal, setShowCostModal] = useState(false);
    const [pendingProcess, setPendingProcess] = useState('');
    const [newProcessCost, setNewProcessCost] = useState<number>(0);
    const [newExternalCompany, setNewExternalCompany] = useState('');
    const [showBarcode, setShowBarcode] = useState(false);

    // Logistics services
    const [services, setServices] = useState<any[]>([]);
    const [selectedServiceForProcess, setSelectedServiceForProcess] = useState<any | null>(null);
    const [serviceSearchQuery, setServiceSearchQuery] = useState('');
    const [showServiceSearchInModal, setShowServiceSearchInModal] = useState(false);

    // Dynamic audit processes
    const [auditProcesses, setAuditProcesses] = useState<any[]>(DEFAULT_AUDIT_PROCESSES);

    // Per-process report documents (PDF / Image)
    const [uploadingDocForProcess, setUploadingDocForProcess] = useState<string | null>(null);
    const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
    const [previewDoc, setPreviewDoc] = useState<{ url: string; fileName: string; fileType: string; processName?: string } | null>(null);

    useEffect(() => {
        fetchAudit();
        fetchServices();
        fetchProcesses();
    }, [auditId]);

    const handleUploadProcessDocument = async (processName: string, file: File) => {
        setUploadingDocForProcess(processName);
        try {
            const uploadData = new FormData();
            uploadData.append('file', file);
            const uploadResp = await api.post('/uploads', uploadData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            const uploadedUrl = uploadResp.data?.url;
            if (!uploadedUrl) throw new Error('No se recibió URL del archivo');

            const resp = await api.post(`/process-audits/${auditId}/process-documents`, {
                processName,
                url: uploadedUrl,
                fileName: file.name,
                fileType: file.type,
            });
            if (resp.data) {
                setAudit(resp.data);
            } else {
                await fetchAudit();
            }
            toast.success(`Reporte subido para ${processName}`);
        } catch (error: any) {
            console.error('Error uploading process document:', error);
            toast.error(error.response?.data?.message || 'Error al subir el documento');
        } finally {
            setUploadingDocForProcess(null);
        }
    };

    const handleDeleteProcessDocument = async (docId: string) => {
        if (!confirm('¿Eliminar este documento de reporte?')) return;
        setDeletingDocId(docId);
        try {
            const resp = await api.delete(`/process-audits/${auditId}/process-documents/${docId}`);
            if (resp.data) {
                setAudit(resp.data);
            } else {
                await fetchAudit();
            }
            toast.success('Documento eliminado');
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Error al eliminar el documento');
        } finally {
            setDeletingDocId(null);
        }
    };

    const fetchProcesses = async () => {
        try {
            const resp = await api.get('/process-audits/processes');
            if (Array.isArray(resp.data) && resp.data.length > 0) {
                setAuditProcesses(resp.data);
            }
        } catch (error) {
            console.error('Error fetching audit processes:', error);
        }
    };

    const getProcessInfo = (procName: string) => {
        if (PROCESS_INFO[procName]) return PROCESS_INFO[procName];
        const found = auditProcesses.find(p => p.name.toLowerCase() === (procName || '').toLowerCase());
        const badgeColor = found?.color && COLOR_BADGE_MAP[found.color]
            ? COLOR_BADGE_MAP[found.color]
            : 'bg-indigo-100 text-indigo-700';
        return { color: badgeColor, icon: Layers };
    };

    const fetchServices = async () => {
        try {
            const resp = await api.get('/purchases/services/available');
            setServices(resp.data.data || []);
        } catch (error) {
            console.error('Error fetching services:', error);
        }
    };

    const fetchAudit = async () => {
        try {
            const resp = await api.get(`/process-audits/${auditId}`);
            const a = resp.data;
            setAudit(a);
            setQGood(a.quantityGood || 0);
            setQProcess(a.quantityProcess || 0);
            setQSecond(a.quantitySecond || 0);
            setEditObs(a.observations || '');

            // Initialize size breakdown
            if (a.qualitySizeData && a.qualitySizeData.length > 0) {
                const prodSizes = Array.isArray(a.sample?.productionSizeData) ? a.sample.productionSizeData : [];
                const cleanData = a.qualitySizeData.map((sz: any) => {
                    const matched = prodSizes.find((p: any) => String(p.size).trim().toUpperCase() === String(sz.size).trim().toUpperCase());
                    let cleanSku = sz.sku || matched?.sku || matched?.variantSku || a.sample?.barcode || '';
                    if (cleanSku && cleanSku.includes('-') && /^\d{12}-\w+$/.test(cleanSku)) {
                        cleanSku = cleanSku.split('-')[0];
                    }
                    return {
                        ...sz,
                        sku: cleanSku
                    };
                });
                setSizeBreakdown(cleanData);
            } else if (a.sample?.productionSizeData) {
                setSizeBreakdown(a.sample.productionSizeData.map((sz: any) => ({
                    size: sz.size,
                    color: sz.color || 'ÚNICO',
                    sku: sz.sku || sz.variantSku || a.sample?.barcode || '',
                    qGood: sz.quantity || 0, // Default all to good
                    qProcess: 0,
                    qSecond: 0,
                    total: sz.quantity || 0
                })));
            }
        } catch (error) {
            console.error('Error fetching audit:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleUpdateProgress = async (nextProcess?: string, cost?: number, company?: string, servicePurchaseId?: string) => {
        // Enforce cost on process change
        if (nextProcess && nextProcess !== audit.process && !cost && !showCostModal) {
            setPendingProcess(nextProcess);
            setNewExternalCompany(audit.externalCompany || '');
            setNewProcessCost(0);
            setSelectedServiceForProcess(null);
            setServiceSearchQuery(audit.op || '');
            setShowServiceSearchInModal(false);
            setShowCostModal(true);
            return;
        }

        setIsSaving(true);
        try {
            await api.patch(`/process-audits/${auditId}/progress`, {
                quantityGood: qGood,
                quantityProcess: qProcess,
                quantitySecond: qSecond,
                observations: editObs,
                nextProcess: nextProcess || audit.process,
                servicePrice: cost !== undefined ? cost : undefined,
                externalCompany: company !== undefined ? company : undefined,
                servicePurchaseId: servicePurchaseId || selectedServiceForProcess?.id || undefined,
                stepNotes: nextProcess && nextProcess !== audit.process 
                    ? `Pasó de ${audit.process} a ${nextProcess}${cost ? ` (Costo: S/. ${cost})` : ''}` 
                    : undefined
            });
            toast.success(nextProcess && nextProcess !== audit.process ? `Paso a ${nextProcess} registrado` : 'Avance guardado');
            setShowCostModal(false);
            setNewProcessCost(0);
            setSelectedServiceForProcess(null);
            fetchAudit();
            fetchServices();
        } catch (error: any) {
            console.error('Error updating progress:', error);
            toast.error(error.response?.data?.message || 'Error al actualizar');
        } finally {
            setIsSaving(false);
        }
    };

    const getGarmentSku = (sz: any) => {
        // 1. If size item already has a defined pure SKU without artificial suffixes
        if (sz?.sku && String(sz.sku).trim()) {
            let s = String(sz.sku).trim();
            if (s.includes('-') && /^\d{12}-\w+$/.test(s)) {
                s = s.split('-')[0];
            }
            if (!s.endsWith(`-${sz.size}`)) {
                return s;
            }
        }
        if (sz?.variantSku && String(sz.variantSku).trim()) {
            return String(sz.variantSku).trim();
        }

        // 2. Check in sample's productionSizeData (created in Commercial for this OP)
        const prodSizes = Array.isArray(audit?.sample?.productionSizeData) ? audit.sample.productionSizeData : [];
        if (prodSizes.length > 0) {
            const matched = prodSizes.find((p: any) => 
                String(p.size).trim().toUpperCase() === String(sz?.size).trim().toUpperCase() &&
                (!sz?.color || !p.color || String(p.color).trim().toUpperCase() === String(sz.color).trim().toUpperCase())
            ) || prodSizes.find((p: any) => String(p.size).trim().toUpperCase() === String(sz?.size).trim().toUpperCase());

            if (matched?.sku && String(matched.sku).trim()) return String(matched.sku).trim();
            if (matched?.variantSku && String(matched.variantSku).trim()) return String(matched.variantSku).trim();

            if (prodSizes.length === 1 && (prodSizes[0].sku || prodSizes[0].variantSku)) {
                return String(prodSizes[0].sku || prodSizes[0].variantSku).trim();
            }
        }

        // 3. Fallback to sample.barcode (official OP barcode generated in Commercial, pure 12 digits e.g. 775153521289)
        if (audit?.sample?.barcode && String(audit.sample.barcode).trim()) {
            return String(audit.sample.barcode).trim();
        }

        if (audit?.sample?.code && String(audit.sample.code).trim()) {
            return String(audit.sample.code).trim();
        }

        return String(audit?.op || '').trim();
    };

    const openFinalizeModal = () => {
        const totalAudited = qGood + qProcess + qSecond;
        if (totalAudited !== audit.totalQuantity) {
            toast.error(`Debes asignar las ${audit.totalQuantity} unidades del lote antes de finalizar. Actualmente tienes ${totalAudited} uds.`);
            return;
        }

        // Sincronizar desglose con las cantidades ingresadas por el usuario
        if (sizeBreakdown.length === 1) {
            setSizeBreakdown([{
                ...sizeBreakdown[0],
                sku: getGarmentSku(sizeBreakdown[0]),
                qGood: qGood,
                qProcess: qProcess,
                qSecond: qSecond,
                total: audit.totalQuantity
            }]);
        } else if (sizeBreakdown.length > 1) {
            const currentTotalGood = sizeBreakdown.reduce((acc, curr) => acc + (Number(curr.qGood) || 0), 0);
            const currentTotalSec = sizeBreakdown.reduce((acc, curr) => acc + (Number(curr.qSecond) || 0), 0);
            const currentTotalProc = sizeBreakdown.reduce((acc, curr) => acc + (Number(curr.qProcess) || 0), 0);
            if (currentTotalGood !== qGood || currentTotalSec !== qSecond || currentTotalProc !== qProcess) {
                const newB = [...sizeBreakdown];
                let remGood = qGood;
                let remProc = qProcess;
                let remSec = qSecond;

                for (let i = 0; i < newB.length; i++) {
                    const row = { ...newB[i] };
                    const rowTotal = row.total || (row.qGood + row.qProcess + row.qSecond) || 1;
                    
                    const takeGood = Math.min(rowTotal, remGood);
                    row.qGood = takeGood;
                    remGood -= takeGood;

                    const availAfterGood = rowTotal - takeGood;
                    const takeProc = Math.min(availAfterGood, remProc);
                    row.qProcess = takeProc;
                    remProc -= takeProc;

                    const availAfterProc = availAfterGood - takeProc;
                    const takeSec = Math.min(availAfterProc, remSec);
                    row.qSecond = takeSec;
                    remSec -= takeSec;

                    row.sku = getGarmentSku(row);
                    newB[i] = row;
                }
                setSizeBreakdown(newB);
            }
        }

        setShowFinalizeModal(true);
    };

    const handleFinalize = async () => {
        const totalAudited = qGood + qProcess + qSecond;
        if (totalAudited !== audit.totalQuantity) {
            toast.error(`Debes asignar el estado a la totalidad del lote (${audit.totalQuantity} uds.) antes de finalizar. Actualmente tienes ${totalAudited} uds.`);
            return;
        }

        setIsUpdating(true);
        try {
            const result = qGood > 0 && qSecond === 0 ? 'CONFORME' : qSecond > 0 ? 'OBSERVACION' : 'PENDIENTE';
            const finalizedSizeData = sizeBreakdown.map(sz => ({
                ...sz,
                sku: getGarmentSku(sz)
            }));
            await api.patch(`/process-audits/${auditId}/finalize`, {
                quantityGood: qGood,
                quantityProcess: qProcess,
                quantitySecond: qSecond,
                qualitySizeData: finalizedSizeData,
                observations: editObs,
                result,
            });
            toast.success('✅ Auditoría finalizada y enviada a Logística con éxito.');
            setShowFinalizeModal(false);
            setShowSentToLogisticsModal(true);
            fetchAudit();
        } catch (error: any) {
            console.error('Error finalizing audit:', error);
            toast.error(error.response?.data?.message || 'Error al finalizar');
        } finally {
            setIsUpdating(false);
        }
    };

    const handleAdminReview = async () => {
        if (!adminReviewStatus) return;
        setIsUpdating(true);
        try {
            await api.patch(`/process-audits/${auditId}/admin-review`, {
                status: adminReviewStatus,
                notes: adminNotes
            });
            toast.success(adminReviewStatus === 'APROBADO' ? 'Auditoría aprobada' : 'Auditoría rechazada');
            setShowAdminReviewModal(false);
            fetchAudit();
        } catch (error) {
            console.error('Error during admin review:', error);
            toast.error('Error al enviar revisión');
        } finally {
            setIsUpdating(false);
        }
    };

    const handleLogisticsReceive = async () => {
        setIsUpdating(true);
        try {
            await api.patch(`/process-audits/${auditId}/logistics-receive`);
            toast.success('Pedido recibido en almacén');
            fetchAudit();
        } catch (error) {
            console.error('Error in logistics receive:', error);
            toast.error('Error al confirmar recepción');
        } finally {
            setIsUpdating(false);
        }
    };

    const getStatusLabel = (s: string) => {
        if (s === 'CONFORME') return { text: 'CONFORME', color: 'text-emerald-600', bg: 'bg-emerald-50', dot: 'bg-emerald-500' };
        if (s === 'OBSERVACION') return { text: 'OBSERVACIÓN', color: 'text-amber-600', bg: 'bg-amber-50', dot: 'bg-amber-500' };
        if (s === 'NO_CONFORME') return { text: 'NO CONFORME', color: 'text-red-600', bg: 'bg-red-50', dot: 'bg-red-500' };
        return { text: 'PENDIENTE', color: 'text-gray-500', bg: 'bg-gray-50', dot: 'bg-gray-400' };
    };

    if (isLoading) {
        return (
            <Layout>
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
                </div>
            </Layout>
        );
    }

    if (!audit) {
        return (
            <Layout>
                <div className="text-center py-20">
                    <h2 className="text-2xl font-bold text-gray-900">Auditoría no encontrada</h2>
                    <button onClick={() => router.push('/audit')} className="mt-4 text-indigo-600 font-bold hover:underline">Volver al listado</button>
                </div>
            </Layout>
        );
    }

    const { text, color, bg, dot } = getStatusLabel(audit.result);
    const isFinalized = audit.status === 'FINALIZADO' && audit.adminStatus !== 'RECHAZADO';
    const proc = getProcessInfo(audit.process);
    const ProcIcon = proc.icon;

    const availableProcessNames = Array.from(
        new Set([
            ...auditProcesses.map((p: any) => p.name),
            ...(audit.process ? [audit.process] : []),
        ])
    );

    const processDocumentsMap: Record<string, any[]> =
        audit?.checklist && typeof audit.checklist === 'object' && audit.checklist.processDocuments
            ? audit.checklist.processDocuments
            : {};

    const allOrderedDocProcessNames = Array.from(
        new Set([
            ...availableProcessNames,
            ...Object.keys(processDocumentsMap),
        ])
    );

    const totalProcessDocumentsCount = Object.values(processDocumentsMap).reduce(
        (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
        0
    );

    // Summary of manufacturing costs across all processes
    const processCostsSummary = (() => {
        if (!audit) return { processes: [], totalUnitCost: 0, totalLotCost: 0 };

        const processMap: Record<string, { process: string; price: number; company: string; date?: string }> = {};

        // 1. Process history
        const history = Array.isArray(audit.processHistory) ? audit.processHistory : [];
        history.forEach((h: any) => {
            if (h.process && (h.servicePrice !== undefined || h.externalCompany)) {
                processMap[h.process] = {
                    process: h.process,
                    price: Number(h.servicePrice) || 0,
                    company: h.externalCompany || '',
                    date: h.date
                };
            }
        });

        // 2. Current active process if price or company exists
        if (audit.process) {
            if (!processMap[audit.process] || (audit.servicePrice !== undefined && audit.servicePrice > 0)) {
                processMap[audit.process] = {
                    process: audit.process,
                    price: Number(audit.servicePrice) || processMap[audit.process]?.price || 0,
                    company: audit.externalCompany || processMap[audit.process]?.company || '',
                    date: processMap[audit.process]?.date || audit.updatedAt
                };
            }
        }

        const processes = Object.values(processMap);
        const totalUnitCost = processes.reduce((acc, p) => acc + p.price, 0);
        const totalLotCost = totalUnitCost * (audit.totalQuantity || 0);

        return {
            processes,
            totalUnitCost,
            totalLotCost
        };
    })();

    // Filter services for modal search
    const matchingServicesForPendingProcess = (services || []).filter(s => {
        if (s.isUsed) return false;
        const matchesOp = audit?.op && s.op && s.op.toLowerCase().trim() === audit.op.toLowerCase().trim();
        const pendingNormalized = pendingProcess?.toLowerCase().trim();
        const matchesProcess = !pendingNormalized || 
            s.op?.toLowerCase().includes(pendingNormalized) ||
            s.notes?.toLowerCase().includes(pendingNormalized) ||
            s.items?.some((i: any) => i.name?.toLowerCase().includes(pendingNormalized));
        return matchesOp && matchesProcess;
    });
    const suggestedServicesForModal = matchingServicesForPendingProcess.length > 0
        ? matchingServicesForPendingProcess
        : (services || []).filter(s => !s.isUsed && audit?.op && s.op && s.op.toLowerCase().trim() === audit.op.toLowerCase().trim());

    const filteredModalServices = (services || []).filter(s => {
        if (!serviceSearchQuery) return true;
        const q = serviceSearchQuery.toLowerCase();
        const matchesOp = s.op?.toLowerCase().includes(q);
        const matchesSupplier = s.supplier?.name?.toLowerCase().includes(q);
        const matchesItem = s.items?.some((i: any) => i.name?.toLowerCase().includes(q));
        const matchesRef = s.invoiceNumber?.toLowerCase().includes(q);
        return matchesOp || matchesSupplier || matchesItem || matchesRef;
    });

    return (
        <Layout>
            <div className="max-w-6xl mx-auto pb-20">
                {/* BANNER DE RECHAZO */}
                {audit.adminStatus === 'RECHAZADO' && (
                    <motion.div 
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mb-8 p-6 bg-red-50 border-2 border-red-100 rounded-[2rem] flex items-center gap-4 shadow-xl shadow-red-200/20"
                    >
                        <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center shrink-0">
                            <XCircle className="w-8 h-8 text-red-600" />
                        </div>
                        <div className="flex-1">
                            <h3 className="text-lg font-black text-red-900 uppercase tracking-tight">Auditoría Rechazada por Admin</h3>
                            <p className="text-red-700 font-medium">Motivo: <span className="font-bold italic">"{audit.adminNotes || 'Sin notas adicionales'}"</span></p>
                            <p className="text-xs text-red-500 font-bold uppercase tracking-widest mt-1">Por favor, corrige los datos y finaliza nuevamente.</p>
                        </div>
                    </motion.div>
                )}

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
                    <div className="flex items-center gap-4">
                        <button 
                            onClick={() => router.push('/audit')}
                            className="p-3 bg-white border border-gray-100 rounded-2xl text-gray-400 hover:text-gray-900 shadow-sm transition active:scale-90"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div>
                            <div className="flex items-center gap-3 flex-wrap">
                                <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Auditoría #{audit.id.slice(-6).toUpperCase()}</h1>
                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${bg} ${color}`}>
                                    {text}
                                </span>
                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${isFinalized ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                    {audit.logisticsStatus === 'RECIBIDO' ? '✅ COMPLETADO' : isFinalized ? '✅ FINALIZADO' : '🔄 EN PROCESO'}
                                </span>
                            </div>
                            <p className="text-gray-500 font-medium flex items-center gap-2 mt-1">
                                <Truck className="w-4 h-4 text-indigo-500" />
                                {audit.process} • OP: {audit.op} • {audit.sample?.name || 'N/A'}
                                {audit.externalCompany && <span className="text-gray-400">• Empresa: {audit.externalCompany}</span>}
                                {audit.servicePrice > 0 && <span className="text-emerald-500 font-bold ml-2">• S/. {audit.servicePrice.toFixed(2)} / ud.</span>}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                        {/* BARCODE BUTTON */}
                        {audit.sample?.barcode && (
                            <button 
                                onClick={() => setShowBarcode(true)}
                                className="flex items-center gap-2 px-5 py-3 bg-white border border-gray-200 text-gray-900 rounded-2xl font-bold hover:bg-gray-50 transition shadow-sm"
                            >
                                <Barcode className="w-5 h-5 text-indigo-500" /> Etiquetas OP
                            </button>
                        )}
                        {/* ADMIN REVIEW BUTTONS */}
                        {user?.role === 'ADMIN' && isFinalized && audit.adminStatus === 'PENDIENTE' && (
                            <div className="flex items-center gap-2">
                                <button 
                                    onClick={() => { setAdminReviewStatus('APROBADO'); setShowAdminReviewModal(true); }}
                                    className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition shadow-xl shadow-emerald-200"
                                >
                                    <CheckCircle2 className="w-5 h-5" /> Aprobar Auditoría
                                </button>
                                <button 
                                    onClick={() => { setAdminReviewStatus('RECHAZADO'); setShowAdminReviewModal(true); }}
                                    className="flex items-center gap-2 px-6 py-3 bg-rose-600 text-white rounded-2xl font-bold hover:bg-rose-700 transition shadow-xl shadow-rose-200"
                                >
                                    <XCircle className="w-5 h-5" /> Rechazar
                                </button>
                            </div>
                        )}

                        {/* LOGISTICS RECEIVE BUTTON */}
                        {user?.role === 'LOGISTICA' && audit.adminStatus === 'APROBADO' && audit.logisticsStatus === 'PENDIENTE' && (
                            <button 
                                onClick={handleLogisticsReceive}
                                disabled={isUpdating}
                                className="flex items-center gap-2 px-8 py-3 bg-indigo-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-black transition shadow-xl shadow-indigo-200"
                            >
                                <Truck className="w-5 h-5" /> Confirmar Recepción
                            </button>
                        )}
                        
                        {/* LOGISTICS RECEIVED STATUS */}
                        {audit.logisticsStatus === 'RECIBIDO' && (
                            <div className="flex items-center gap-2 px-6 py-3 bg-emerald-100 text-emerald-700 rounded-2xl font-black text-xs uppercase tracking-widest border border-emerald-200">
                                <Box className="w-4 h-4" /> RECIBIDO EN ALMACÉN
                            </div>
                        )}

                        {/* ADMIN APPROVAL DISPLAY (for others) */}
                        {isFinalized && audit.adminStatus !== 'PENDIENTE' && (
                            <div className={`flex items-center gap-3 px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest border-2 ${
                                audit.adminStatus === 'APROBADO' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 
                                audit.adminStatus === 'RECHAZADO' ? 'bg-rose-50 border-rose-500 text-rose-700' : 
                                'bg-indigo-50 border-indigo-200 text-indigo-700'
                            }`}>
                                <ShieldCheck className="w-5 h-5" />
                                {audit.adminStatus === 'APROBADO' ? 'Auditoría Aprobada' : 'Auditoría Rechazada'}
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                    {/* LEFT COLUMN - MAIN CONTENT */}
                    <div className="lg:col-span-3 space-y-8">
                        {/* PRODUCT/SAMPLE SUMMARY */}
                        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                            <div className="flex items-center gap-6">
                                <div className={`w-20 h-20 ${proc.color} rounded-3xl flex items-center justify-center flex-shrink-0`}>
                                    <ProcIcon className="w-10 h-10" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight">
                                            {audit.sample?.name || audit.product?.name || 'Item Desconocido'}
                                        </h2>
                                        <div className="px-4 py-1.5 bg-gray-900 text-white rounded-xl text-xs font-mono font-bold tracking-widest">
                                            {audit.product?.sku || (audit.sample ? `SAMP-${audit.sample.id.slice(-4).toUpperCase()}` : '---')}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                                        <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-50">
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Orden Prod.</p>
                                            <p className="font-bold text-indigo-600 uppercase font-mono">{audit.op}</p>
                                        </div>
                                        <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-50">
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Fecha Auditoría</p>
                                            <div className="flex items-center gap-1.5 font-bold text-gray-900">
                                                <Calendar className="w-4 h-4 text-gray-400" />
                                                {new Date(audit.auditDate).toLocaleDateString('es-PE')}
                                            </div>
                                        </div>
                                        <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-50">
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Inspector</p>
                                            <div className="flex items-center gap-1.5 font-bold text-gray-900">
                                                <User className="w-4 h-4 text-gray-400" />
                                                {audit.inspector?.name}
                                            </div>
                                        </div>
                                        <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-50">
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Lote</p>
                                            <p className="font-black text-gray-900 text-xl">{audit.totalQuantity}</p>
                                        </div>
                                    </div>
                                    {audit.externalCompany && (
                                        <div className="mt-4 flex items-center gap-2 p-3 bg-blue-50/50 rounded-2xl border border-blue-50">
                                            <Building2 className="w-4 h-4 text-blue-500" />
                                            <span className="text-sm font-bold text-blue-800">Empresa Externa: {audit.externalCompany}</span>
                                        </div>
                                    )}

                                    {audit.sample?.productionSizeData && (
                                        <div className="mt-4 pt-4 border-t border-gray-100">
                                            <div className="flex flex-col gap-2">
                                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Plan de Producción Detallado</span>
                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                                                    {Array.isArray(audit.sample.productionSizeData) ? (
                                                        (audit.sample.productionSizeData as any[]).map((item, i) => (
                                                            <div key={i} className="bg-white border border-gray-100 px-3 py-2 rounded-xl shadow-sm flex items-center justify-between text-[11px] font-bold">
                                                                <div className="flex flex-col">
                                                                    <span>Talla: <span className="text-indigo-600">{item.size}</span></span>
                                                                    <span className="text-[9px] text-gray-400 uppercase">{item.color}</span>
                                                                </div>
                                                                <span className="text-emerald-600">{item.quantity} uds.</span>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        Object.entries(audit.sample.productionSizeData || {}).map(([size, qty]) => (
                                                            <div key={size} className="bg-white border border-gray-100 px-3 py-1.5 rounded-xl shadow-sm flex items-center gap-2 text-[11px]">
                                                                <span className="text-[9px] font-black text-indigo-500 uppercase">{size}:</span>
                                                                <span className="font-black text-gray-900">{qty as number}</span>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* QUANTITIES - EDITABLE (if not finalized) */}
                        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight flex items-center gap-2">
                                    <CheckSquare className="w-5 h-5 text-emerald-500" /> Control de Cantidades
                                </h3>
                                {!isFinalized && (
                                    <div className="flex items-center gap-3">
                                        <select 
                                            className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                            value={audit.process}
                                            onChange={(e) => handleUpdateProgress(e.target.value)}
                                        >
                                            {availableProcessNames.map(p => (
                                                <option key={p} value={p}>Cambiar a {p}</option>
                                            ))}
                                        </select>
                                        <button 
                                            onClick={() => handleUpdateProgress()}
                                            disabled={isSaving}
                                            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-black transition shadow-lg shadow-indigo-200 disabled:opacity-50"
                                        >
                                            <Save className="w-4 h-4" />
                                            {isSaving ? 'Guardando...' : 'Guardar Avance'}
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-emerald-50/30 p-5 rounded-2xl border border-emerald-100">
                                    <label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2 block">1ra Calidad (Bueno)</label>
                                    {isFinalized ? (
                                        <p className="text-2xl font-black text-emerald-700">{audit.quantityGood}</p>
                                    ) : (
                                        <input 
                                            type="number" 
                                            className="w-full bg-transparent text-2xl font-black text-emerald-700 outline-none" 
                                            value={qGood} 
                                            onChange={e => {
                                                const val = parseFloat(e.target.value) || 0;
                                                if (val + qProcess + qSecond > audit.totalQuantity) {
                                                    toast.error(`No puedes exceder el total del lote (${audit.totalQuantity})`);
                                                    return;
                                                }
                                                setQGood(val);
                                            }} 
                                        />
                                    )}
                                </div>
                                <div className="bg-amber-50/30 p-5 rounded-2xl border border-amber-100">
                                    <label className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-2 block">En Proceso</label>
                                    {isFinalized ? (
                                        <p className="text-2xl font-black text-amber-700">{audit.quantityProcess}</p>
                                    ) : (
                                        <input 
                                            type="number" 
                                            className="w-full bg-transparent text-2xl font-black text-amber-700 outline-none" 
                                            value={qProcess} 
                                            onChange={e => {
                                                const val = parseFloat(e.target.value) || 0;
                                                if (qGood + val + qSecond > audit.totalQuantity) {
                                                    toast.error(`No puedes exceder el total del lote (${audit.totalQuantity})`);
                                                    return;
                                                }
                                                setQProcess(val);
                                            }} 
                                        />
                                    )}
                                </div>
                                <div className="bg-red-50/30 p-5 rounded-2xl border border-red-100">
                                    <label className="text-[10px] font-black text-red-600 uppercase tracking-widest mb-2 block">2da Calidad (Segunda)</label>
                                    {isFinalized ? (
                                        <p className="text-2xl font-black text-red-700">{audit.quantitySecond}</p>
                                    ) : (
                                        <input 
                                            type="number" 
                                            className="w-full bg-transparent text-2xl font-black text-red-700 outline-none" 
                                            value={qSecond} 
                                            onChange={e => {
                                                const val = parseFloat(e.target.value) || 0;
                                                if (qGood + qProcess + val > audit.totalQuantity) {
                                                    toast.error(`No puedes exceder el total del lote (${audit.totalQuantity})`);
                                                    return;
                                                }
                                                setQSecond(val);
                                            }} 
                                        />
                                    )}
                                </div>
                                <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Total Auditado</label>
                                    <p className="text-2xl font-black text-white">{isFinalized ? (audit.quantityGood + audit.quantityProcess + audit.quantitySecond) : (qGood + qProcess + qSecond)}</p>
                                </div>
                            </div>

                            {/* PROGRESS BAR */}
                            {audit.totalQuantity > 0 && (
                                <div className="mt-6 pt-4 border-t border-gray-50">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Progreso del Lote</span>
                                        <span className="text-sm font-black text-gray-700">
                                            {isFinalized ? (audit.quantityGood + audit.quantityProcess + audit.quantitySecond) : (qGood + qProcess + qSecond)} / {audit.totalQuantity}
                                        </span>
                                    </div>
                                    <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                                        {(() => {
                                            const total = audit.totalQuantity;
                                            const good = isFinalized ? audit.quantityGood : qGood;
                                            const proc = isFinalized ? audit.quantityProcess : qProcess;
                                            const second = isFinalized ? audit.quantitySecond : qSecond;
                                            return (
                                                <div className="h-full flex">
                                                    <div className="bg-emerald-500 h-full transition-all" style={{ width: `${(good / total) * 100}%` }} />
                                                    <div className="bg-amber-500 h-full transition-all" style={{ width: `${(proc / total) * 100}%` }} />
                                                    <div className="bg-red-500 h-full transition-all" style={{ width: `${(second / total) * 100}%` }} />
                                                </div>
                                            );
                                        })()}
                                    </div>
                                    <div className="flex items-center gap-4 mt-2">
                                        <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500" /><span className="text-[9px] font-bold text-gray-400">1ra</span></div>
                                        <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-amber-500" /><span className="text-[9px] font-bold text-gray-400">En Proceso</span></div>
                                        <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500" /><span className="text-[9px] font-bold text-gray-400">2da</span></div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* SIZE BREAKDOWN DISPLAY (IF FINALIZED) */}
                        {isFinalized && audit.qualitySizeData && (
                            <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                                <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-6 flex items-center gap-2">
                                    <ListTodo className="w-5 h-5 text-emerald-500" /> Desglose por Talla
                                </h3>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b border-gray-50">
                                                <th className="py-3 font-black text-[10px] text-gray-400 uppercase tracking-widest">Talla</th>
                                                <th className="py-3 font-black text-[10px] text-emerald-600 uppercase tracking-widest">1ra Calidad</th>
                                                <th className="py-3 font-black text-[10px] text-amber-600 uppercase tracking-widest">En Proceso</th>
                                                <th className="py-3 font-black text-[10px] text-red-600 uppercase tracking-widest">2da Calidad</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {(Array.isArray(audit.qualitySizeData) ? audit.qualitySizeData : []).map((sz: any, i: number) => (
                                                <tr key={i}>
                                                    <td className="py-4 font-black text-gray-900">{sz.size}</td>
                                                    <td className="py-4">
                                                        <span className={`px-3 py-1 rounded-full text-xs font-black ${sz.qGood > 0 ? 'bg-emerald-50 text-emerald-700' : 'text-gray-300'}`}>
                                                            {sz.qGood} uds.
                                                        </span>
                                                    </td>
                                                    <td className="py-4">
                                                        <span className={`px-3 py-1 rounded-full text-xs font-black ${sz.qProcess > 0 ? 'bg-amber-50 text-amber-700' : 'text-gray-300'}`}>
                                                            {sz.qProcess} uds.
                                                        </span>
                                                    </td>
                                                    <td className="py-4">
                                                        <span className={`px-3 py-1 rounded-full text-xs font-black ${sz.qSecond > 0 ? 'bg-red-50 text-red-700' : 'text-gray-300'}`}>
                                                            {sz.qSecond} uds.
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* OBSERVACIONES */}
                        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                            <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-6 flex items-center gap-2">
                                <MessageSquare className="w-5 h-5 text-indigo-500" /> Observaciones
                            </h3>
                            {isFinalized ? (
                                <div className="p-6 bg-indigo-50/30 rounded-3xl border border-indigo-50 min-h-[100px]">
                                    <p className="text-indigo-900 text-sm font-medium leading-relaxed italic">
                                        "{audit.observations || 'Sin observaciones registradas.'}"
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Detallar aquí desglose final de 1ra, 2da y proceso por Talla/Color</p>
                                    <textarea
                                        className="w-full p-6 bg-gray-50 border-none rounded-3xl outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-gray-800 text-sm h-40 resize-none transition leading-relaxed"
                                        placeholder="Ejemplo: &#10;- Talla S (Blanco): 18 en 1ra, 2 en 2da.&#10;- Talla M (Negro): Todo conforme.&#10;- El resto se mantiene en proceso..."
                                        value={editObs}
                                        onChange={(e) => setEditObs(e.target.value)}
                                    />
                                </div>
                            )}
                        </div>

                        {/* FINALIZE BUTTON */}
                        {!isFinalized && (
                            <div className="space-y-4">
                                {(qGood + qProcess + qSecond) !== audit.totalQuantity && (
                                    <div className="flex items-center gap-2 p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-700 text-sm font-bold">
                                        <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                                        <span>Debes asignar las {audit.totalQuantity} unidades del lote antes de finalizar. (Auditado: {qGood + qProcess + qSecond})</span>
                                    </div>
                                )}
                                <button
                                    onClick={openFinalizeModal}
                                    className={`w-full py-6 rounded-[2rem] font-black text-xl flex items-center justify-center gap-3 shadow-2xl transition active:scale-95 ${
                                        (qGood + qProcess + qSecond) === audit.totalQuantity 
                                        ? 'bg-gray-900 text-white hover:bg-black' 
                                        : 'bg-gray-200 text-gray-400'
                                    }`}
                                >
                                    <Flag className="w-6 h-6" /> Finalizar Auditoría
                                </button>
                            </div>
                        )}

                        {/* REGISTRO DE COSTOS DE FABRICACIÓN DEL LOTE */}
                        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                            <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-sm">
                                        <DollarSign className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">Registro de Costos de Fabricación del Lote</h3>
                                        <p className="text-xs text-gray-400 font-semibold">Costos de servicios por proceso para este lote ({audit.totalQuantity} prendas)</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="bg-emerald-50 border border-emerald-100 px-4 py-2 rounded-2xl text-right">
                                        <span className="text-[10px] font-black uppercase text-emerald-600 tracking-wider block">Costo Total Lote</span>
                                        <span className="text-xl font-black text-emerald-700">S/. {processCostsSummary.totalLotCost.toFixed(2)}</span>
                                    </div>
                                    <div className="bg-indigo-50 border border-indigo-100 px-4 py-2 rounded-2xl text-right">
                                        <span className="text-[10px] font-black uppercase text-indigo-600 tracking-wider block">Costo x Prenda</span>
                                        <span className="text-xl font-black text-indigo-700">S/. {processCostsSummary.totalUnitCost.toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* GRID DE PROCESOS */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                {Array.from(new Set([
                                    ...availableProcessNames,
                                    ...processCostsSummary.processes.map((p: any) => p.process),
                                ])).map(procName => {
                                    const procData = processCostsSummary.processes.find((p: any) => p.process === procName);
                                    const info = getProcessInfo(procName);
                                    const Icon = info.icon;
                                    const isCurrent = audit.process === procName;
                                    const isRecorded = Boolean(procData && procData.price > 0);

                                    return (
                                        <div 
                                            key={procName}
                                            className={`p-4 rounded-2xl border transition-all ${
                                                isRecorded 
                                                    ? 'bg-white border-emerald-100 shadow-sm' 
                                                    : isCurrent 
                                                        ? 'bg-indigo-50/40 border-indigo-200 shadow-sm' 
                                                        : 'bg-gray-50/50 border-gray-100 opacity-60'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between mb-3">
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${info.color}`}>
                                                        <Icon className="w-3.5 h-3.5" />
                                                    </div>
                                                    <span className="font-bold text-gray-900 text-xs">{procName}</span>
                                                </div>
                                                {isRecorded ? (
                                                    <span className="text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                                        ✓ Registrado
                                                    </span>
                                                ) : isCurrent ? (
                                                    <span className="text-[9px] font-black uppercase bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full animate-pulse">
                                                        En Proceso
                                                    </span>
                                                ) : (
                                                    <span className="text-[9px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                                                        Pendiente
                                                    </span>
                                                )}
                                            </div>

                                            <div className="space-y-1">
                                                <div className="flex justify-between items-baseline text-xs">
                                                    <span className="text-gray-400 font-medium">Unitario:</span>
                                                    <span className="font-black text-gray-900">
                                                        {isRecorded && procData ? `S/. ${procData.price.toFixed(2)}` : 'S/. 0.00'}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between items-baseline text-xs">
                                                    <span className="text-gray-400 font-medium">Subtotal ({audit.totalQuantity} uds):</span>
                                                    <span className="font-black text-emerald-600">
                                                        {isRecorded && procData ? `S/. ${(procData.price * (audit.totalQuantity || 0)).toFixed(2)}` : 'S/. 0.00'}
                                                    </span>
                                                </div>
                                                <div className="pt-2 border-t border-gray-50 text-[10px] text-gray-500 truncate">
                                                    <Building2 className="w-3 h-3 inline mr-1 text-gray-400" />
                                                    {procData?.company || 'Taller no asignado'}
                                                </div>

                                                {/* DOCUMENTOS / REPORTES DEL PROCESO */}
                                                {(() => {
                                                    const procDocs = Array.isArray(processDocumentsMap[procName]) ? processDocumentsMap[procName] : [];
                                                    const isUploadingThis = uploadingDocForProcess === procName;
                                                    return (
                                                        <div className="pt-2.5 mt-2 border-t border-gray-100 space-y-1.5">
                                                            {procDocs.length > 0 && (
                                                                <div className="space-y-1">
                                                                    {procDocs.map((doc: any) => (
                                                                        <div key={doc.id} className="flex items-center justify-between gap-1 bg-blue-50/80 border border-blue-100 px-2 py-1 rounded-lg">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setPreviewDoc({
                                                                                    url: doc.url,
                                                                                    fileName: doc.fileName || 'Reporte',
                                                                                    fileType: doc.fileType || (doc.url?.toLowerCase().endsWith('.pdf') ? 'pdf' : 'image'),
                                                                                    processName: procName
                                                                                })}
                                                                                className="flex items-center gap-1 text-[10px] font-bold text-blue-700 hover:text-blue-900 truncate min-w-0 flex-1 text-left"
                                                                                title={`Ver ${doc.fileName || 'reporte'}`}
                                                                            >
                                                                                <Paperclip className="w-3 h-3 shrink-0" />
                                                                                <span className="truncate">{doc.fileName || 'Reporte'}</span>
                                                                            </button>
                                                                            {(!isFinalized || user?.role === 'ADMIN') && (
                                                                                <button
                                                                                    type="button"
                                                                                    disabled={deletingDocId === doc.id}
                                                                                    onClick={() => handleDeleteProcessDocument(doc.id)}
                                                                                    className="text-gray-400 hover:text-red-600 p-0.5 shrink-0"
                                                                                    title="Eliminar documento"
                                                                                >
                                                                                    <X className="w-3 h-3" />
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}

                                                            {(!isFinalized || user?.role === 'ADMIN') && (
                                                                <label className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wide cursor-pointer transition border ${
                                                                    isCurrent
                                                                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600 shadow-sm'
                                                                        : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                                                                }`}>
                                                                    {isUploadingThis ? (
                                                                        <Loader2 className="w-3 h-3 animate-spin" />
                                                                    ) : (
                                                                        <Upload className="w-3 h-3" />
                                                                    )}
                                                                    {isUploadingThis ? 'Subiendo...' : 'Subir Reporte (PDF/Foto)'}
                                                                    <input
                                                                        type="file"
                                                                        accept="application/pdf,image/*"
                                                                        className="hidden"
                                                                        disabled={isUploadingThis}
                                                                        onChange={(e) => {
                                                                            const f = e.target.files?.[0];
                                                                            if (f) handleUploadProcessDocument(procName, f);
                                                                            e.target.value = '';
                                                                        }}
                                                                    />
                                                                </label>
                                                            )}
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* PROCESS HISTORY (TIMELINE) */}
                        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                            <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-8 flex items-center gap-2">
                                <History className="w-5 h-5 text-indigo-500" /> Historial de Auditoría
                            </h3>
                            <div className="space-y-6 relative ml-4 border-l-2 border-gray-50 pl-8">
                                {(audit.processHistory || []).map((step: any, idx: number) => (
                                    <div key={idx} className="relative group">
                                        <div className="absolute -left-[41px] top-1 w-4 h-4 rounded-full bg-white border-4 border-indigo-500 group-last:bg-indigo-500 transition-colors" />
                                        <div>
                                            <div className="flex items-center gap-3 mb-1">
                                                <span className="text-[10px] font-black px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded uppercase tracking-widest">
                                                    {step.action || 'PASO'}
                                                </span>
                                                <span className="text-[10px] font-bold text-gray-400">
                                                    {new Date(step.date).toLocaleString('es-PE')}
                                                </span>
                                            </div>
                                            <p className="text-sm font-bold text-gray-900">{step.notes || `Proceso: ${step.process}`}</p>
                                            {step.previousProcess && (
                                                <p className="text-[11px] text-gray-500 mt-0.5">De {step.previousProcess} ➔ {step.process}</p>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                {(audit.processHistory || []).length === 0 && (
                                    <p className="text-center text-gray-300 font-bold uppercase tracking-widest text-[10px]">No hay historial registrado</p>
                                )}
                            </div>
                        </div>

                        {/* FINALIZED INFO */}
                        {isFinalized && (
                            <div className={`p-8 rounded-[2rem] border ${audit.adminStatus === 'APROBADO' ? 'bg-emerald-50 border-emerald-100' : audit.adminStatus === 'RECHAZADO' ? 'bg-rose-50 border-rose-100' : 'bg-gray-50 border-gray-100'}`}>
                                <div className="flex items-center gap-3 mb-3">
                                    <CheckCircle2 className={`w-6 h-6 ${audit.adminStatus === 'APROBADO' ? 'text-emerald-600' : 'text-gray-400'}`} />
                                    <h3 className={`text-lg font-black uppercase tracking-tight ${audit.adminStatus === 'APROBADO' ? 'text-emerald-900' : 'text-gray-900'}`}>
                                        Auditoría Finalizada {audit.adminStatus === 'APROBADO' ? 'y Aprobada' : audit.adminStatus === 'RECHAZADO' ? 'y Rechazada' : 'en Revisión'}
                                    </h3>
                                </div>
                                <p className="text-gray-600 font-medium text-sm mb-4">
                                    {audit.adminStatus === 'PENDIENTE' ? 'Esperando aprobación del administrador para registro en inventario.' : 
                                     audit.adminStatus === 'APROBADO' ? 'Lote aprobado para ingreso a inventario por logística.' : 
                                     'El administrador ha rechazado esta auditoría. Ver notas arriba.'}
                                </p>
                                <div className="grid grid-cols-3 gap-4">
                                    <div className="bg-white p-4 rounded-2xl text-center shadow-sm">
                                        <p className="text-[10px] font-black text-gray-400 uppercase">1ra Calidad</p>
                                        <p className="text-2xl font-black text-emerald-700">{audit.quantityGood}</p>
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl text-center shadow-sm">
                                        <p className="text-[10px] font-black text-gray-400 uppercase">En Proceso</p>
                                        <p className="text-2xl font-black text-amber-700">{audit.quantityProcess}</p>
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl text-center shadow-sm">
                                        <p className="text-[10px] font-black text-gray-400 uppercase">2da Calidad</p>
                                        <p className="text-2xl font-black text-red-700">{audit.quantitySecond}</p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* RIGHT COLUMN: REPORTES POR PROCESO & EVIDENCES */}
                    <div className="lg:col-span-1 space-y-6">
                        {/* REPORTES / DOCUMENTOS DE TODOS LOS PROCESOS */}
                        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-md font-black text-gray-900 uppercase tracking-tight flex items-center gap-2">
                                    <FileText className="w-5 h-5 text-indigo-500" /> Reportes ({totalProcessDocumentsCount})
                                </h3>
                                <span className="text-[10px] font-black uppercase text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                                    Todos los procesos
                                </span>
                            </div>

                            {/* Botón rápido para subir reporte del proceso actual */}
                            {(!isFinalized || user?.role === 'ADMIN') && (
                                <label className="w-full mb-4 flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider cursor-pointer transition shadow-md shadow-indigo-200">
                                    {uploadingDocForProcess === audit.process ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Upload className="w-4 h-4" />
                                    )}
                                    {uploadingDocForProcess === audit.process
                                        ? `Subiendo a ${audit.process}...`
                                        : `Subir Reporte de ${audit.process}`}
                                    <input
                                        type="file"
                                        accept="application/pdf,image/*"
                                        className="hidden"
                                        disabled={uploadingDocForProcess === audit.process}
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) handleUploadProcessDocument(audit.process, f);
                                            e.target.value = '';
                                        }}
                                    />
                                </label>
                            )}

                            {totalProcessDocumentsCount === 0 ? (
                                <div className="text-center py-6 bg-gray-50/70 rounded-2xl border-2 border-dashed border-gray-100 px-3">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Sin reportes subidos aún</p>
                                    <p className="text-[10px] text-gray-400 mt-1">Puedes subir PDFs o fotos de reporte en cada proceso desde tu PC o celular.</p>
                                </div>
                            ) : (
                                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                                    {allOrderedDocProcessNames.map(procName => {
                                        const docs = Array.isArray(processDocumentsMap[procName]) ? processDocumentsMap[procName] : [];
                                        if (docs.length === 0) return null;
                                        const info = getProcessInfo(procName);
                                        return (
                                            <div key={procName} className="p-3 bg-gray-50/80 rounded-2xl border border-gray-100 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${info.color}`}>
                                                        {procName}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-gray-400">
                                                        {docs.length} {docs.length === 1 ? 'archivo' : 'archivos'}
                                                    </span>
                                                </div>
                                                <div className="space-y-1.5">
                                                    {docs.map((doc: any) => (
                                                        <div key={doc.id} className="flex items-center justify-between gap-2 bg-white px-2.5 py-2 rounded-xl border border-gray-100 shadow-sm">
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewDoc({
                                                                    url: doc.url,
                                                                    fileName: doc.fileName || 'Reporte',
                                                                    fileType: doc.fileType || (doc.url?.toLowerCase().endsWith('.pdf') ? 'pdf' : 'image'),
                                                                    processName: procName
                                                                })}
                                                                className="flex items-center gap-2 min-w-0 flex-1 text-left group"
                                                            >
                                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase shrink-0 ${
                                                                    doc.fileType === 'pdf' || doc.url?.toLowerCase().endsWith('.pdf')
                                                                        ? 'bg-red-50 text-red-600'
                                                                        : 'bg-blue-50 text-blue-600'
                                                                }`}>
                                                                    {doc.fileType === 'pdf' || doc.url?.toLowerCase().endsWith('.pdf') ? 'PDF' : 'IMG'}
                                                                </span>
                                                                <div className="min-w-0">
                                                                    <p className="text-xs font-bold text-gray-800 group-hover:text-indigo-600 truncate">
                                                                        {doc.fileName || 'Reporte'}
                                                                    </p>
                                                                    <p className="text-[9px] text-gray-400 font-medium">
                                                                        {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleString('es-PE') : ''}
                                                                    </p>
                                                                </div>
                                                            </button>
                                                            <div className="flex items-center gap-1 shrink-0">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPreviewDoc({
                                                                        url: doc.url,
                                                                        fileName: doc.fileName || 'Reporte',
                                                                        fileType: doc.fileType || (doc.url?.toLowerCase().endsWith('.pdf') ? 'pdf' : 'image'),
                                                                        processName: procName
                                                                    })}
                                                                    className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                                                                    title="Ver documento"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5" />
                                                                </button>
                                                                {(!isFinalized || user?.role === 'ADMIN') && (
                                                                    <button
                                                                        type="button"
                                                                        disabled={deletingDocId === doc.id}
                                                                        onClick={() => handleDeleteProcessDocument(doc.id)}
                                                                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                                                        title="Eliminar documento"
                                                                    >
                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20 sticky top-24">
                            <h3 className="text-md font-black text-gray-900 uppercase tracking-tight mb-6 flex items-center gap-2">
                                <Camera className="w-5 h-5 text-gray-400" /> Evidencias ({(audit.evidences || []).length})
                            </h3>
                            
                            {(audit.evidences || []).length === 0 ? (
                                <div className="text-center py-10 bg-gray-50/50 rounded-2xl border-2 border-dashed border-gray-100">
                                    <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest italic">Sin evidencia visual</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 gap-3">
                                    {audit.evidences.map((url: string, i: number) => (
                                        <div key={i} className="aspect-square bg-gray-100 rounded-xl overflow-hidden hover:scale-105 transition-transform cursor-pointer">
                                            <img src={url} alt={`Evidencia ${i+1}`} className="w-full h-full object-cover" />
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="mt-8 p-4 bg-blue-50/50 rounded-2xl border border-blue-50">
                                <div className="flex items-start gap-3">
                                    <Info className="w-5 h-5 text-blue-500 flex-shrink-0" />
                                    <div>
                                        <h4 className="text-xs font-black text-blue-900 uppercase mb-1">Nota de Auditoría</h4>
                                        <p className="text-[10px] text-blue-700 leading-relaxed font-medium">
                                            Lote {audit.op} inspeccionado bajo estándares UDP para {audit.process}.
                                            {isFinalized ? ' Auditoría completada.' : ' Auditoría en proceso.'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* MODALS */}
            <AnimatePresence>
                {/* FINALIZE CONFIRMATION MODAL */}
                {showFinalizeModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                        onClick={() => setShowFinalizeModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0, y: 20 }}
                            className="bg-white rounded-[2.5rem] p-8 max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-amber-100 rounded-2xl flex items-center justify-center">
                                        <AlertTriangle className="w-6 h-6 text-amber-600" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">Finalizar Auditoría</h3>
                                        <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">Desglose final de unidades por talla</p>
                                    </div>
                                </div>
                                <button onClick={() => setShowFinalizeModal(false)} className="p-2 hover:bg-gray-100 rounded-xl transition"><X className="w-6 h-6 text-gray-400" /></button>
                            </div>

                            <div className="flex-1 overflow-y-auto space-y-6 pr-2">
                                <div className="grid grid-cols-3 gap-4 mb-4">
                                    <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100 text-center">
                                        <p className="text-[10px] font-black text-emerald-600 uppercase mb-1">Total 1ra</p>
                                        <p className="text-xl font-black text-emerald-900">{sizeBreakdown.reduce((acc, curr) => acc + (Number(curr.qGood) || 0), 0)}</p>
                                    </div>
                                    <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 text-center">
                                        <p className="text-[10px] font-black text-amber-600 uppercase mb-1">Total Proceso</p>
                                        <p className="text-xl font-black text-amber-900">{sizeBreakdown.reduce((acc, curr) => acc + (Number(curr.qProcess) || 0), 0)}</p>
                                    </div>
                                    <div className="bg-rose-50 p-4 rounded-2xl border border-rose-100 text-center">
                                        <p className="text-[10px] font-black text-rose-600 uppercase mb-1">Total 2da</p>
                                        <p className="text-xl font-black text-rose-900">{sizeBreakdown.reduce((acc, curr) => acc + (Number(curr.qSecond) || 0), 0)}</p>
                                    </div>
                                </div>

                                <div className="bg-gray-50 rounded-3xl overflow-hidden border border-gray-100">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-gray-100/50">
                                            <tr>
                                                <th className="px-4 py-3 font-black text-gray-500 uppercase text-[10px]">Prenda / SKU / Talla</th>
                                                <th className="px-4 py-3 font-black text-emerald-600 uppercase text-[10px]">1ra Calidad</th>
                                                <th className="px-4 py-3 font-black text-amber-600 uppercase text-[10px]">En Proceso</th>
                                                <th className="px-4 py-3 font-black text-rose-600 uppercase text-[10px]">2da Calidad</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {sizeBreakdown.map((sz, idx) => {
                                                const itemSku = getGarmentSku(sz);
                                                return (
                                                    <tr key={idx} className="hover:bg-white transition-colors">
                                                        <td className="px-4 py-3">
                                                            <div className="flex flex-col">
                                                                <span className="font-black text-gray-900 text-sm">Talla {sz.size}</span>
                                                                <span className="text-[10px] font-bold text-gray-400 uppercase">{sz.color || audit.sample?.productionColor || 'Único'}</span>
                                                                <span className="inline-block mt-1 text-[9px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded w-fit border border-indigo-100">
                                                                    SKU: {itemSku}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-2 py-3">
                                                            <input 
                                                                type="number" 
                                                                min="0"
                                                                max={sz.total}
                                                                className="w-full px-3 py-2 bg-emerald-50/70 border border-emerald-200 rounded-xl font-black text-emerald-800 text-center focus:ring-2 focus:ring-emerald-500 outline-none transition"
                                                                value={sz.qGood}
                                                                onChange={(e) => {
                                                                    const val = Math.max(0, Number(e.target.value));
                                                                    const newB = [...sizeBreakdown];
                                                                    const row = newB[idx];
                                                                    row.qGood = val;
                                                                    setSizeBreakdown(newB);
                                                                    setQGood(newB.reduce((acc, curr) => acc + (Number(curr.qGood) || 0), 0));
                                                                    setQProcess(newB.reduce((acc, curr) => acc + (Number(curr.qProcess) || 0), 0));
                                                                    setQSecond(newB.reduce((acc, curr) => acc + (Number(curr.qSecond) || 0), 0));
                                                                }}
                                                            />
                                                        </td>
                                                        <td className="px-2 py-3">
                                                            <input 
                                                                type="number" 
                                                                min="0"
                                                                max={sz.total}
                                                                className="w-full px-3 py-2 bg-amber-50/70 border border-amber-200 rounded-xl font-bold text-amber-800 text-center focus:ring-2 focus:ring-amber-500 outline-none transition"
                                                                value={sz.qProcess}
                                                                onChange={(e) => {
                                                                    const val = Math.max(0, Number(e.target.value));
                                                                    const newB = [...sizeBreakdown];
                                                                    const row = newB[idx];
                                                                    row.qProcess = val;
                                                                    setSizeBreakdown(newB);
                                                                    setQGood(newB.reduce((acc, curr) => acc + (Number(curr.qGood) || 0), 0));
                                                                    setQProcess(newB.reduce((acc, curr) => acc + (Number(curr.qProcess) || 0), 0));
                                                                    setQSecond(newB.reduce((acc, curr) => acc + (Number(curr.qSecond) || 0), 0));
                                                                }}
                                                            />
                                                        </td>
                                                        <td className="px-2 py-3">
                                                            <input 
                                                                type="number" 
                                                                min="0"
                                                                max={sz.total}
                                                                className="w-full px-3 py-2 bg-rose-50/70 border border-rose-200 rounded-xl font-bold text-rose-800 text-center focus:ring-2 focus:ring-rose-500 outline-none transition"
                                                                value={sz.qSecond}
                                                                onChange={(e) => {
                                                                    const val = Math.max(0, Number(e.target.value));
                                                                    const newB = [...sizeBreakdown];
                                                                    const row = newB[idx];
                                                                    row.qSecond = val;
                                                                    setSizeBreakdown(newB);
                                                                    setQGood(newB.reduce((acc, curr) => acc + (Number(curr.qGood) || 0), 0));
                                                                    setQProcess(newB.reduce((acc, curr) => acc + (Number(curr.qProcess) || 0), 0));
                                                                    setQSecond(newB.reduce((acc, curr) => acc + (Number(curr.qSecond) || 0), 0));
                                                                }}
                                                            />
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">Observaciones Finales</label>
                                    <textarea 
                                        className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl font-medium text-gray-700 focus:ring-2 focus:ring-indigo-500 outline-none transition resize-none"
                                        rows={3}
                                        placeholder="Escribe aquí cualquier observación sobre el estado del lote..."
                                        value={editObs}
                                        onChange={(e) => setEditObs(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="pt-6 border-t border-gray-100 mt-6 flex gap-3">
                                <button
                                    onClick={() => setShowFinalizeModal(false)}
                                    className="flex-1 py-4 bg-gray-100 text-gray-600 rounded-[1.5rem] font-black uppercase tracking-widest text-xs hover:bg-gray-200 transition active:scale-95"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleFinalize}
                                    disabled={isUpdating || (qGood + qProcess + qSecond) !== audit.totalQuantity}
                                    className="flex-1 py-4 bg-gray-900 text-white rounded-[1.5rem] font-black uppercase tracking-widest text-xs hover:bg-black transition shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-95"
                                >
                                    <Flag className="w-5 h-5" />
                                    {isUpdating ? 'Finalizando...' : 'Confirmar Auditoría'}
                                </button>
                            </div>
                            
                            {(qGood + qProcess + qSecond) !== audit.totalQuantity && (
                                <p className="text-center text-[10px] text-red-500 font-bold mt-3 uppercase tracking-tight">
                                    ⚠️ La suma de unidades ({qGood + qProcess + qSecond}) debe ser igual al total del lote ({audit.totalQuantity})
                                </p>
                            )}
                        </motion.div>
                    </motion.div>
                )}

                {/* MODAL AUDITORÍA FINALIZADA Y ENVIADA A LOGÍSTICA */}
                {showSentToLogisticsModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0, y: 20 }}
                            className="bg-white rounded-[2.5rem] p-8 md:p-10 max-w-xl w-full shadow-2xl relative overflow-hidden text-center"
                        >
                            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto mb-5 shadow-lg shadow-emerald-100">
                                <CheckCircle2 className="w-10 h-10" />
                            </div>

                            <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest border border-emerald-200">
                                Auditoría Finalizada
                            </span>

                            <h3 className="text-2xl font-black text-gray-900 mt-2">¡Información Enviada a Logística!</h3>
                            <p className="text-gray-500 font-medium text-xs mt-1 mb-6">
                                Este lote de producción está listo para ingresar al inventario general.
                            </p>

                            <div className="bg-gray-50/70 p-5 rounded-2xl border border-gray-100 text-left space-y-3 mb-6">
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-gray-400 font-bold uppercase">Orden de Producción:</span>
                                    <span className="font-mono font-black text-indigo-600">OP {audit.op}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-gray-400 font-bold uppercase">Prenda / Producto:</span>
                                    <span className="font-bold text-gray-900">{audit.sample?.name || audit.product?.name || 'Prenda'}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-gray-400 font-bold uppercase">Desglose Confirmado:</span>
                                    <span className="font-bold text-gray-800">
                                        <span className="text-emerald-600">{qGood} en 1ra</span> · <span className="text-rose-600">{qSecond} en 2da</span> {qProcess > 0 && `· ${qProcess} en proc.`}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-gray-400 font-bold uppercase">Costo Total Fabricación:</span>
                                    <span className="font-black text-emerald-600">S/. {processCostsSummary.totalLotCost.toFixed(2)}</span>
                                </div>
                                <div className="pt-2 border-t border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">SKUs asignados por prenda:</span>
                                    <div className="flex flex-wrap gap-1">
                                        {sizeBreakdown.map((sz: any, i: number) => {
                                            const itemSku = getGarmentSku(sz);
                                            return (
                                                <span key={i} className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-gray-200 text-gray-700">
                                                    Talla {sz.size}: {itemSku}
                                                </span>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 bg-indigo-50/60 rounded-2xl border border-indigo-100 text-left mb-6">
                                <p className="text-xs text-indigo-900 font-medium">
                                    💡 <strong>En Logística:</strong> En la sección <strong>Productos &gt; Importar de OP</strong>, Logística ya puede importar esta OP para registrar el producto maestro y cargar el stock con código de barras al inventario.
                                </p>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowSentToLogisticsModal(false)}
                                    className="flex-1 py-3.5 bg-gray-100 text-gray-700 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition"
                                >
                                    Cerrar
                                </button>
                                <button
                                    onClick={() => router.push('/audit')}
                                    className="flex-1 py-3.5 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black transition shadow-lg"
                                >
                                    Ir a Auditorías
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
                {/* ADMIN REVIEW MODAL */}
                {showAdminReviewModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                        onClick={() => setShowAdminReviewModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="bg-white rounded-[2rem] p-8 max-w-lg w-full shadow-2xl"
                            onClick={e => e.stopPropagation()}
                        >
                            <h3 className="text-2xl font-black text-gray-900 mb-2">Revisión de Auditoría</h3>
                            <p className="text-gray-500 font-medium mb-6">
                                Estás a punto de {adminReviewStatus === 'APROBADO' ? 'aprobar' : 'rechazar'} la auditoría #{audit.id.slice(-6).toUpperCase()}.
                            </p>
                            
                            <div className="mb-6">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Cuentanos por qué (Opcional)</label>
                                <textarea
                                    className="w-full p-4 bg-gray-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-gray-800 text-sm h-32 resize-none"
                                    placeholder="Agrega notas o instrucciones para UDP..."
                                    value={adminNotes}
                                    onChange={e => setAdminNotes(e.target.value)}
                                />
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowAdminReviewModal(false)}
                                    className="flex-1 py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleAdminReview}
                                    disabled={isUpdating}
                                    className={`flex-1 py-4 text-white rounded-2xl font-bold transition shadow-xl disabled:opacity-50 ${
                                        adminReviewStatus === 'APROBADO' ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200' : 'bg-rose-600 hover:bg-rose-700 shadow-rose-200'
                                    }`}
                                >
                                    Confirmar {adminReviewStatus === 'APROBADO' ? 'Aprobación' : 'Rechazo'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
                {/* COST CHANGE MODAL */}
                {showCostModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4"
                        onClick={() => setShowCostModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="bg-white rounded-[2.5rem] p-8 md:p-10 max-w-xl w-full shadow-2xl relative overflow-hidden"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="absolute top-0 right-0 p-10 opacity-[0.03] pointer-events-none">
                                <DollarSign className="w-32 h-32 text-gray-900" />
                            </div>

                            <div className="relative z-10">
                                <h3 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 leading-tight">Costo de {pendingProcess}</h3>
                                <p className="text-gray-500 font-medium mb-6 text-sm">
                                    Antes de cambiar a <strong>{pendingProcess}</strong>, puedes vincular un servicio registrado en Logística o ingresar el costo y taller manualmente.
                                </p>

                                {/* SELECTOR DE SERVICIO DE LOGÍSTICA */}
                                <div className="mb-6 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                            <Briefcase className="w-3.5 h-3.5 text-indigo-600" /> Servicio de Logística (Opcional / Auto-completado)
                                        </label>
                                        {selectedServiceForProcess && (
                                            <button 
                                                type="button" 
                                                onClick={() => setSelectedServiceForProcess(null)}
                                                className="text-[11px] text-red-500 hover:text-red-700 font-bold flex items-center gap-1"
                                            >
                                                <X className="w-3.5 h-3.5" /> Desvincular
                                            </button>
                                        )}
                                    </div>

                                    {selectedServiceForProcess ? (
                                        <div className="p-4 bg-indigo-50/70 border-2 border-indigo-200 rounded-2xl flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
                                                    <CheckCircle2 className="w-4 h-4" />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-bold text-gray-900 text-sm">
                                                            {selectedServiceForProcess.selectedItem?.name || selectedServiceForProcess.items?.[0]?.name || 'Servicio registrado'}
                                                        </span>
                                                        {selectedServiceForProcess.op && (
                                                            <span className="text-[10px] bg-indigo-100 text-indigo-800 font-mono font-bold px-2 py-0.5 rounded">
                                                                OP: {selectedServiceForProcess.op}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-0.5">
                                                        Proveedor: <span className="font-semibold text-gray-700">{selectedServiceForProcess.supplier?.name || selectedServiceForProcess.notes || 'Externo'}</span> · Costo: <span className="font-black text-emerald-600">S/. {(Number(selectedServiceForProcess.selectedItem?.price || selectedServiceForProcess.totalAmount) || 0).toFixed(2)}</span>
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="text-[10px] font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-xl shadow-sm border border-indigo-100">
                                                ✓ Se marcará Utilizado
                                            </span>
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            {suggestedServicesForModal.length > 0 && (
                                                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2">
                                                        <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                                                        <span className="text-xs font-bold text-emerald-800">
                                                            Se encontró servicio para OP {audit.op} en Logística: <span className="font-semibold text-emerald-900">{suggestedServicesForModal[0].items?.[0]?.name || suggestedServicesForModal[0].notes || 'Servicio'}</span>
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const srv = suggestedServicesForModal[0];
                                                            const item = srv.items?.[0];
                                                            setSelectedServiceForProcess({ ...srv, selectedItem: item });
                                                            if (srv.supplier?.name || srv.notes) setNewExternalCompany(srv.supplier?.name || srv.notes || '');
                                                            const price = Number(item?.price || srv.totalAmount) || 0;
                                                            if (price) setNewProcessCost(price);
                                                        }}
                                                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm shrink-0"
                                                    >
                                                        Vincular
                                                    </button>
                                                </div>
                                            )}

                                            <div className="relative">
                                                <div className="relative flex items-center">
                                                    <Search className="w-4 h-4 text-gray-400 absolute left-4" />
                                                    <input 
                                                        type="text" 
                                                        placeholder="Buscar servicio registrado en Logística por nombre, OP o proveedor..."
                                                        className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200/60 rounded-xl text-xs font-semibold text-gray-800 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                                                        value={serviceSearchQuery}
                                                        onFocus={() => setShowServiceSearchInModal(true)}
                                                        onChange={(e) => {
                                                            setServiceSearchQuery(e.target.value);
                                                            setShowServiceSearchInModal(true);
                                                        }}
                                                    />
                                                    {showServiceSearchInModal && (
                                                        <button 
                                                            type="button"
                                                            onClick={() => setShowServiceSearchInModal(false)}
                                                            className="absolute right-4 text-gray-400 hover:text-gray-600 text-xs font-bold"
                                                        >
                                                            Cerrar
                                                        </button>
                                                    )}
                                                </div>

                                                <AnimatePresence>
                                                    {showServiceSearchInModal && (
                                                        <motion.div 
                                                            initial={{ opacity: 0, y: 10 }}
                                                            animate={{ opacity: 1, y: 0 }}
                                                            exit={{ opacity: 0, y: 10 }}
                                                            className="absolute z-40 w-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl p-3 max-h-56 overflow-y-auto"
                                                        >
                                                            {filteredModalServices.length === 0 ? (
                                                                <div className="p-3 text-center">
                                                                    <p className="text-gray-400 text-xs font-bold">No se encontraron servicios disponibles en Logística</p>
                                                                    <p className="text-gray-400 text-[11px] mt-1">Puedes ingresar el taller y costo manualmente abajo</p>
                                                                </div>
                                                            ) : (
                                                                <div className="space-y-1">
                                                                    {filteredModalServices.map(srv => {
                                                                        const item = srv.items?.[0];
                                                                        const isForCurrentOp = audit.op && srv.op && srv.op.toLowerCase().trim() === audit.op.toLowerCase().trim();
                                                                        const isAlreadyUsed = srv.isUsed;

                                                                        return (
                                                                            <button 
                                                                                key={srv.id}
                                                                                type="button"
                                                                                disabled={isAlreadyUsed}
                                                                                onClick={() => {
                                                                                    setSelectedServiceForProcess({ ...srv, selectedItem: item });
                                                                                    if (srv.supplier?.name || srv.notes) setNewExternalCompany(srv.supplier?.name || srv.notes || '');
                                                                                    const price = Number(item?.price || srv.totalAmount) || 0;
                                                                                    if (price) setNewProcessCost(price);
                                                                                    setShowServiceSearchInModal(false);
                                                                                }}
                                                                                className={`w-full p-2.5 text-left rounded-xl transition flex items-center justify-between ${
                                                                                    isAlreadyUsed
                                                                                        ? 'opacity-50 bg-gray-50 cursor-not-allowed'
                                                                                        : isForCurrentOp 
                                                                                            ? 'bg-indigo-50/70 hover:bg-indigo-100/70 border border-indigo-200' 
                                                                                            : 'hover:bg-gray-50 border border-transparent'
                                                                                }`}
                                                                            >
                                                                                <div>
                                                                                    <div className="flex items-center gap-2">
                                                                                        <span className="font-bold text-gray-900 text-xs">{item?.name || 'Servicio'}</span>
                                                                                        {srv.op && (
                                                                                            <span className={`text-[10px] font-mono font-black px-1.5 py-0.2 rounded ${isForCurrentOp ? 'bg-indigo-200 text-indigo-900' : 'bg-gray-100 text-gray-700'}`}>
                                                                                                OP: {srv.op}
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                    <p className="text-[11px] text-gray-500 mt-0.5">
                                                                                        {srv.supplier?.name || srv.notes || 'Externo'}
                                                                                    </p>
                                                                                </div>
                                                                                <div className="text-right">
                                                                                    <span className="text-xs font-black text-emerald-600 block">
                                                                                        S/. {(Number(item?.price || srv.totalAmount) || 0).toFixed(2)}
                                                                                    </span>
                                                                                    {isAlreadyUsed ? (
                                                                                        <span className="text-[9px] font-bold text-purple-600">Ya utilizado</span>
                                                                                    ) : (
                                                                                        <span className="text-[9px] font-bold text-indigo-600 hover:underline">Seleccionar</span>
                                                                                    )}
                                                                                </div>
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-4">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                                            <Building2 className="w-3.5 h-3.5" /> Empresa del Proceso / Taller
                                        </label>
                                        <input 
                                            type="text" 
                                            placeholder="Nombre del taller o empresa..."
                                            className="w-full px-5 py-3.5 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 font-bold text-gray-900 text-sm transition shadow-inner"
                                            value={newExternalCompany}
                                            onChange={(e) => setNewExternalCompany(e.target.value)}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                                            <span className="text-emerald-500 font-black">S/.</span> Costo Unitario (por prenda)
                                        </label>
                                        <input 
                                            type="number" 
                                            step="0.01"
                                            placeholder="Ej: 2.50"
                                            className="w-full px-5 py-3.5 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 font-black text-gray-900 text-xl transition shadow-inner"
                                            value={newProcessCost || ''}
                                            onChange={(e) => setNewProcessCost(parseFloat(e.target.value) || 0)}
                                            autoFocus
                                        />
                                    </div>
                                </div>

                                <div className="flex gap-4 mt-8">
                                    <button
                                        onClick={() => setShowCostModal(false)}
                                        className="flex-1 py-3.5 bg-gray-100 text-gray-500 rounded-2xl font-bold hover:bg-gray-200 transition text-sm"
                                    >
                                        Atrás
                                    </button>
                                    <button
                                        onClick={() => handleUpdateProgress(pendingProcess, newProcessCost, newExternalCompany, selectedServiceForProcess?.id)}
                                        disabled={!newProcessCost || isSaving}
                                        className="flex-[2] py-3.5 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black transition shadow-xl shadow-gray-200 disabled:opacity-50 flex items-center justify-center gap-2"
                                    >
                                        <Check className="w-4 h-4" />
                                        {isSaving ? 'Actualizando...' : 'Confirmar Cambio'}
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}

                {/* BARCODE MODAL */}
                {showBarcode && audit.sample && (
                    <OPBarcodeModal 
                        onClose={() => setShowBarcode(false)}
                        sample={audit.sample}
                    />
                )}

                {/* PROCESS REPORT DOCUMENT PREVIEW MODAL */}
                {previewDoc && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[70] flex items-center justify-center p-4"
                        onClick={() => setPreviewDoc(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="p-4 bg-slate-900 text-white flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <FileText className="w-5 h-5 text-indigo-400 shrink-0" />
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold truncate">{previewDoc.fileName}</p>
                                        {previewDoc.processName && (
                                            <p className="text-[10px] font-black uppercase tracking-wider text-indigo-300">
                                                Reporte de {previewDoc.processName} · OP {audit.op}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <a
                                        href={getImageUrl(previewDoc.url)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" /> Abrir / Descargar
                                    </a>
                                    <button
                                        onClick={() => setPreviewDoc(null)}
                                        className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                            <div className="p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center">
                                {previewDoc.fileType === 'pdf' || previewDoc.url.toLowerCase().endsWith('.pdf') ? (
                                    <iframe
                                        src={getImageUrl(previewDoc.url)}
                                        className="w-full h-[72vh] rounded-xl border border-slate-200 bg-white"
                                        title={previewDoc.fileName}
                                    />
                                ) : (
                                    <img
                                        src={getImageUrl(previewDoc.url)}
                                        alt={previewDoc.fileName}
                                        className="max-h-[72vh] object-contain rounded-xl shadow-md mx-auto"
                                    />
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </Layout>
    );
}
