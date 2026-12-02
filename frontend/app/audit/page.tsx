'use client';

import { useState, useEffect, useMemo, Fragment } from 'react';
import { Layout } from '../../components/common/Layout';
import { useAuth } from '../../hooks/useAuth';
import api from '../../lib/axios';
import {
    ClipboardCheck,
    Plus,
    Search,
    Filter,
    FileText,
    Calendar,
    Clock,
    User as UserIcon,
    AlertCircle,
    CheckCircle2,
    XCircle,
    ChevronRight,
    Download,
    Eye,
    MoreHorizontal,
    Box,
    CheckSquare,
    AlertTriangle,
    CheckCircle,
    Settings,
    Trash2,
    X,
    Sparkles,
    Layers,
    Loader2,
    ArrowUp,
    ArrowDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

const formatDate = (dateString: string) => {
    if (!dateString) return '';
    if (dateString.endsWith('T00:00:00.000Z')) {
        return new Date(dateString).toLocaleDateString('es-PE', { timeZone: 'UTC' });
    }
    return new Date(dateString).toLocaleDateString('es-PE');
};

const DEFAULT_PROCESSES = [
    { id: 'default-corte', name: 'Corte', color: 'orange', sortOrder: 1 },
    { id: 'default-bordado', name: 'Bordado', color: 'pink', sortOrder: 2 },
    { id: 'default-confeccion', name: 'Confección', color: 'blue', sortOrder: 3 },
    { id: 'default-lavado', name: 'Lavado', color: 'cyan', sortOrder: 4 },
    { id: 'default-acabados', name: 'Acabados', color: 'purple', sortOrder: 5 },
];

const COLOR_BADGE_MAP: Record<string, { badge: string; dot: string; label: string }> = {
    orange: { badge: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500', label: 'Naranja' },
    blue: { badge: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500', label: 'Azul' },
    pink: { badge: 'bg-pink-100 text-pink-700', dot: 'bg-pink-500', label: 'Rosa' },
    cyan: { badge: 'bg-cyan-100 text-cyan-700', dot: 'bg-cyan-500', label: 'Celeste' },
    purple: { badge: 'bg-purple-100 text-purple-700', dot: 'bg-purple-500', label: 'Morado' },
    emerald: { badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500', label: 'Verde' },
    amber: { badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500', label: 'Ámbar' },
    rose: { badge: 'bg-rose-100 text-rose-700', dot: 'bg-rose-500', label: 'Rojo' },
    indigo: { badge: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-500', label: 'Índigo' },
};

const PROCESS_INFO: Record<string, { color: string; icon: any }> = {
    'Corte': { color: 'bg-orange-100 text-orange-700', icon: Box },
    'Confección': { color: 'bg-blue-100 text-blue-700', icon: CheckSquare },
    'Bordado': { color: 'bg-pink-100 text-pink-700', icon: Sparkles },
    'Lavado': { color: 'bg-cyan-100 text-cyan-700', icon: Search },
    'Acabados': { color: 'bg-purple-100 text-purple-700', icon: FileText },
};

export default function AuditPage() {
    const { user } = useAuth();
    const router = useRouter();
    const [audits, setAudits] = useState<any[]>([]);
    const [auditProcesses, setAuditProcesses] = useState<any[]>(DEFAULT_PROCESSES);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [processFilter, setProcessFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('ALL');

    // Admin Processes Modal
    const [showProcessesModal, setShowProcessesModal] = useState(false);
    const [newProcessName, setNewProcessName] = useState('');
    const [newProcessColor, setNewProcessColor] = useState('indigo');
    const [newProcessOrder, setNewProcessOrder] = useState<string>('');
    const [isSavingProcess, setIsSavingProcess] = useState(false);
    const [isReorderingProcesses, setIsReorderingProcesses] = useState(false);
    const [deletingProcessId, setDeletingProcessId] = useState<string | null>(null);
    const [orderDrafts, setOrderDrafts] = useState<Record<string, string>>({});

    useEffect(() => {
        fetchAudits();
        fetchProcesses();
    }, []);

    const fetchProcesses = async () => {
        try {
            const resp = await api.get('/process-audits/processes');
            if (Array.isArray(resp.data) && resp.data.length > 0) {
                setAuditProcesses(resp.data);
                const drafts: Record<string, string> = {};
                resp.data.forEach((p: any, i: number) => {
                    drafts[p.id] = String(p.sortOrder ?? i + 1);
                });
                setOrderDrafts(drafts);
            }
        } catch (error) {
            console.error('Error fetching audit processes:', error);
        }
    };

    const handleCreateProcess = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newProcessName.trim()) {
            toast.error('Ingresa el nombre del proceso');
            return;
        }
        setIsSavingProcess(true);
        try {
            const parsedOrder = newProcessOrder.trim() !== '' ? Number(newProcessOrder) : undefined;
            await api.post('/process-audits/processes', {
                name: newProcessName.trim(),
                color: newProcessColor,
                sortOrder: parsedOrder,
            });
            toast.success(`Proceso "${newProcessName.trim()}" agregado`);
            setNewProcessName('');
            setNewProcessOrder('');
            setNewProcessColor('indigo');
            await fetchProcesses();
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Error al agregar el proceso');
        } finally {
            setIsSavingProcess(false);
        }
    };

    const handleMoveProcess = async (index: number, direction: 'up' | 'down') => {
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= auditProcesses.length) return;

        const reordered = [...auditProcesses];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(targetIndex, 0, moved);

        const payloadItems = reordered.map((p, idx) => ({
            id: p.id,
            sortOrder: idx + 1,
        }));

        setAuditProcesses(reordered.map((p, idx) => ({ ...p, sortOrder: idx + 1 })));
        setIsReorderingProcesses(true);
        try {
            await api.patch('/process-audits/processes/reorder', { items: payloadItems });
            toast.success('Orden actualizado');
            await fetchProcesses();
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Error al cambiar orden');
            await fetchProcesses();
        } finally {
            setIsReorderingProcesses(false);
        }
    };

    const handleSaveProcessOrder = async (proc: any) => {
        const raw = orderDrafts[proc.id];
        const num = Number(raw);
        if (raw === undefined || isNaN(num) || num === Number(proc.sortOrder)) return;
        setIsReorderingProcesses(true);
        try {
            await api.patch(`/process-audits/processes/${proc.id}`, { sortOrder: num });
            toast.success(`Orden de "${proc.name}" actualizado a ${num}`);
            await fetchProcesses();
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Error al actualizar orden');
            await fetchProcesses();
        } finally {
            setIsReorderingProcesses(false);
        }
    };

    const handleDeleteProcess = async (proc: any) => {
        if (!confirm(`¿Eliminar el proceso "${proc.name}" de la lista? (Las auditorías anteriores que ya usaron este proceso no se borrarán.)`)) return;
        setDeletingProcessId(proc.id);
        try {
            await api.delete(`/process-audits/processes/${proc.id}`);
            toast.success(`Proceso "${proc.name}" eliminado`);
            await fetchProcesses();
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Error al eliminar el proceso');
        } finally {
            setDeletingProcessId(null);
        }
    };

    const getProcessDisplay = (procName: string) => {
        if (PROCESS_INFO[procName]) return PROCESS_INFO[procName];
        const found = auditProcesses.find(p => p.name.toLowerCase() === (procName || '').toLowerCase());
        const badgeColor = found?.color && COLOR_BADGE_MAP[found.color]
            ? COLOR_BADGE_MAP[found.color].badge
            : 'bg-indigo-100 text-indigo-700';
        return { color: badgeColor, icon: Layers };
    };

    const fetchAudits = async () => {
        try {
            const resp = await api.get('/process-audits');
            setAudits(resp.data || []);
        } catch (error) {
            console.error('Error fetching audits:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const filteredAudits = useMemo(() => {
        return audits.filter(a => {
            const matchesSearch = 
                a.op.toLowerCase().includes(searchTerm.toLowerCase()) || 
                (a.product?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (a.sample?.name || '').toLowerCase().includes(searchTerm.toLowerCase());
            const matchesProcess = processFilter === 'ALL' || a.process === processFilter;
            const matchesStatus = statusFilter === 'ALL' || a.result === statusFilter || a.status === statusFilter;
            return matchesSearch && matchesProcess && matchesStatus;
        });
    }, [audits, searchTerm, processFilter, statusFilter]);

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'CONFORME':
                return <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 tracking-wider">CONFORME</span>;
            case 'OBSERVACION':
                return <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-700 tracking-wider">OBSERVACIÓN</span>;
            case 'NO_CONFORME':
                return <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-red-100 text-red-700 tracking-wider">NO CONFORME</span>;
            default:
                return <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-gray-100 text-gray-700 tracking-wider">{status}</span>;
        }
    };

    const getApprovalStatusBadge = (status: string) => {
        switch (status) {
            case 'APROBADO':
                return <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600"><CheckCircle className="w-3 h-3" /> APROBADO COMERCIAL</span>;
            case 'RECHAZADO':
                return <span className="flex items-center gap-1 text-[10px] font-bold text-red-600"><XCircle className="w-3 h-3" /> RECHAZADO COMERCIAL</span>;
            default:
                return <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600"><Clock className="w-3 h-3" /> PENDIENTE APROBACIÓN</span>;
        }
    };

    return (
        <Layout>
            <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Auditoría de Procesos (UDP)</h1>
                    <p className="text-gray-500 mt-1 flex items-center gap-2">
                        <ClipboardCheck className="w-4 h-4 text-indigo-500" />
                        Aseguramiento de calidad en línea de producción
                    </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                    {user?.role === 'ADMIN' && (
                        <button
                            onClick={() => setShowProcessesModal(true)}
                            className="flex items-center gap-2 bg-white text-gray-800 border border-gray-200 px-5 py-3 rounded-2xl font-bold shadow-sm hover:bg-gray-50 hover:border-indigo-200 hover:text-indigo-700 transition active:scale-95"
                        >
                            <Settings className="w-5 h-5 text-indigo-600" /> Procesos
                        </button>
                    )}
                    <button 
                        onClick={() => router.push('/audit/new')}
                        className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition active:scale-95"
                    >
                        <Plus className="w-5 h-5" /> Nueva Auditoría
                    </button>
                </div>
            </div>

            {/* FILTROS */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="relative col-span-1 md:col-span-2">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input 
                        type="text" 
                        placeholder="Buscar por OP o Producto..." 
                        className="w-full pl-12 pr-4 py-3.5 bg-white border border-gray-100 rounded-2xl shadow-sm focus:ring-2 focus:ring-indigo-500 outline-none transition"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                
                <div className="relative">
                    <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <select 
                        className="w-full pl-10 pr-4 py-3.5 bg-white border border-gray-100 rounded-2xl shadow-sm outline-none appearance-none font-semibold text-gray-700"
                        value={processFilter}
                        onChange={(e) => setProcessFilter(e.target.value)}
                    >
                        <option value="ALL">Todos los Procesos</option>
                        {auditProcesses.map((proc) => (
                            <option key={proc.id || proc.name} value={proc.name}>{proc.name}</option>
                        ))}
                    </select>
                </div>

                <div className="relative">
                    <AlertCircle className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <select 
                        className="w-full pl-10 pr-4 py-3.5 bg-white border border-gray-100 rounded-2xl shadow-sm outline-none appearance-none font-semibold text-gray-700"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="ALL">Todos los Estados</option>
                        <option value="CONFORME">Conforme</option>
                        <option value="OBSERVACION">Observación</option>
                        <option value="NO_CONFORME">No Conforme</option>
                        <option value="EN_PROCESO">En Proceso</option>
                        <option value="FINALIZADO">Finalizado</option>
                    </select>
                </div>
            </div>

            {/* CONTENT */}
            <div className="bg-white rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden">
                {isLoading ? (
                    <div className="p-12 space-y-4">
                        {[1, 2, 3].map(i => <div key={i} className="h-20 bg-gray-50 animate-pulse rounded-2xl" />)}
                    </div>
                ) : filteredAudits.length === 0 ? (
                    <div className="p-20 text-center">
                        <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
                            <ClipboardCheck className="w-12 h-12 text-gray-200" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-2">No se encontraron auditorías</h3>
                        <p className="text-gray-400 mb-8 max-w-sm mx-auto">Realiza tu primera auditoría de proceso para comenzar a registrar el control de calidad.</p>
                        <button 
                            onClick={() => router.push('/audit/new')}
                            className="bg-gray-900 text-white px-8 py-3.5 rounded-2xl font-bold hover:bg-black transition shadow-xl shadow-gray-200"
                        >
                            Comenzar Auditoría
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50/50 border-b border-gray-100">
                                <tr>
                                    <th className="px-8 py-5 text-[11px] font-black uppercase tracking-widest text-gray-400">Proceso / OP</th>
                                    <th className="px-8 py-5 text-[11px] font-black uppercase tracking-widest text-gray-400">Producto</th>
                                    <th className="px-8 py-5 text-[11px] font-black uppercase tracking-widest text-gray-400">Fecha / Auditor</th>
                                    <th className="px-8 py-5 text-[11px] font-black uppercase tracking-widest text-gray-400 text-center">Resultado</th>
                                    <th className="px-8 py-5 text-[11px] font-black uppercase tracking-widest text-gray-400 text-center">Estado</th>
                                    <th className="px-8 py-5 text-right"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredAudits.map((audit) => {
                                    const proc = getProcessDisplay(audit.process);
                                    const Icon = proc.icon;
                                    
                                    return (
                                        <motion.tr 
                                            key={audit.id} 
                                            initial={{ opacity: 0 }} 
                                            animate={{ opacity: 1 }}
                                            className="group hover:bg-gray-50/80 transition-all cursor-pointer"
                                            onClick={() => router.push(`/audit/${audit.id}`)}
                                        >
                                            <td className="px-8 py-6">
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-12 h-12 rounded-2xl ${proc.color} flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform`}>
                                                        <Icon className="w-6 h-6" />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-black text-gray-900 uppercase">{audit.process}</p>
                                                        <p className="text-xs font-bold text-indigo-600 font-mono tracking-tighter mt-0.5">{audit.op}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <p className="font-bold text-gray-900 text-sm">
                                                    {audit.product?.name || audit.sample?.name || 'Item Desconocido'}
                                                </p>
                                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tight mt-0.5">
                                                    {audit.product?.sku || (audit.sample ? `SAMP-${audit.sample.id.slice(-4).toUpperCase()}` : '---')}
                                                    {audit.sample && <span className="ml-2 text-amber-500 bg-amber-50 px-1 rounded">MUESTRA</span>}
                                                </p>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className="flex items-center gap-1.5 text-sm text-gray-700 font-semibold">
                                                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                                    {formatDate(audit.auditDate)}
                                                </div>
                                                <div className="flex items-center gap-1.5 text-xs text-gray-400 mt-1">
                                                    <UserIcon className="w-3.5 h-3.5" />
                                                    {audit.inspector?.name}
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                {getStatusBadge(audit.result)}
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider ${
                                                    audit.status === 'FINALIZADO' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                                                }`}>
                                                    {audit.logisticsStatus === 'RECIBIDO' ? '✅ COMPLETADO' : audit.status === 'FINALIZADO' ? '✅ FINALIZADO' : '🔄 EN PROCESO'}
                                                </span>
                                            </td>
                                            <td className="px-8 py-6 text-right">
                                                <div className="flex justify-end bg-gray-100/50 w-fit ml-auto p-2 rounded-xl group-hover:bg-indigo-600 transition-colors group-hover:text-white text-gray-400 border border-transparent group-hover:shadow-lg group-hover:shadow-indigo-200">
                                                    <ChevronRight className="w-5 h-5" />
                                                </div>
                                            </td>
                                        </motion.tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* MODAL GESTIONAR PROCESOS (ADMIN) */}
            <AnimatePresence>
                {showProcessesModal && user?.role === 'ADMIN' && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-gray-100 overflow-hidden"
                        >
                            <div className="p-6 bg-indigo-600 text-white flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                                        <Settings className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-black tracking-tight">Procesos de Auditoría</h2>
                                        <p className="text-xs text-indigo-100 font-medium">
                                            Agrega o elimina los procesos disponibles para cambiar de etapa en UDP
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowProcessesModal(false)}
                                    className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* Formulario agregar proceso */}
                                <form onSubmit={handleCreateProcess} className="bg-gray-50 p-4 rounded-2xl border border-gray-200/80 space-y-3">
                                    <label className="text-xs font-black uppercase tracking-wider text-gray-700 block">
                                        Agregar Nuevo Proceso
                                    </label>
                                    <div className="flex flex-col sm:flex-row gap-2.5">
                                        <input
                                            type="text"
                                            placeholder="Ej: Estampado, Planchado, Ojal y Botón..."
                                            value={newProcessName}
                                            onChange={(e) => setNewProcessName(e.target.value)}
                                            className="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-indigo-500"
                                        />
                                        <input
                                            type="number"
                                            min={1}
                                            placeholder={`Orden (${auditProcesses.length + 1})`}
                                            value={newProcessOrder}
                                            onChange={(e) => setNewProcessOrder(e.target.value)}
                                            title="Número de orden en el que aparecerá este proceso"
                                            className="w-full sm:w-28 px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-black text-center text-indigo-700 outline-none focus:ring-2 focus:ring-indigo-500"
                                        />
                                        <button
                                            type="submit"
                                            disabled={isSavingProcess || !newProcessName.trim()}
                                            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition disabled:opacity-50"
                                        >
                                            {isSavingProcess ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                                            Agregar
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap pt-1">
                                        <span className="text-[11px] font-bold text-gray-500">Color:</span>
                                        {Object.entries(COLOR_BADGE_MAP).map(([colorKey, cfg]) => (
                                            <button
                                                key={colorKey}
                                                type="button"
                                                onClick={() => setNewProcessColor(colorKey)}
                                                title={cfg.label}
                                                className={`w-6 h-6 rounded-full ${cfg.dot} transition transform ${
                                                    newProcessColor === colorKey ? 'scale-125 ring-2 ring-offset-2 ring-gray-700' : 'opacity-70 hover:opacity-100'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </form>

                                {/* Lista de procesos actuales */}
                                <div>
                                    <div className="flex items-center justify-between mb-2.5">
                                        <h3 className="text-xs font-black uppercase tracking-wider text-gray-500">
                                            Procesos Activos ({auditProcesses.length})
                                        </h3>
                                        <span className="text-[10px] text-gray-400 font-semibold">
                                            Aparecen al crear y cambiar procesos en UDP
                                        </span>
                                    </div>

                                    <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-2xl">
                                        {auditProcesses.map((proc, idx) => {
                                            const display = getProcessDisplay(proc.name);
                                            const Icon = display.icon;
                                            return (
                                                <div key={proc.id || proc.name} className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-gray-50 transition">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="flex flex-col gap-0.5">
                                                            <button
                                                                type="button"
                                                                disabled={idx === 0 || isReorderingProcesses}
                                                                onClick={() => handleMoveProcess(idx, 'up')}
                                                                className="p-0.5 text-gray-400 hover:text-indigo-600 disabled:opacity-25 transition"
                                                                title="Subir orden"
                                                            >
                                                                <ArrowUp className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={idx === auditProcesses.length - 1 || isReorderingProcesses}
                                                                onClick={() => handleMoveProcess(idx, 'down')}
                                                                className="p-0.5 text-gray-400 hover:text-indigo-600 disabled:opacity-25 transition"
                                                                title="Bajar orden"
                                                            >
                                                                <ArrowDown className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            value={orderDrafts[proc.id] ?? String(proc.sortOrder ?? idx + 1)}
                                                            onChange={(e) => setOrderDrafts(prev => ({ ...prev, [proc.id]: e.target.value }))}
                                                            onBlur={() => handleSaveProcessOrder(proc)}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    e.preventDefault();
                                                                    handleSaveProcessOrder(proc);
                                                                }
                                                            }}
                                                            disabled={isReorderingProcesses}
                                                            title="Número de orden (presiona Enter o sal del campo para guardar)"
                                                            className="w-12 px-1.5 py-1 bg-indigo-50/70 border border-indigo-200 rounded-lg text-xs font-black text-center text-indigo-800 outline-none focus:ring-2 focus:ring-indigo-500"
                                                        />
                                                        <div className={`w-9 h-9 rounded-xl ${display.color} flex items-center justify-center shrink-0`}>
                                                            <Icon className="w-4 h-4" />
                                                        </div>
                                                        <span className="text-sm font-black text-gray-900 uppercase truncate">
                                                            {proc.name}
                                                        </span>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        disabled={deletingProcessId === proc.id || auditProcesses.length <= 1}
                                                        onClick={() => handleDeleteProcess(proc)}
                                                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition disabled:opacity-30 shrink-0"
                                                        title="Eliminar proceso"
                                                    >
                                                        {deletingProcessId === proc.id ? (
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                        ) : (
                                                            <Trash2 className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </Layout>
    );
}
