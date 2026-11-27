// frontend/app/products/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useProducts } from '../../../hooks/useProducts';
import { useInventory } from '../../../hooks/useInventory';
import { Layout } from '../../../components/common/Layout';
import api from '../../../lib/axios';
import toast from 'react-hot-toast';
import { ProductBarcode } from '../../../components/products/Barcode';
import { getUnitSymbol } from '../../../utils/units';

const SERVER_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace('/api', '');

const getImageUrl = (url: string) => {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('data:')) return url;
  return `${SERVER_URL}${url}`;
};
import { 
  ArrowLeft,
  Edit,
  Trash2,
  Package,
  DollarSign,
  Layers,
  Tag,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
  Printer,
  Download,
  History,
  X,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { BarcodeModal } from '../../../components/products/BarcodeModal';
import { LinkOpModal } from '../../../components/products/LinkOpModal';

export default function ProductDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { deleteProduct, isDeleting } = useProducts();
  const { registerMovement } = useInventory();
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [movementType, setMovementType] = useState<'ENTRY' | 'EXIT'>('ENTRY');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState('');
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [variantForBarcode, setVariantForBarcode] = useState<any>(null);
  const [showImageZoom, setShowImageZoom] = useState(false);
  const [showLinkOpModal, setShowLinkOpModal] = useState(false);

  const fetchProductDetail = async () => {
    try {
      const resp = await api.get(`/products/${params.id}`);
      setProduct(resp.data);
    } catch (error) {
      console.error('Error fetching product details:', error);
      toast.error('Error al cargar detalles del producto');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProductDetail();
  }, [params.id]);

  const handleDelete = async () => {
    try {
      await deleteProduct(params.id);
      router.push('/products');
    } catch (error) {
      console.error('Error deleting product:', error);
    }
  };

  const handleMovement = async () => {
    if (!selectedVariant) return;
    
    try {
      await registerMovement({
        variantId: selectedVariant.id,
        type: movementType,
        quantity,
        reason,
        reference: reference || undefined
      });
      
      setShowMovementModal(false);
      setSelectedVariant(null);
      setQuantity(1);
      setReason('');
      setReference('');
      
      // Actualizar producto
      fetchProductDetail();
    } catch (error) {
      console.error('Error al registrar movimiento:', error);
    }
  };

  if (loading || !product) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-96">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-600 border-t-transparent"></div>
        </div>
      </Layout>
    );
  }

  const totalStock = product.variants.reduce((sum: number, v: any) => sum + v.stock, 0);
  const totalValue = product.variants.reduce((sum: number, v: any) => sum + (v.stock * product.purchasePrice), 0);
  const hasLowStock = product.variants.some((v: any) => v.stock <= product.minStock);

  return (
    <Layout>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/products"
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
            <p className="text-gray-600">
              SKU: {product.sku} | 
              Categoría: {product.category}
              {product.op && (
                <> | <span className="text-indigo-600 font-bold">OP: {product.op}</span></>
              )}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/products/${product.id}/edit`}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <Edit className="w-4 h-4 mr-2" />
            Editar
          </Link>
          <button
            onClick={() => setShowDeleteModal(true)}
            className="inline-flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Eliminar
          </button>
        </div>
      </div>

      {/* Alertas de stock bajo */}
      {hasLowStock && (
        <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-600" />
            <div>
              <p className="text-yellow-800 font-medium">
                Hay variantes con stock bajo
              </p>
              <p className="text-yellow-600 text-sm">
                Revisa las variantes marcadas en amarillo
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Lote de Origen para Productos de Segunda */}
      {product.inventoryType === 'SEGUNDA' && (
        <div className="mb-6 p-5 bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-blue-500/10 rounded-2xl border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm animate-fade-in">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-amber-500 text-white rounded-2xl shadow-md shadow-amber-500/20">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  Prenda de Segunda
                </span>
                {product.op ? (
                  <span className="text-xs font-black font-mono px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                    Lote de Origen: OP {product.op}
                  </span>
                ) : (
                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    Sin OP de primera vinculada
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-600 mt-1">
                {product.op
                  ? `Esta prenda proviene del lote de primera calidad OP ${product.op}. Los costos y SKUs de variantes están sincronizados con la producción.`
                  : 'Conecta este producto a su OP de primera calidad para sincronizar su costo unitario de producción y trazabilidad de lote.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowLinkOpModal(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-500/20 transition flex-shrink-0 cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
            {product.op ? 'Cambiar OP de Origen' : 'Conectar a OP de Primera'}
          </button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Package className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-sm text-gray-500">Stock Total</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {totalStock} <span className="text-sm font-normal text-gray-500">{getUnitSymbol(product.unit)}</span>
          </p>
          <div className="flex items-center justify-between text-xs mt-1">
            <span className="text-gray-400">{product.variants.length} variantes</span>
            {product.weight !== null && product.weight !== undefined && Number(product.weight) > 0 && (
              <span className="font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200" title="Peso total del stock actual">
                {parseFloat((Number(product.weight) * Number(totalStock)).toFixed(5))} kg
              </span>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-green-100 rounded-lg">
              <DollarSign className="w-5 h-5 text-green-600" />
            </div>
            <span className="text-sm text-gray-500">
              {['TERMINADOS', 'PROCESO', 'SEGUNDA'].includes(product.inventoryType) ? 'Costo de Producción' : 'Precio de Compra'}
            </span>
          </div>
          <p className="text-2xl font-bold text-gray-900">S/ {product.purchasePrice}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Tag className="w-5 h-5 text-purple-600" />
            </div>
            <span className="text-sm text-gray-500">Precio Venta</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">S/ {product.realPrice}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-pink-100 rounded-lg">
              <Tag className="w-5 h-5 text-pink-600" />
            </div>
            <span className="text-sm text-gray-500">Precio Sugerido</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">S/ {product.sellingPrice}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <Layers className="w-5 h-5 text-yellow-600" />
            </div>
            <span className="text-sm text-gray-500">Valor Total</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">S/ {totalValue.toFixed(2)}</p>
        </div>
      </div>

      {/* Variantes */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-8">
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">Variantes del Producto</h2>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {product.variants.length === 0 ? (
              <div className="col-span-full py-8 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200 p-6">
                <p className="text-sm font-semibold text-gray-700 mb-1">
                  Este producto no tiene variantes registradas (SKUs pendientes).
                </p>
                <p className="text-xs text-gray-500 mb-4">
                  {product.op
                    ? 'Este producto tiene una OP asignada. Puedes generar automáticamente todas las variantes con sus SKUs correspondientes.'
                    : 'Las variantes se generarán automáticamente al registrar o conectar su Orden de Producción (OP).'}
                </p>

                {product.op && (
                  <div className="mb-6 flex justify-center">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.post(`/products/${product.id}/link-op`, { op: product.op, syncPrices: true });
                          toast.success('Variantes y SKUs generados exitosamente');
                          fetchProductDetail();
                        } catch (err: any) {
                          toast.error(err.response?.data?.message || 'Error al generar variantes');
                        }
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-500/25 transition cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" /> Generar Variantes y SKUs de OP {product.op}
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap gap-6 justify-center text-xs">
                  <div className="bg-white px-4 py-2.5 rounded-xl border border-gray-200 shadow-sm text-left min-w-[150px]">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Tallas del Producto</span>
                    <div className="flex gap-1.5 flex-wrap">
                      {product.sizes && product.sizes.length > 0 ? (
                        product.sizes.map((s: string) => (
                          <span key={s} className="px-2 py-0.5 bg-gray-100 text-gray-700 font-bold rounded">{s}</span>
                        ))
                      ) : (
                        <span className="text-gray-400 italic">Ninguna talla seleccionada</span>
                      )}
                    </div>
                  </div>
                  <div className="bg-white px-4 py-2.5 rounded-xl border border-gray-200 shadow-sm text-left min-w-[150px]">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Colores del Producto</span>
                    <div className="flex gap-1.5 flex-wrap">
                      {product.colors && product.colors.length > 0 ? (
                        product.colors.map((c: string) => (
                          <span key={c} className="px-2 py-0.5 bg-gray-100 text-gray-700 font-bold rounded capitalize">{c}</span>
                        ))
                      ) : (
                        <span className="text-gray-400 italic">Ningún color ingresado</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              product.variants.map((variant: any) => (
                <div
                  key={variant.id}
                  className={`border rounded-lg p-4 ${
                    variant.stock <= product.minStock
                      ? 'border-yellow-200 bg-yellow-50'
                      : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-medium text-gray-900">
                        Talla: {variant.size} | Color: {variant.color}
                      </h3>
                      <p className="text-sm text-gray-500">SKU: {variant.variantSku}</p>
                    </div>
                    <div className="text-right">
                      <span className={`text-lg font-bold block ${
                        variant.stock <= product.minStock
                          ? 'text-yellow-600'
                          : 'text-green-600'
                      }`}>
                        {variant.stock} {getUnitSymbol(product.unit)}
                      </span>
                      {product.weight !== null && product.weight !== undefined && Number(product.weight) > 0 && (
                        <span className="text-xs font-semibold text-gray-500 block" title="Peso de esta variante">
                          {parseFloat((Number(product.weight) * Number(variant.stock)).toFixed(5))} kg
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <ProductBarcode value={variant.variantSku} width={0.6} height={45} />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setSelectedVariant(variant);
                          setMovementType('ENTRY');
                          setShowMovementModal(true);
                        }}
                        className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition"
                        title="Registrar entrada"
                      >
                        <ArrowUpCircle className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedVariant(variant);
                          setMovementType('EXIT');
                          setShowMovementModal(true);
                        }}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                        title="Registrar salida"
                      >
                        <ArrowDownCircle className="w-5 h-5" />
                      </button>
                      <button
                        className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
                        title="Imprimir etiqueta"
                        onClick={() => {
                          setVariantForBarcode(variant);
                          setShowBarcodeModal(true);
                        }}
                      >
                        <Printer className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Información adicional */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-900 mb-4">Información adicional</h2>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-gray-600">Fecha de creación</dt>
              <dd className="font-medium text-gray-900">
                {format(new Date(product.createdAt), 'dd/MM/yyyy HH:mm')}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-600">Última actualización</dt>
              <dd className="font-medium text-gray-900">
                {format(new Date(product.updatedAt), 'dd/MM/yyyy HH:mm')}
              </dd>
            </div>
            <div className="flex justify-between text-indigo-600">
              <dt className="font-bold">Orden de Producción (OP)</dt>
              <dd className="font-black uppercase">{product.op || '--'}</dd>
            </div>
            {product.location && (
              <div className="flex justify-between text-emerald-700">
                <dt className="font-bold">Ubicación en Almacén</dt>
                <dd className="font-black uppercase">{product.location}</dd>
              </div>
            )}
            {['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(product.inventoryType) && (
              <div className="flex justify-between text-blue-700">
                <dt className="font-bold">Correlativo de {product.inventoryType === 'MATERIALES' ? 'Material' : 'Avío'}</dt>
                <dd className="font-black font-mono">
                  {product.sku ? (product.sku.match(/^[A-Za-z]{2}(\d{4})/)?.[1] || (product.sku.replace(/\D/g, '').length >= 4 ? product.sku.replace(/\D/g, '').slice(-4) : product.sku.replace(/\D/g, '').padStart(4, '0') || '--')) : '--'}
                </dd>
              </div>
            )}
            {product.weight !== null && product.weight !== undefined && (
              <div className="flex justify-between items-center py-1">
                <dt className="text-gray-600">
                  <span className="block font-medium">Peso referencial</span>
                  <span className="block text-[11px] text-gray-400 font-normal">
                    Unitario: {product.weight} kg/und
                  </span>
                </dt>
                <dd className="text-right">
                  <span className="font-bold text-gray-900 block text-base">
                    {parseFloat((Number(product.weight) * Number(totalStock)).toFixed(5))} kg
                  </span>
                  <span className="block text-[11px] text-gray-500 font-normal">
                    {totalStock > 0 ? `Total en stock (${totalStock} ${getUnitSymbol(product.unit)})` : 'Sin stock'}
                  </span>
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-gray-600">Stock mínimo</dt>
              <dd className="font-medium text-gray-900">{product.minStock} unidades</dd>
            </div>
            {product.description && (
              <div className="pt-3 border-t border-gray-100">
                <dt className="text-gray-600 mb-1">Descripción</dt>
                <dd className="text-gray-900">{product.description}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* Imagen del Producto */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col">
          <h2 className="font-semibold text-gray-900 mb-4">Imagen del Producto</h2>
          <div className="flex-1 flex items-center justify-center">
            {product.imageUrl ? (
              <button 
                onClick={() => setShowImageZoom(true)}
                className="w-full relative aspect-square rounded-xl overflow-hidden bg-gray-50 border border-gray-100 hover:opacity-90 transition group shadow-sm flex items-center justify-center"
              >
                <img 
                  src={getImageUrl(product.imageUrl)} 
                  alt={product.name} 
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white font-bold text-sm">
                  Click para agrandar
                </div>
              </button>
            ) : (
              <div className="w-full h-full min-h-[200px] rounded-xl bg-gray-50 border border-gray-100 flex flex-col items-center justify-center text-gray-400 p-6">
                <ImageIcon className="w-12 h-12 mb-2 text-gray-300" />
                <p className="text-sm font-semibold">Sin imagen</p>
                <p className="text-xs text-center mt-1">Edita el producto para subir una imagen</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-900 mb-4">Acciones rápidas</h2>
          <div className="space-y-3">
            <Link
              href={`/kardex?product=${product.id}`}
              className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-blue-50 transition"
            >
              <History className="w-5 h-5 text-blue-600" />
              <div>
                <p className="font-medium text-gray-900">Ver Kardex</p>
                <p className="text-xs text-gray-500">Historial completo de movimientos</p>
              </div>
            </Link>
            <button
              onClick={() => {
                const data = product.variants.map((v: any) => ({
                  'Producto': product.name,
                  'OP': product.op || '--',
                  'SKU': v.variantSku,
                  'Talla': v.size,
                  'Color': v.color,
                  'Stock': v.stock,
                  [['TERMINADOS', 'PROCESO', 'SEGUNDA'].includes(product.inventoryType) ? 'Costo de Producción' : 'Precio Compra']: product.purchasePrice,
                  'Precio Venta': product.realPrice,
                  'Precio Sugerido': product.sellingPrice
                }));
                const csv = data.map(row => Object.values(row).join(',')).join('\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${product.sku}-variantes.csv`;
                a.click();
              }}
              className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-blue-50 transition w-full text-left"
            >
              <Download className="w-5 h-5 text-green-600" />
              <div>
                <p className="font-medium text-gray-900">Exportar variantes</p>
                <p className="text-xs text-gray-500">Descargar lista en CSV</p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Modal de eliminación */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-scale-in">
            {/* Header del modal */}
            <div className="bg-gradient-to-r from-red-50 to-orange-50 border-b border-red-100 p-8">
              <div className="flex items-center justify-center mb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center shadow-lg">
                  <AlertTriangle className="w-8 h-8 text-white" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-gray-900 text-center">
                Eliminar Producto
              </h3>
            </div>

            {/* Contenido */}
            <div className="p-8">
              <p className="text-gray-600 text-center mb-6">
                ¿Estás completamente seguro de que deseas eliminar el producto{' '}
                <span className="font-semibold text-gray-900">"{product.name}"</span>?
              </p>

              <p className="text-sm text-gray-500 text-center mb-6">
                Esta acción es irreversible y se eliminarán:
              </p>

              <ul className="bg-red-50 border-l-4 border-red-500 rounded-lg p-4 mb-8 space-y-2">
                <li className="text-sm text-red-700 flex items-start gap-2">
                  <span className="font-bold">•</span>
                  Todas las variantes del producto
                </li>
                <li className="text-sm text-red-700 flex items-start gap-2">
                  <span className="font-bold">•</span>
                  El historial completo de movimientos
                </li>
                <li className="text-sm text-red-700 flex items-start gap-2">
                  <span className="font-bold">•</span>
                  Registros de inventario asociados
                </li>
              </ul>

              {/* Botones */}
              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 px-4 py-3 border-2 border-gray-200 rounded-lg text-gray-700 font-medium hover:bg-gray-50 hover:border-gray-300 transition-all duration-200"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white font-medium rounded-lg hover:shadow-lg hover:from-red-600 hover:to-red-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeleting ? (
                    <span className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Eliminando...
                    </span>
                  ) : (
                    'Eliminar'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de movimiento */}
      {showMovementModal && selectedVariant && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                {movementType === 'ENTRY' ? 'Registrar Entrada' : 'Registrar Salida'}
              </h3>
              <button
                onClick={() => {
                  setShowMovementModal(false);
                  setSelectedVariant(null);
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4 p-4 bg-gray-50 rounded-lg">
              <p className="font-medium text-gray-900">{product.name}</p>
              <p className="text-sm text-gray-600">
                {selectedVariant.size} / {selectedVariant.color}
              </p>
              <div className="flex items-center justify-between text-sm text-gray-600 mt-1">
                <span>Stock actual: <strong className="text-gray-900">{selectedVariant.stock} {product.unit || 'uds'}</strong></span>
                {product.weight !== null && product.weight !== undefined && Number(product.weight) > 0 && (
                  <span className="text-xs text-gray-500 font-medium">
                    Peso actual: <strong className="text-gray-700">{parseFloat((Number(product.weight) * Number(selectedVariant.stock)).toFixed(5))} kg</strong>
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cantidad {product.unit ? `(${product.unit})` : '(Unidades)'}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  max={movementType === 'EXIT' ? selectedVariant.stock : undefined}
                  value={quantity}
                  onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                {product.weight !== null && product.weight !== undefined && Number(product.weight) > 0 && quantity > 0 && (
                  <p className="mt-1.5 text-xs font-semibold text-indigo-600 flex items-center justify-between bg-indigo-50/60 px-2 py-1 rounded border border-indigo-100">
                    <span>Peso del movimiento ({movementType === 'ENTRY' ? '+Entrada' : '-Salida'}):</span>
                    <span className="font-bold underline">{parseFloat((Number(product.weight) * Number(quantity)).toFixed(5))} kg</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Motivo
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Seleccionar motivo</option>
                  {movementType === 'ENTRY' ? (
                    <>
                      <option value="Compra">Compra a proveedor</option>
                      <option value="Devolución">Devolución de cliente</option>
                      <option value="Ajuste">Ajuste de inventario</option>
                      <option value="Transferencia">Transferencia</option>
                      <option value="Cambio">Cambio</option>
                    </>
                  ) : (
                    <>
                      <option value="Venta">Venta</option>
                      <option value="Merma">Merma</option>
                      <option value="Ajuste">Ajuste de inventario</option>
                      <option value="Transferencia">Transferencia</option>
                      <option value="Cambio">Cambio</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Referencia (opcional)
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder={movementType === 'ENTRY' ? 'N° factura, orden...' : 'N° venta, ticket...'}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowMovementModal(false);
                  setSelectedVariant(null);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleMovement}
                disabled={!quantity || !reason}
                className={`flex-1 px-4 py-2 rounded-lg text-white transition ${
                  movementType === 'ENTRY'
                    ? 'bg-green-600 hover:bg-green-700'
                    : 'bg-red-600 hover:bg-red-700'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal de etiquetas */}
      {showBarcodeModal && variantForBarcode && (
        <BarcodeModal
          isOpen={showBarcodeModal}
          onClose={() => setShowBarcodeModal(false)}
          product={product}
          selectedVariant={variantForBarcode}
        />
      )}

      {/* Modal Zoom de Imagen */}
      {showImageZoom && product.imageUrl && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[150] p-4 backdrop-blur-md" onClick={() => setShowImageZoom(false)}>
          <div className="relative max-w-4xl w-full max-h-[90vh] flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowImageZoom(false)}
              className="absolute -top-12 right-0 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition shadow-lg border border-white/10"
              title="Cerrar"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={getImageUrl(product.imageUrl)}
              alt={product.name}
              className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl animate-scale-in"
            />
          </div>
        </div>
      )}
      {/* Modal Vincular OP */}
      {showLinkOpModal && (
        <LinkOpModal
          isOpen={showLinkOpModal}
          onClose={() => setShowLinkOpModal(false)}
          product={product}
          onSuccess={() => fetchProductDetail()}
        />
      )}
    </Layout>
  );
}