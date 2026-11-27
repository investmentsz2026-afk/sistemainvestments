// frontend/components/products/ProductForm.tsx
import React from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { ProductBarcode } from './Barcode';
import { Plus, Trash2, Save, Package, DollarSign, Layers, Tag, Palette, Ruler, Hash, Info, TrendingUp, AlertCircle, ChevronRight, Barcode, ClipboardCheck, X, Image as ImageIcon, Scale, MapPin, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import { getAvioPrefix, getAvioColorCode, generateAvioSKU } from '../../lib/sku-generator';

const SERVER_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace('/api', '');

const getImageUrl = (url: string) => {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('data:')) return url;
  return `${SERVER_URL}${url}`;
};

export const CATEGORIES_BY_INVENTORY_TYPE: Record<string, Array<{ value: string; label: string }>> = {
  TERMINADOS: [
    { value: 'Jeans', label: '👖 Jeans' },
    { value: 'Pantalón', label: '👔 Pantalón' },
    { value: 'Chaquetas', label: '🧥 Chaquetas / Casacas' },
    { value: 'Camisas', label: '👕 Camisas' },
    { value: 'Camisetas', label: '🎽 Camisetas / Polos' },
    { value: 'Poleras', label: '🧥 Poleras / Chompas' },
    { value: 'Vestidos', label: '👗 Vestidos' },
    { value: 'Faldas', label: '🩳 Faldas' },
    { value: 'Bermudas', label: '🩳 Bermudas / Shorts' },
    { value: 'Correas', label: '👔 Correas y Cinturones' },
    { value: 'Deportivo', label: '🏃 Ropa Deportiva' },
    { value: 'Formal', label: '🤵 Ropa Formal' },
  ],
  PROCESO: [
    { value: 'Jeans en Proceso', label: '👖 Jeans en Proceso' },
    { value: 'Pantalón en Proceso', label: '👔 Pantalón en Proceso' },
    { value: 'Chaquetas en Proceso', label: '🧥 Chaquetas en Proceso' },
    { value: 'Camisas en Proceso', label: '👕 Camisas en Proceso' },
    { value: 'Polos en Proceso', label: '🎽 Polos en Proceso' },
    { value: 'Corte', label: '✂️ Lotes de Corte' },
    { value: 'Costura', label: '🧵 En Costura / Armado' },
    { value: 'Lavandería', label: '🧼 En Lavandería / Teñido' },
    { value: 'Acabados', label: '🏷️ En Acabados' },
  ],
  SEGUNDA: [
    { value: 'Jeans', label: '👖 Jeans (2da Calidad)' },
    { value: 'Pantalón', label: '👔 Pantalón (2da Calidad)' },
    { value: 'Chaquetas', label: '🧥 Chaquetas (2da Calidad)' },
    { value: 'Camisas', label: '👕 Camisas (2da Calidad)' },
    { value: 'Camisetas', label: '🎽 Camisetas / Polos (2da Calidad)' },
    { value: 'Poleras', label: '🧥 Poleras (2da Calidad)' },
    { value: 'Bermudas', label: '🩳 Bermudas (2da Calidad)' },
    { value: 'Prendas con Falla', label: '⚠️ Prendas con Falla / Observadas' },
    { value: 'Saldos de Producción', label: '📦 Saldos de Producción' },
  ],
  'TALLAS ESPECIALES': [
    { value: 'Jeans Plus Size', label: '👖 Jeans Plus Size (48-52)' },
    { value: 'Pantalón Plus Size', label: '👔 Pantalón Plus Size' },
    { value: 'Chaquetas Plus Size', label: '🧥 Chaquetas Plus Size' },
    { value: 'Camisas Plus Size', label: '👕 Camisas Plus Size' },
    { value: 'Bermudas Plus Size', label: '🩳 Bermudas Plus Size' },
  ],
  MERCHAN_DESIGN: [
    { value: 'Gorras', label: '🧢 Gorras y Viseras' },
    { value: 'Tazas y Vasos', label: '☕ Tazas, Vasos y Tomatodos' },
    { value: 'Llaveros y Pines', label: '🔑 Llaveros, Pines y Chapas' },
    { value: 'Bolsos y Mochilas', label: '🎒 Bolsos, Mochilas y Tote Bags' },
    { value: 'Polos Publicitarios', label: '👕 Polos y Camisetas Promocionales' },
    { value: 'Casacas y Chalecos', label: '🧥 Casacas y Chalecos Publicitarios' },
    { value: 'Papelería y Oficina', label: '📓 Cuadernos, Agendas y Lapiceros' },
    { value: 'Stickers y Banners', label: '🏷️ Stickers, Banners y Letreros' },
    { value: 'Artículos Publicitarios', label: '🎁 Artículos Publicitarios y Regalos' },
    { value: 'Otros Merchan', label: '📦 Otros Merchan Design' },
  ],
  MAQUINARIA: [
    { value: 'Accesorios de Costura', label: '⚙️ Accesorios de Costura / Guiadores' },
    { value: 'Máquinas de Coser', label: '🧵 Máquinas de Coser (Recta, Remalle, Recubridora)' },
    { value: 'Cortadoras y Cuchillas', label: '✂️ Cortadoras y Cuchillas' },
    { value: 'Planchadoras y Calderos', label: '💨 Planchadoras y Calderos a Vapor' },
    { value: 'Motores y Repuestos', label: '⚡ Motores, Fajas y Repuestos' },
    { value: 'Herramientas y Mantenimiento', label: '🛠️ Herramientas y Mantenimiento' },
    { value: 'Equipos de Acabado', label: '🏷️ Equipos de Acabado y Ojaladoras' },
    { value: 'Otras Maquinarias', label: '📦 Otras Maquinarias e Instalaciones' },
  ],
  MATERIALES: [
    { value: 'Telas y Rollos', label: '🧵 Telas y Rollos (Denim, Drill, Algodón, etc.)' },
    { value: 'Hilos e Hilazas', label: '🧶 Hilos, Hilazas y Conos' },
    { value: 'Forros y Entretelas', label: '🧥 Forros, Entretelas y Pellón' },
    { value: 'Cierres por Mayor', label: '🧷 Cierres por Mayor e Insumos' },
    { value: 'Insumos Químicos', label: '🧪 Químicos, Tintes y Lavandería' },
    { value: 'Empaque y Cajas', label: '📦 Cajas, Plásticos y Cinta de Embalaje' },
    { value: 'Otros Materiales', label: '🧱 Otros Materiales de Producción' },
  ],
  AVIOS: [
    { value: 'Correas', label: '👔 Correas' },
    { value: 'Botones y Broches', label: '🔘 Botones, Broches y Remaches' },
    { value: 'Remaches y Placas', label: '🏷️ Remaches Metálicos y Placas' },
    { value: 'Cierres y Deslizadores', label: '🧷 Cierres, Cremalleras y Deslizadores' },
    { value: 'Etiquetas', label: '🏷️ Etiquetas (Tejidas, Cuero, Estampadas, Cuidado)' },
    { value: 'Hangtags y Tags', label: '🔖 Hangtags, Tags Colgantes y Pasadores' },
    { value: 'Bolsas y Fundas', label: '🛍️ Bolsas de Prenda, Fundas y Empaque' },
    { value: 'Elásticos y Cintas', label: '🩳 Elásticos, Cintas y Vivos' },
    { value: 'Hilos Especiales', label: '🧵 Hilos Especiales y de Bordado' },
    { value: 'Telas para Avíos', label: '🧵 Telas y Retazos para Avíos' },
    { value: 'Otros Avíos', label: '🧷 Otros Avíos de Confección' },
  ],
  OTROS: [
    { value: 'Limpieza y Mantenimiento', label: '🧹 Limpieza y Mantenimiento' },
    { value: 'Útiles de Oficina', label: '📎 Útiles de Oficina y Papelería' },
    { value: 'Embalaje y Despacho', label: '📦 Embalaje y Despacho' },
    { value: 'Servicios', label: '🛠️ Servicios y Terceros' },
    { value: 'Varios', label: '📋 Varios y Misceláneos' },
  ],
};

export const UNITS_OF_MEASURE = [
  { value: 'UND', label: 'Unidades (und)', symbol: 'und' },
  { value: 'METROS', label: 'Metros (m)', symbol: 'm' },
  { value: 'ROLLOS', label: 'Rollos (rollo)', symbol: 'rollo' },
  { value: 'CONOS', label: 'Conos (cono)', symbol: 'cono' },
  { value: 'KILOS', label: 'Kilos (kg)', symbol: 'kg' },
  { value: 'YARDAS', label: 'Yardas (yd)', symbol: 'yd' },
  { value: 'MILLAR', label: 'Millar (mil)', symbol: 'mil' },
  { value: 'DOCENA', label: 'Docenas (doc)', symbol: 'doc' },
  { value: 'PAQUETES', label: 'Paquetes (pqt)', symbol: 'pqt' },
];

const getProductSchema = (isEditing: boolean) => z.object({
  name: z.string().min(1, 'El nombre es requerido'),
  category: z.string().min(1, 'La categoría es requerida'),
  inventoryType: z.string().min(1, 'El tipo de inventario es requerido'),
  unit: z.string().optional().default('UND'),
  description: z.string().optional(),
  sku: z.string().optional(),
  op: z.string().optional(),
  entalle: z.string().optional(),
  weight: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || isNaN(Number(val)) ? undefined : Number(val)),
    z.number().optional().nullable()
  ),
  location: z.string().optional().nullable().default('A1'),
  correlative: z.string().optional(),
  purchasePrice: z.number().min(0, 'El precio de compra debe ser mayor o igual a 0').optional().default(0.1),
  sellingPrice: z.number().min(0, 'El precio de venta debe ser mayor o igual a 0').optional().default(0.1),
  realPrice: z.number().min(0, 'El precio real debe ser mayor o igual a 0').optional().default(0.1),
  minStock: z.number().min(0, 'El stock mínimo debe ser mayor o igual a 0').default(5),
  sizes: z.array(z.string()).optional(),
  colors: z.array(z.string()).optional(),
  purchaseItemId: z.string().optional(),
  opVariants: z.record(z.array(z.string())).optional(),
  imageUrl: z.string().optional(),
  importedStockQuantities: z.record(z.record(z.number())).optional(),
  variants: z.array(z.object({
    id: z.string().optional(),
    size: z.string(),
    color: z.string(),
    stock: z.number().optional(),
    initialStock: z.number().optional(),
    variantSku: z.string().optional(),
    location: z.string().optional(),
  })).optional(),
}).superRefine((data, ctx) => {
  const isCorreas = (data.category || '').toLowerCase().includes('correa');
  const isMaterialOrMachinery = ['MATERIALES', 'MAQUINARIA', 'AVIOS', 'OTROS'].includes(data.inventoryType);
  const hasSizeAndColorVariants = !isMaterialOrMachinery || isCorreas;
  const showPrices = isMaterialOrMachinery || !!data.op || !!data.purchaseItemId;

  // Validar precio de venta solo si tiene OP o compra y NO es material/maquinaria/avíos
  if (showPrices && !isMaterialOrMachinery && (!data.sellingPrice || data.sellingPrice <= 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'El precio sugerido es requerido para productos con OP',
      path: ['sellingPrice'],
    });
  }

  // Validar precio real solo si tiene OP o compra y NO es material/maquinaria/avíos
  if (showPrices && !isMaterialOrMachinery && (!data.realPrice || data.realPrice <= 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'El precio real es requerido para productos con OP',
      path: ['realPrice'],
    });
  }

  // Validar precio de compra solo si es material/maquinaria o tiene OP/compra
  if (showPrices && (!data.purchasePrice || data.purchasePrice <= 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: isMaterialOrMachinery ? 'El precio de compra debe ser mayor a 0' : 'El costo de producción debe ser mayor a 0',
      path: ['purchasePrice'],
    });
  }

  // Validar tallas y colores si tiene variantes de talla y color (prendas o correas)
  if (hasSizeAndColorVariants) {
    if (!data.sizes || data.sizes.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Debe seleccionar al menos una talla',
        path: ['sizes'],
      });
    }
    if (!data.colors || data.colors.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Debe ingresar al menos un color',
        path: ['colors'],
      });
    }
    if (data.op && data.opVariants && Object.keys(data.opVariants).length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Debe configurar las combinaciones de la OP',
        path: ['opVariants'],
      });
    }
  }
});

export type ProductFormData = z.infer<ReturnType<typeof getProductSchema>>;

interface ProductFormProps {
  initialData?: any;
  onSubmit: (data: ProductFormData) => void;
  isLoading?: boolean;
  isEditing?: boolean;
}

export const ProductForm: React.FC<ProductFormProps> = ({
  initialData,
  onSubmit,
  isLoading,
  isEditing = false,
}) => {
  const isEditingMode = isEditing || !!initialData;
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ProductFormData>({
    resolver: zodResolver(getProductSchema(isEditingMode)),
    defaultValues: {
      unit: 'UND',
      purchasePrice: 0,
      sellingPrice: 0,
      realPrice: 0,
      minStock: 5,
      weight: undefined,
      location: initialData?.location || 'A1',
      correlative: initialData?.correlative || (initialData?.sku ? (initialData.sku.match(/^[A-Za-z]+(\d{4})/)?.[1] || initialData.sku.replace(/\D/g, '').slice(0, 4) || '') : ''),
      sizes: [],
      colors: [],
      inventoryType: 'TERMINADOS',
      category: 'Jeans',
      ...initialData,
    },
  });

  // Cargar datos si es edición
  React.useEffect(() => {
    if (initialData) {
      const dataToReset = { ...initialData };
      if (!dataToReset.location) {
        dataToReset.location = initialData.location || 'A1';
      }
      if (!dataToReset.correlative && initialData.sku) {
        const match = initialData.sku.match(/^[A-Za-z]+(\d{4})/);
        if (match) {
          dataToReset.correlative = match[1];
        } else {
          const digits = initialData.sku.replace(/\D/g, '');
          if (digits.length >= 4) dataToReset.correlative = digits.slice(0, 4);
        }
      }
      if (initialData.variants && initialData.variants.length > 0 && initialData.op) {
        const opVariants: Record<string, string[]> = {};
        initialData.variants.forEach((v: any) => {
          if (!opVariants[v.size]) {
            opVariants[v.size] = [];
          }
          if (!opVariants[v.size].includes(v.color)) {
            opVariants[v.size].push(v.color);
          }
        });
        dataToReset.opVariants = initialData.opVariants || opVariants;
      }
      if (initialData.importedStockQuantities) {
        dataToReset.importedStockQuantities = initialData.importedStockQuantities;
      }
      if (['MATERIALES', 'MAQUINARIA', 'AVIOS', 'MERCHAN_DESIGN', 'OTROS'].includes(dataToReset.inventoryType)) {
        if (!dataToReset.sizes || dataToReset.sizes.length === 0) {
          const varSize = initialData.variants?.[0]?.size;
          dataToReset.sizes = varSize ? [varSize] : ['ESTÁNDAR'];
        }
        // Asegurar que todos los colores de las variantes existentes aparezcan en los chips de colores
        const variantColors = (initialData.variants || [])
          .map((v: any) => v.color)
          .filter((c: string) => c && c.trim() && c.trim() !== 'ÚNICO');
        dataToReset.colors = Array.from(new Set([...(dataToReset.colors || []), ...variantColors]));

        // Si hay colores especificados, no debe haber variante 'ÚNICO'
        if (dataToReset.colors.length > 0) {
          dataToReset.variants = (dataToReset.variants || []).filter((v: any) => v.color !== 'ÚNICO');
        }

        // Si solo queda 1 variante en un avío/material, su SKU debe ser igual al SKU del producto
        const isSingleAvio = ['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(dataToReset.inventoryType);
        if (isSingleAvio && dataToReset.variants && dataToReset.variants.length === 1 && dataToReset.sku) {
          dataToReset.variants[0].variantSku = dataToReset.sku;
        }
      }
      reset(dataToReset);
    }
  }, [initialData, reset]);

  const watchPurchasePrice = watch('purchasePrice');
  const watchSellingPrice = watch('sellingPrice');
  const watchRealPrice = watch('realPrice');
  const watchInventoryType = watch('inventoryType');
  const watchCategory = watch('category') || '';
  const isCorreas = watchCategory.toLowerCase().includes('correa');

  const isMaterialOrMachinery = ['MATERIALES', 'MAQUINARIA', 'AVIOS', 'MERCHAN_DESIGN', 'OTROS'].includes(watchInventoryType);
  const hasSizeAndColorVariants = !isMaterialOrMachinery || isCorreas;
  const showMaterialOptionalColors = isMaterialOrMachinery && !isCorreas;

  const margin = watchPurchasePrice > 0 && watchRealPrice > 0
    ? ((watchRealPrice - watchPurchasePrice) / watchPurchasePrice * 100)
    : 0;

  const AVAILABLE_SIZES = watchInventoryType === 'TALLAS ESPECIALES' 
    ? ['48', '50', '52'] 
    : ['28', '30', '32', '34', '36', '38', '40', '42', '44', '46', 'S', 'M', 'L', 'XL', 'XXL', 'ESTÁNDAR'];

  const watchSizes = watch('sizes') || [];
  const watchColors = watch('colors') || [];
  const watchName = watch('name') || '';
  const watchLocation = watch('location') || '';
  const watchCorrelative = watch('correlative') || '';
  const watchOp = watch('op');
  const watchOpVariants = watch('opVariants') || {};
  const watchImportedStockQuantities = watch('importedStockQuantities') || {};
  const showPrices = isMaterialOrMachinery || !!watchOp || !!watch('purchaseItemId');

  const avioSkuPreview = React.useMemo(() => {
    if (!['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(watchInventoryType)) return null;
    const desc = getAvioPrefix(watchName, watchCategory);
    let corr = '0010';
    if (watchCorrelative && watchCorrelative.trim()) {
      const digitsOnly = watchCorrelative.replace(/\D/g, '');
      corr = digitsOnly.padStart(4, '0').slice(-4) || '0010';
    } else if (initialData?.sku) {
      const avioMatch = initialData.sku.match(/^[A-Za-z]{2}(\d{4})/);
      if (avioMatch) {
        corr = avioMatch[1];
      } else {
        const digits = initialData.sku.replace(/\D/g, '');
        corr = digits.length >= 4 ? digits.slice(-4) : digits.padStart(4, '0') || '0010';
      }
    }
    const rawSize = (watchSizes.length > 0 && watchSizes[0]) ? watchSizes[0] : 'ESTÁNDAR';
    const cleanSize = rawSize.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]/g, "").trim();
    let sizeStr = 'ST';
    if (cleanSize && cleanSize !== 'ESTANDAR' && cleanSize !== 'STANDARD' && cleanSize !== 'UNICO' && cleanSize !== 'UN' && cleanSize !== 'ST' && cleanSize !== '01') {
      sizeStr = cleanSize.startsWith('T') ? cleanSize : `T${cleanSize}`;
    }
    const colStr = watchColors.length > 0 ? getAvioColorCode(watchColors[0]) : 'UN';
    const locStr = (watchLocation || 'A1').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const full = `${desc}${corr}${sizeStr}${colStr}${locStr}`;
    return {
      desc,
      corr,
      size: sizeStr,
      color: colStr,
      location: locStr,
      full,
    };
  }, [watchInventoryType, watchName, watchCategory, watchLocation, watchColors, watchSizes, watchCorrelative, initialData?.sku]);

  const [colorInput, setColorInput] = React.useState('');
  const [isUploading, setIsUploading] = React.useState(false);
  const watchImageUrl = watch('imageUrl');

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setIsUploading(true);
    try {
      const resp = await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setValue('imageUrl', resp.data.url);
      toast.success('Imagen subida correctamente');
    } catch (err) {
      console.error(err);
      toast.error('Error al subir la imagen');
    } finally {
      setIsUploading(false);
    }
  };

  const [showOpConfigModal, setShowOpConfigModal] = React.useState(false);
  const [localOpVariants, setLocalOpVariants] = React.useState<Record<string, string[]>>({});
  const [localImportedStockQuantities, setLocalImportedStockQuantities] = React.useState<Record<string, Record<string, number>>>({});

  const [importedMetadata, setImportedMetadata] = React.useState<{
    quality: string;
    items: Array<{ size: string; quantity: number }>;
  } | null>(null);

  React.useEffect(() => {
    if (initialData?.importedItems) {
      setImportedMetadata({
        quality: initialData.importedQuality || '',
        items: initialData.importedItems
      });

      // Automatically set form sizes to the imported sizes
      const importedSizes = initialData.importedItems.map((item: any) => item.size);
      setValue('sizes', importedSizes);

      // Set quantities and opVariants
      if (initialData.importedStockQuantities && Object.keys(initialData.importedStockQuantities).length > 0) {
        setValue('importedStockQuantities', initialData.importedStockQuantities);
      } else if (initialData.colors && initialData.colors.length > 0 && !watch('importedStockQuantities')) {
        const defaultQuantities: Record<string, Record<string, number>> = {};
        initialData.importedItems.forEach((item: any) => {
          defaultQuantities[item.size] = { [initialData.colors[0]]: item.quantity };
        });
        setValue('importedStockQuantities', defaultQuantities);
      }

      if (initialData.opVariants && Object.keys(initialData.opVariants).length > 0) {
        setValue('opVariants', initialData.opVariants);
      }
      if (initialData.colors && initialData.colors.length > 0) {
        setValue('colors', initialData.colors);
      }
      if (initialData.purchasePrice !== undefined) {
        setValue('purchasePrice', initialData.purchasePrice);
      }
      if (initialData.sellingPrice !== undefined) {
        setValue('sellingPrice', initialData.sellingPrice);
      }
      if (initialData.realPrice !== undefined) {
        setValue('realPrice', initialData.realPrice);
      }
    } else {
      setImportedMetadata(null);
    }
  }, [initialData]);

  const openOpConfig = () => {
    // Sync current checked sizes and colors to local state
    const currentOpVariants = { ...watchOpVariants };
    
    // Ensure all checked sizes exist in localOpVariants
    watchSizes.forEach(size => {
      if (!currentOpVariants[size]) {
        currentOpVariants[size] = [];
      }
      // Filter out any colors that are no longer in watchColors
      currentOpVariants[size] = currentOpVariants[size].filter(c => watchColors.includes(c));
    });
    
    // Remove sizes that are no longer checked
    Object.keys(currentOpVariants).forEach(size => {
      if (!watchSizes.includes(size)) {
        delete currentOpVariants[size];
      }
    });

    setLocalOpVariants(currentOpVariants);
    
    // Sync localImportedStockQuantities
    const initialQuantities: Record<string, Record<string, number>> = {};
    if (importedMetadata) {
      importedMetadata.items.forEach(item => {
        const sizeColors = currentOpVariants[item.size] || [];
        initialQuantities[item.size] = {};
        
        sizeColors.forEach(color => {
          const prevVal = (watchImportedStockQuantities[item.size] || {})[color];
          if (prevVal !== undefined) {
            initialQuantities[item.size][color] = prevVal;
          } else {
            initialQuantities[item.size][color] = 0;
          }
        });

        // Default the first color to the total quantity if all are 0
        const totalAssigned = Object.values(initialQuantities[item.size]).reduce((a, b) => a + b, 0);
        if (totalAssigned === 0 && sizeColors.length > 0) {
          initialQuantities[item.size][sizeColors[0]] = item.quantity;
        }
      });
    }
    setLocalImportedStockQuantities(initialQuantities);
    setShowOpConfigModal(true);
  };

  const handleSaveOpConfig = () => {
    const variantsPayload = Object.entries(localOpVariants)
      .map(([size, colors]) => ({ size, colors }))
      .filter(v => v.colors.length > 0);

    if (variantsPayload.length === 0) {
      toast.error('Debe seleccionar al menos una combinación de talla y color');
      return;
    }

    let finalOpVariants = { ...localOpVariants };

    if (importedMetadata) {
      for (const item of importedMetadata.items) {
        const sizeColors = finalOpVariants[item.size] || [];

        if (sizeColors.length === 0) {
          toast.error(`Debe seleccionar al menos un color para la talla importada (${item.size})`);
          return;
        }

        const sizeQuantities = localImportedStockQuantities[item.size] || {};
        const totalAssigned = sizeColors.reduce((sum, color) => sum + (sizeQuantities[color] || 0), 0);

        if (totalAssigned !== item.quantity) {
          toast.error(`La suma de cantidades para la Talla ${item.size} (${totalAssigned}) debe ser igual a la cantidad importada (${item.quantity})`);
          return;
        }
      }

      // Filter localImportedStockQuantities to only selected colors/sizes
      const filteredQuantities: Record<string, Record<string, number>> = {};
      importedMetadata.items.forEach(item => {
        const sizeColors = finalOpVariants[item.size] || [];
        filteredQuantities[item.size] = {};
        sizeColors.forEach(color => {
          filteredQuantities[item.size][color] = (localImportedStockQuantities[item.size] || {})[color] || 0;
        });
      });

      setValue('importedStockQuantities', filteredQuantities);
    }

    setValue('opVariants', finalOpVariants);
    setShowOpConfigModal(false);
    toast.success('Configuración de OP guardada');
  };

  const inputBase = "w-full px-4 py-3 border rounded-xl text-sm font-medium text-gray-800 placeholder-gray-300 focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all duration-200 bg-white hover:border-gray-400";
  const inputError = "border-red-300 focus:ring-red-500/40 focus:border-red-400 bg-red-50/30";
  const inputNormal = "border-gray-200";
  const labelClass = "flex items-center gap-1.5 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2";

  const handleSizeToggle = (size: string) => {
    const currentSizes = [...watchSizes];
    const idx = currentSizes.indexOf(size);
    if (idx > -1) {
      currentSizes.splice(idx, 1);
    } else {
      currentSizes.push(size);
    }
    setValue('sizes', currentSizes);
  };

  const addColorVariant = (newColor: string) => {
    const trimmed = newColor.trim();
    if (!trimmed) return;
    if (watchColors.some(c => c.toUpperCase() === trimmed.toUpperCase())) {
      toast.error(`El color "${trimmed}" ya está agregado`);
      return;
    }

    const newColors = [...watchColors, trimmed];
    setValue('colors', newColors);
    setColorInput('');

    if (isMaterialOrMachinery) {
      const userSize = (watchSizes && watchSizes.length > 0 && watchSizes[0]) ? watchSizes[0] : 'ESTÁNDAR';
      const isSpecialSku = ['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(watchInventoryType);
      const userCorrelative = watchCorrelative && watchCorrelative.trim()
        ? watchCorrelative.replace(/\D/g, '').padStart(4, '0').slice(-4)
        : undefined;

      // Si se agrega un color real, el color 'ÚNICO' jamás debe coexistir
      const currentVariants = (watch('variants') || []).filter((v: any) => v.color !== 'ÚNICO');
      const exists = currentVariants.some((v: any) => v.color.toUpperCase() === trimmed.toUpperCase());
      if (!exists) {
        const nextVariants = [
          ...currentVariants,
          {
            size: userSize,
            color: trimmed,
            stock: 0,
            initialStock: 0,
            variantSku: undefined,
            location: watchLocation || 'A1'
          }
        ];

        // Regla: si solo hay 1 variante en avíos, su SKU es idéntico al SKU del producto
        if (nextVariants.length === 1 && isSpecialSku) {
          const baseSku = generateAvioSKU({
            name: watchName,
            category: watchCategory,
            size: userSize,
            color: trimmed,
            location: watchLocation || 'A1',
            correlative: userCorrelative,
            existingSku: initialData?.sku
          });
          nextVariants[0].variantSku = baseSku;
        } else {
          nextVariants.forEach((v: any) => {
            if (!v.variantSku || nextVariants.length > 1) {
              v.variantSku = isSpecialSku
                ? generateAvioSKU({
                    name: watchName,
                    category: watchCategory,
                    size: userSize,
                    color: v.color,
                    location: watchLocation || 'A1',
                    correlative: userCorrelative,
                    existingSku: initialData?.sku
                  })
                : v.variantSku;
            }
          });
        }

        setValue('variants', nextVariants);
      }
    }
    toast.success(`Color "${trimmed}" agregado`);
  };

  const handleColorAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addColorVariant(colorInput);
    }
  };

  const handleColorRemove = (color: string) => {
    const updatedColors = watchColors.filter(c => c !== color);
    setValue('colors', updatedColors);

    // Remover también la variante de ese color de la lista de variantes
    const currentVariants = (watch('variants') || []).filter((v: any) => v.color !== color && v.color !== 'ÚNICO');

    if (updatedColors.length === 0 && isMaterialOrMachinery) {
      const userSize = (watchSizes && watchSizes.length > 0 && watchSizes[0]) ? watchSizes[0] : 'ESTÁNDAR';
      const isSpecialSku = ['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(watchInventoryType);
      const userCorrelative = watchCorrelative && watchCorrelative.trim()
        ? watchCorrelative.replace(/\D/g, '').padStart(4, '0').slice(-4)
        : undefined;
      const baseSku = isSpecialSku
        ? generateAvioSKU({
            name: watchName,
            category: watchCategory,
            size: userSize,
            color: 'UN',
            location: watchLocation || 'A1',
            correlative: userCorrelative,
            existingSku: initialData?.sku
          })
        : (watch('sku') || undefined);
      setValue('variants', [{
        size: userSize,
        color: 'ÚNICO',
        stock: 0,
        initialStock: 0,
        variantSku: baseSku,
        location: watchLocation || 'A1'
      }]);
    } else {
      // Si queda solo 1 variante en avíos, su SKU debe ser igual al SKU base
      const userSize = (watchSizes && watchSizes.length > 0 && watchSizes[0]) ? watchSizes[0] : 'ESTÁNDAR';
      const isSpecialSku = ['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(watchInventoryType);
      const userCorrelative = watchCorrelative && watchCorrelative.trim()
        ? watchCorrelative.replace(/\D/g, '').padStart(4, '0').slice(-4)
        : undefined;
      if (currentVariants.length === 1 && isSpecialSku) {
        currentVariants[0].variantSku = generateAvioSKU({
          name: watchName,
          category: watchCategory,
          size: userSize,
          color: currentVariants[0].color,
          location: watchLocation || 'A1',
          correlative: userCorrelative,
          existingSku: initialData?.sku
        });
      }
      setValue('variants', currentVariants);
    }

    toast.success(`Color "${color}" y su variante eliminados`);
  };

  const handleVariantRemove = (idxToRemove: number, variantColor: string) => {
    const currentVariants = [...(watch('variants') || [])];
    if (idxToRemove < 0 || idxToRemove >= currentVariants.length) return;

    currentVariants.splice(idxToRemove, 1);

    // Si ya no quedan variantes con ese color, quitarlo también de watchColors
    const stillHasColor = currentVariants.some((v: any) => v.color === variantColor);
    if (!stillHasColor) {
      setValue('colors', watchColors.filter(c => c !== variantColor));
    }

    if (currentVariants.length === 0 && isMaterialOrMachinery) {
      const userSize = (watchSizes && watchSizes.length > 0 && watchSizes[0]) ? watchSizes[0] : 'ESTÁNDAR';
      const isSpecialSku = ['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(watchInventoryType);
      const userCorrelative = watchCorrelative && watchCorrelative.trim()
        ? watchCorrelative.replace(/\D/g, '').padStart(4, '0').slice(-4)
        : undefined;
      const baseSku = isSpecialSku
        ? generateAvioSKU({
            name: watchName,
            category: watchCategory,
            size: userSize,
            color: 'UN',
            location: watchLocation || 'A1',
            correlative: userCorrelative,
            existingSku: initialData?.sku
          })
        : (watch('sku') || undefined);
      setValue('variants', [{
        size: userSize,
        color: 'ÚNICO',
        stock: 0,
        initialStock: 0,
        variantSku: baseSku,
        location: watchLocation || 'A1'
      }]);
    } else {
      // Si queda solo 1 variante en avíos, su SKU debe ser igual al SKU base
      const userSize = (watchSizes && watchSizes.length > 0 && watchSizes[0]) ? watchSizes[0] : 'ESTÁNDAR';
      const isSpecialSku = ['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(watchInventoryType);
      const userCorrelative = watchCorrelative && watchCorrelative.trim()
        ? watchCorrelative.replace(/\D/g, '').padStart(4, '0').slice(-4)
        : undefined;
      if (currentVariants.length === 1 && isSpecialSku) {
        currentVariants[0].variantSku = generateAvioSKU({
          name: watchName,
          category: watchCategory,
          size: userSize,
          color: currentVariants[0].color,
          location: watchLocation || 'A1',
          correlative: userCorrelative,
          existingSku: initialData?.sku
        });
      }
      setValue('variants', currentVariants);
    }

    toast.success(`Variante (${variantColor}) eliminada`);
  };

  const handleFormSubmit = (data: ProductFormData) => {
    // Si no se especifica ubicación en almacén o se deja en blanco, asignar 'A1' por defecto
    data.location = (data.location && data.location.trim()) ? data.location.trim().toUpperCase() : 'A1';

    const isCorreas = (data.category || '').toLowerCase().includes('correa');
    const isMat = ['MATERIALES', 'MAQUINARIA', 'AVIOS', 'MERCHAN_DESIGN', 'OTROS'].includes(data.inventoryType) && !isCorreas;
    if (isMat) {
      const userSize = (data.sizes && data.sizes[0] && data.sizes[0].trim()) ? data.sizes[0].trim().toUpperCase() : 'ESTÁNDAR';
      data.sizes = [userSize];
      const validColors = (data.colors || []).filter(c => c && c.trim() && c.trim() !== 'ÚNICO');
      const userCorrelative = data.correlative && data.correlative.trim()
        ? data.correlative.replace(/\D/g, '').padStart(4, '0').slice(-4)
        : undefined;

      const isSpecialSku = ['AVIOS', 'MERCHAN_DESIGN', 'MATERIALES'].includes(data.inventoryType);

      if (validColors.length === 0) {
        data.colors = ['ÚNICO'];
        const avioSku = isSpecialSku
          ? generateAvioSKU({
              name: data.name,
              category: data.category,
              size: userSize,
              color: 'UN',
              location: data.location || 'A1',
              correlative: userCorrelative,
              existingSku: initialData?.sku
            })
          : (data.sku || undefined);
        if (isSpecialSku) {
          data.sku = avioSku;
        }
        data.variants = [{
          id: data.variants?.[0]?.id,
          size: userSize,
          color: 'ÚNICO',
          stock: data.variants?.[0]?.stock !== undefined ? data.variants[0].stock : (data.variants?.[0]?.initialStock || 0),
          initialStock: data.variants?.[0]?.initialStock || 0,
          location: data.location || undefined,
          variantSku: avioSku,
        }];
      } else {
        data.colors = validColors;
        // Filtrar cualquier variante 'ÚNICO' remanente cuando hay colores reales
        const existingVariants = (data.variants || []).filter((v: any) => v.color !== 'ÚNICO');
        const baseAvioSku = isSpecialSku
          ? generateAvioSKU({
              name: data.name,
              category: data.category,
              size: userSize,
              color: validColors[0],
              location: data.location || 'A1',
              correlative: userCorrelative,
              existingSku: initialData?.sku
            })
          : (data.sku || undefined);
        if (isSpecialSku) {
          data.sku = baseAvioSku;
        }

        const isOnlyVariant = validColors.length === 1;

        const finalVariants: any[] = [];
        validColors.forEach(color => {
          const existing = existingVariants.find((v: any) => v.color === color);
          const computedVariantSku = isOnlyVariant
            ? baseAvioSku
            : (isSpecialSku
                ? generateAvioSKU({
                    name: data.name,
                    category: data.category,
                    size: userSize,
                    color,
                    location: data.location || 'A1',
                    correlative: userCorrelative,
                    existingSku: initialData?.sku
                  })
                : (existing?.variantSku || undefined));

          finalVariants.push({
            id: existing?.id,
            size: userSize,
            color: color,
            stock: existing?.stock !== undefined ? existing.stock : (existing?.initialStock || 0),
            initialStock: existing?.initialStock || 0,
            location: data.location || undefined,
            variantSku: computedVariantSku,
          });
        });

        // Si hay colores definidos, NUNCA incluir la variante 'ÚNICO'
        data.variants = finalVariants;
      }
    } else if (data.sizes && data.sizes.length > 0 && data.colors && data.colors.length > 0 && !data.op) {
      // For products with sizes and colors (like 1ra or Correas without OP):
      const existingVariants = data.variants || [];
      const generatedVariants: any[] = [];
      data.sizes.forEach(size => {
        data.colors!.forEach(color => {
          const existing = existingVariants.find((v: any) => v.size === size && v.color === color);
          generatedVariants.push({
            id: existing?.id,
            size,
            color,
            stock: existing?.stock !== undefined ? existing.stock : (existing?.initialStock || 0),
            initialStock: existing?.initialStock || 0,
            variantSku: existing?.variantSku || undefined,
          });
        });
      });
      data.variants = generatedVariants;
    }

    if (data.op && data.opVariants) {
      const existingVariants = data.variants || [];
      const nextVariants: any[] = [];

      Object.entries(data.opVariants).forEach(([size, colors]: [string, any]) => {
        colors.forEach((color: string) => {
          // Buscamos si ya existe esta combinación talla/color en las variantes originales
          const existing = existingVariants.find((v: any) => v.size === size && v.color === color);
          const importedQty = data.importedStockQuantities?.[size]?.[color] || 0;

          if (existing) {
            nextVariants.push({
              id: existing.id,
              size,
              color,
              stock: existing.stock !== undefined ? existing.stock : (existing.initialStock !== undefined ? existing.initialStock : importedQty),
              initialStock: existing.initialStock !== undefined ? existing.initialStock : importedQty,
              variantSku: existing.variantSku,
            });
          } else {
            nextVariants.push({
              size,
              color,
              initialStock: importedQty,
              stock: importedQty,
            });
          }
        });
      });

      data.variants = nextVariants;
    }

    onSubmit(data);
  };

  const handleFormError = (formErrors: any) => {
    console.error('Errores de validación en formulario de producto:', formErrors);
    const errorKeys = Object.keys(formErrors);
    if (errorKeys.length > 0) {
      const firstError = formErrors[errorKeys[0]];
      toast.error(firstError?.message || 'Por favor completa todos los campos requeridos (*) antes de guardar');
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit, handleFormError)} className="space-y-6">
      {/* ── Información Básica ── */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-blue-50/50 to-indigo-50/30">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Package className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">Información Básica</h2>
              <p className="text-[10px] text-gray-400">Datos principales del producto</p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Nombre */}
            <div className="md:col-span-2">
              <label className={labelClass}>
                <Tag className="w-3.5 h-3.5" />
                Nombre del Producto <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                className={`${inputBase} ${errors.name ? inputError : inputNormal}`}
                placeholder="Ej: Jeans Skinny Fit Premium"
              />
              {errors.name && (
                <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {errors.name.message}
                </p>
              )}
            </div>

            {/* Tipo de Inventario */}
            <div>
              <label className={labelClass}>
                <Package className="w-3.5 h-3.5 text-blue-600" />
                Tipo de Inventario <span className="text-red-400">*</span>
              </label>
              <select
                {...register('inventoryType')}
                onChange={(e) => {
                  const newType = e.target.value;
                  setValue('inventoryType', newType);
                  // Establecer primera categoría por defecto para el tipo seleccionado si la actual no pertenece
                  const nextCats = CATEGORIES_BY_INVENTORY_TYPE[newType] || [];
                  if (nextCats.length > 0 && !nextCats.some(c => c.value === watch('category'))) {
                    setValue('category', nextCats[0].value);
                  }
                  // Sugerir unidad por defecto solo si no está definida
                  const currentUnit = watch('unit');
                  if (!currentUnit || currentUnit === 'UND') {
                    if (newType === 'MATERIALES') {
                      setValue('unit', 'METROS');
                    } else {
                      setValue('unit', 'UND');
                    }
                  }
                }}
                className={`${inputBase} cursor-pointer appearance-none font-bold ${errors.inventoryType ? inputError : inputNormal}`}
              >
                <option value="TERMINADOS">📦 Productos Terminados (1ra Calidad)</option>
                <option value="PROCESO">⏳ Productos en Proceso</option>
                <option value="SEGUNDA">♻️ Productos de Segunda</option>
                <option value="TALLAS ESPECIALES">🌟 Tallas Especiales (Plus Size)</option>
                <option value="AVIOS">🧷 Avíos de Confección</option>
                <option value="MATERIALES">🧱 Materiales y Telas</option>
                <option value="MAQUINARIA">⚙️ Maquinarias y Equipos</option>
                <option value="OTROS">📋 Otros / Suministros</option>
              </select>
              {errors.inventoryType && (
                <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {errors.inventoryType.message}
                </p>
              )}
            </div>

            {/* Categoría Dinámica según Tipo de Inventario */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  Categoría ({watchInventoryType}) <span className="text-red-400">*</span>
                </label>
              </div>
              <select
                {...register('category')}
                className={`${inputBase} cursor-pointer appearance-none ${errors.category ? inputError : inputNormal}`}
              >
                <option value="">-- Seleccionar categoría --</option>
                {(CATEGORIES_BY_INVENTORY_TYPE[watchInventoryType] || CATEGORIES_BY_INVENTORY_TYPE.TERMINADOS).map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
                {/* Opción personalizada si el producto ya tiene otra categoría guardada */}
                {watch('category') && 
                  !(CATEGORIES_BY_INVENTORY_TYPE[watchInventoryType] || []).some(c => c.value === watch('category')) && (
                    <option value={watch('category')}>
                      🏷️ {watch('category')} (Personalizada)
                    </option>
                  )}
              </select>
              {errors.category && (
                <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {errors.category.message}
                </p>
              )}
            </div>

            {/* Unidad de Medida */}
            <div>
              <label className={labelClass}>
                <Ruler className="w-3.5 h-3.5 text-blue-500" />
                Unidad de Medida <span className="text-red-400">*</span>
              </label>
              <select
                {...register('unit')}
                className={`${inputBase} cursor-pointer appearance-none font-semibold ${errors.unit ? inputError : inputNormal}`}
              >
                {UNITS_OF_MEASURE.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[10px] text-gray-400 flex items-center gap-1">
                <Info className="w-3 h-3" />
                {['MATERIALES', 'AVIOS'].includes(watchInventoryType)
                  ? 'Determina cómo se registrará el stock y entradas por código de barras (ej. Metros o Unidades).'
                  : 'Unidad de conteo de inventario (por defecto Unidades).'}
              </p>
            </div>

            {/* Stock Mínimo */}
            <div>
              <label className={labelClass}>
                <Hash className="w-3.5 h-3.5 text-amber-500" />
                Stock Mínimo
              </label>
              <input
                type="number"
                step="any"
                {...register('minStock', { valueAsNumber: true })}
                className={`${inputBase} ${inputNormal}`}
                placeholder="5"
                min="0"
              />
              <p className="mt-1.5 text-[10px] text-gray-400 flex items-center gap-1">
                <Info className="w-3 h-3" /> Alerta cuando el stock baje de este número
              </p>
            </div>

            {/* Peso (Opcional - especial para avíos o insumos) */}
            <div>
              <label className={labelClass}>
                <Scale className="w-3.5 h-3.5 text-emerald-500" />
                Peso (Opcional)
              </label>
              <input
                type="number"
                step="any"
                {...register('weight', {
                  setValueAs: (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? undefined : Number(v)),
                })}
                className={`${inputBase} ${inputNormal}`}
                placeholder="Ej: 0.5 (kg o g)"
                min="0"
              />
              <p className="mt-1.5 text-[10px] text-gray-400 flex items-center gap-1">
                <Info className="w-3 h-3" /> Peso referencial del avío o insumo (opcional).
              </p>
            </div>

            {/* Ubicación en Almacén */}
            <div className={['AVIOS', 'MATERIALES'].includes(watchInventoryType) ? 'md:col-span-1' : ''}>
              <label className={labelClass}>
                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                Ubicación en Almacén <span className="text-gray-400 text-[10px] font-medium">(Por defecto A1)</span>
              </label>
              <input
                type="text"
                {...register('location')}
                className={`${inputBase} uppercase font-bold tracking-wider ${errors.location ? inputError : inputNormal}`}
                placeholder="A1"
              />
              <p className="mt-1.5 text-[10px] text-gray-400 flex items-center gap-1">
                <Info className="w-3 h-3" /> Ubicación en almacén (si se deja vacío se asigna automáticamente A1).
              </p>
            </div>

            {/* Correlativo de Avíos o Materiales (Opcional - editable) */}
            {['AVIOS', 'MATERIALES'].includes(watchInventoryType) && (
              <div className="md:col-span-1">
                <label className={labelClass}>
                  <Hash className="w-3.5 h-3.5 text-blue-500" />
                  Correlativo de {watchInventoryType === 'MATERIALES' ? 'Material' : 'Avío'} <span className="text-blue-600 font-bold text-[10px]">(4 dígitos - Opcional)</span>
                </label>
                <input
                  type="text"
                  maxLength={4}
                  {...register('correlative')}
                  className={`${inputBase} font-mono font-bold tracking-widest ${inputNormal}`}
                  placeholder="Ej: 0010, 0025 (Auto si vacío)"
                />
                <p className="mt-1.5 text-[10px] text-gray-400 flex items-center gap-1">
                  <Info className="w-3 h-3" /> Si se deja vacío, se generará o conservará automáticamente.
                </p>
              </div>
            )}

            {/* Nomenclatura SKU Especial para Avíos o Materiales */}
            {['AVIOS', 'MATERIALES'].includes(watchInventoryType) && avioSkuPreview && (
              <div className="md:col-span-2 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-5 rounded-2xl shadow-lg border border-indigo-500/30 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-800/40 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-indigo-500/20 rounded-xl border border-indigo-400/30 text-amber-400">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-widest text-indigo-200 flex items-center gap-2">
                        Nomenclatura SKU de {watchInventoryType === 'MATERIALES' ? 'Materiales' : 'Avíos'}
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Auto-calculado</span>
                      </h4>
                      <p className="text-[11px] text-gray-300">Formato: [DESCRIPCIÓN] + [CORRELATIVO] + [TALLA] + [COLOR] + [UBICACIÓN]</p>
                    </div>
                  </div>
                  <div className="px-4 py-2 bg-black/40 rounded-xl border border-amber-400/40 text-center font-mono font-black text-base tracking-widest text-amber-300 shadow-inner">
                    {avioSkuPreview.full}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                  <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-2.5 flex flex-col justify-center">
                    <span className="text-[9px] font-black uppercase tracking-wider text-red-300">1. Descripción</span>
                    <span className="text-sm font-black text-red-400 font-mono mt-0.5">{avioSkuPreview.desc}</span>
                  </div>
                  <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-2.5 flex flex-col justify-center">
                    <span className="text-[9px] font-black uppercase tracking-wider text-blue-300">2. Correlativo</span>
                    <span className="text-sm font-black text-blue-400 font-mono mt-0.5">{avioSkuPreview.corr}</span>
                  </div>
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-2.5 flex flex-col justify-center">
                    <span className="text-[9px] font-black uppercase tracking-wider text-emerald-300">3. Tallas</span>
                    <span className="text-sm font-black text-emerald-400 font-mono mt-0.5">{avioSkuPreview.size}</span>
                  </div>
                  <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-2.5 flex flex-col justify-center">
                    <span className="text-[9px] font-black uppercase tracking-wider text-purple-300">4. Colores</span>
                    <span className="text-sm font-black text-purple-400 font-mono mt-0.5">{avioSkuPreview.color}</span>
                  </div>
                  <div className="bg-amber-700/10 border border-amber-600/30 rounded-xl p-2.5 flex flex-col justify-center col-span-2 sm:col-span-1">
                    <span className="text-[9px] font-black uppercase tracking-wider text-amber-300">5. Ubicación</span>
                    <span className="text-sm font-black text-amber-400 font-mono mt-0.5">{avioSkuPreview.location}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Campo Entalle */}
            {['TERMINADOS', 'PROCESO', 'SEGUNDA', 'TALLAS ESPECIALES'].includes(watchInventoryType) && (
              <div className="md:col-span-2">
                <label className={labelClass}>
                  <Hash className="w-3.5 h-3.5 text-indigo-500" />
                  Entalle (Código Interno)
                </label>
                <input
                  type="text"
                  {...register('entalle')}
                  className={`${inputBase} ${errors.entalle ? inputError : inputNormal}`}
                  placeholder="Ej: E-001"
                />
                {errors.entalle && (
                  <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {(errors.entalle as any).message}
                  </p>
                )}
              </div>
            )}

            {/* Descripción */}
            <div className="md:col-span-2">
              <label className={labelClass}>
                <Info className="w-3.5 h-3.5" />
                Descripción
              </label>
              <textarea
                {...register('description')}
                rows={3}
                className={`${inputBase} ${inputNormal} resize-none`}
                placeholder="Descripción detallada del producto (opcional)"
              />
            </div>

            {/* Imagen del Producto */}
            <div className="md:col-span-2 space-y-2">
              <label className={labelClass}>
                <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
                Imagen del Producto
              </label>
              <div className="flex items-center gap-5">
                <input
                  type="file"
                  accept="image/png, image/jpeg, image/jpg"
                  id="product-image-upload"
                  className="hidden"
                  onChange={handleUploadImage}
                />
                <label
                  htmlFor="product-image-upload"
                  className="px-6 py-3 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition rounded-xl font-bold cursor-pointer text-sm flex items-center gap-2 border border-indigo-100 shadow-sm"
                >
                  {isUploading ? 'Subiendo...' : 'Seleccionar Imagen'}
                </label>
                {watchImageUrl && (
                  <div className="relative w-16 h-16 bg-gray-50 border border-gray-100 rounded-xl overflow-hidden shadow-sm">
                    <img src={getImageUrl(watchImageUrl)} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setValue('imageUrl', '')}
                      className="absolute top-0.5 right-0.5 p-1 bg-red-500 text-white rounded-md hover:bg-red-600 transition shadow"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* SKU Base (solo lectura en edición) */}
            {isEditing && watch('sku') && (
              <div>
                <label className={labelClass}>
                  <Barcode className="w-3.5 h-3.5 text-blue-500" />
                  SKU Base
                </label>
                <input
                  type="text"
                  value={watch('sku') || ''}
                  readOnly
                  className={`${inputBase} bg-gray-50 border-gray-200 cursor-not-allowed`}
                />
              </div>
            )}

            {/* Orden de Producción (solo lectura en edición) */}
            {isEditing && watch('op') && (
              <div>
                <label className={labelClass}>
                  <ClipboardCheck className="w-3.5 h-3.5 text-blue-500" />
                  Orden de Producción (OP)
                </label>
                <input
                  type="text"
                  value={watch('op') || ''}
                  readOnly
                  className={`${inputBase} bg-gray-50 border-gray-200 cursor-not-allowed`}
                />
              </div>
            )}

            {/* SKU and OP inputs removed because SKU is created through OP */}
          </div>
        </div>
      </div>

      {/* ── Precios ── */}
      {showPrices && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-emerald-50/50 to-green-50/30">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-100 rounded-lg">
                <DollarSign className="w-4 h-4 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Precios</h2>
                <p className="text-[10px] text-gray-400">Define los precios de compra y venta</p>
              </div>
            </div>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Precio de Compra */}
              <div>
                <label className={labelClass}>
                  <DollarSign className="w-3.5 h-3.5" />
                  {['TERMINADOS', 'PROCESO', 'SEGUNDA', 'TALLAS ESPECIALES'].includes(watchInventoryType) ? 'Costo de Producción' : 'Precio de Compra'} <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-bold">S/</span>
                  <input
                    type="number"
                    step="any"
                    {...register('purchasePrice', { valueAsNumber: true })}
                    className={`${inputBase} pl-10 ${errors.purchasePrice ? inputError : inputNormal}`}
                    placeholder="0.00"
                    min="0"
                  />
                </div>
                {errors.purchasePrice && (
                  <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {(errors.purchasePrice as any).message}
                  </p>
                )}
              </div>

              {/* Precio Sugerido */}
              {!isMaterialOrMachinery && (
                <div>
                  <label className={labelClass}>
                    <DollarSign className="w-3.5 h-3.5" />
                    Precio Sugerido <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-bold">S/</span>
                    <input
                      type="number"
                      step="any"
                      {...register('sellingPrice', { valueAsNumber: true })}
                      className={`${inputBase} pl-10 ${errors.sellingPrice ? inputError : inputNormal}`}
                      placeholder="0.00"
                      min="0"
                    />
                  </div>
                  {errors.sellingPrice && (
                    <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {(errors.sellingPrice as any).message}
                    </p>
                  )}
                </div>
              )}

              {/* Precio Real */}
              {!isMaterialOrMachinery && (
                <div>
                  <label className={labelClass}>
                    <DollarSign className="w-3.5 h-3.5" />
                    Precio Real <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-bold">S/</span>
                    <input
                      type="number"
                      step="any"
                      {...register('realPrice', { valueAsNumber: true })}
                      className={`${inputBase} pl-10 ${errors.realPrice ? inputError : inputNormal}`}
                      placeholder="0.00"
                      min="0"
                    />
                  </div>
                  {errors.realPrice && (
                    <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {(errors.realPrice as any).message}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Margen de Ganancia - Solo si no es material/maquinaria */}
      {showPrices && !isMaterialOrMachinery && watchPurchasePrice > 0 && watchRealPrice > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 -mt-3">
          <div className={`flex items-center justify-between p-4 rounded-xl border ${margin > 0
            ? 'bg-gradient-to-r from-emerald-50 to-green-50 border-emerald-200'
            : 'bg-gradient-to-r from-red-50 to-rose-50 border-red-200'
            }`}>
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${margin > 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
                <TrendingUp className={`w-4 h-4 ${margin > 0 ? 'text-emerald-600' : 'text-red-600'}`} />
              </div>
              <div>
                <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Margen de ganancia estimado</p>
                <p className={`text-lg font-black ${margin > 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                  S/ {(watchRealPrice - watchPurchasePrice).toFixed(2)}
                </p>
              </div>
            </div>
            <div className={`text-right px-4 py-2 rounded-xl ${margin > 0 ? 'bg-emerald-100/80' : 'bg-red-100/80'}`}>
              <p className={`text-xl font-black ${margin > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {margin.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Tallas y Colores (Prendas y Correas) ── */}
      {hasSizeAndColorVariants && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-violet-50/50 to-purple-50/30">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-violet-100 rounded-lg">
                <Layers className="w-4 h-4 text-violet-600" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Variantes Disponibles</h2>
                <p className="text-[10px] text-gray-400">Selecciona las tallas y colores que tendrá este producto</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Tallas Grid */}
            <div>
              <label className={labelClass}>
                <Ruler className="w-3.5 h-3.5" />
                Tallas Disponibles (Del 28 al 46) <span className="text-red-400">*</span>
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-3">
                {AVAILABLE_SIZES.map((size) => {
                  const isChecked = watchSizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handleSizeToggle(size)}
                      className={`py-2 px-3 text-sm font-bold rounded-xl border transition-all ${
                        isChecked
                          ? 'bg-violet-600 border-violet-600 text-white shadow-sm'
                          : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
              {errors.sizes && (
                <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {errors.sizes.message}
                </p>
              )}
            </div>

            {/* Colores Tags */}
            <div>
              <label className={labelClass}>
                <Palette className="w-3.5 h-3.5" />
                Colores del Producto <span className="text-red-400">*</span>
              </label>
              
              {/* Tags Container */}
              {watchColors.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {watchColors.map((color) => (
                    <span
                      key={color}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 border border-gray-200 text-gray-700 rounded-full text-xs font-bold transition-all"
                    >
                      {color}
                      <button
                        type="button"
                        onClick={() => handleColorRemove(color)}
                        className="w-4 h-4 rounded-full bg-gray-300 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px] transition-colors"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={colorInput}
                onChange={(e) => setColorInput(e.target.value)}
                onKeyDown={handleColorAdd}
                className={inputBase}
                placeholder="Escribe un color y presiona Enter para agregarlo..."
              />
              <p className="mt-1.5 text-[10px] text-gray-400">
                Escribe un color (ej. Negro, Azul Marino, Celeste) y presiona **Enter**
              </p>
              {errors.colors && (
                <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.colors.message}
                </p>
              )}
            </div>

            {/* OP Configuration Section (Visible only when importing from OP) */}
            {watchOp && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50/50 border border-blue-200 rounded-3xl p-6 space-y-4 text-left">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center"><ClipboardCheck className="w-5 h-5" /></div>
                    <div>
                      <h4 className="text-sm font-bold text-gray-900">Vincular a Orden de Producción (OP: {watchOp})</h4>
                      <p className="text-xs text-gray-500 font-medium">Asigna y autogenera SKUs únicos de 12 dígitos basados en la OP</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={openOpConfig}
                    className="flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-md shadow-blue-500/20"
                  >
                    <Plus className="w-4 h-4" /> Configurar OP
                  </button>
                </div>

                {/* Summary of current OP configuration */}
                {Object.keys(watchOpVariants).length > 0 ? (
                  <div className="bg-white/80 border border-blue-100 rounded-2xl p-4 text-xs space-y-2">
                    <p className="font-bold text-blue-800 uppercase tracking-wider text-[10px]">Configuración Guardada:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {Object.entries(watchOpVariants).map(([size, colors]: [string, any]) => {
                        if (colors.length === 0) return null;
                        return (
                          <div key={size} className="p-2 bg-gray-50 rounded-xl border border-gray-100">
                            <span className="font-black text-gray-700">Talla {size}:</span>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {colors.map((c: string) => {
                                const sizeQuantities = watchImportedStockQuantities[size] || {};
                                const assignedQty = sizeQuantities[c] || 0;
                                return (
                                  <span key={c} className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    assignedQty > 0 ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-blue-50 text-blue-700 border border-blue-100'
                                  }`}>
                                    {c} {assignedQty > 0 ? `(${assignedQty} uds)` : '(0 stock)'}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <span>Debe hacer clic en <strong>Configurar OP</strong> para definir qué tallas y colores se generarán para esta OP.</span>
                  </div>
                )}
                {errors.opVariants && (
                  <p className="text-xs text-red-500 flex items-center gap-1 font-bold">
                    <AlertCircle className="w-3.5 h-3.5" /> {(errors.opVariants as any).message}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Colores / Variantes para Avíos, Materiales, Maquinaria, Otros (Opcional) ── */}
      {showMaterialOptionalColors && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-amber-50/50 to-orange-50/30">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Palette className="w-4 h-4 text-amber-600" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Colores / Variantes del Producto (Opcional)</h2>
                <p className="text-[10px] text-gray-400">
                  Si este material o avío tiene diferentes colores (ej. Azul, Blanco, Negro), agrégalos aquí para generar un SKU por cada color. Si lo dejas vacío, funcionará como producto único con su SKU base.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Talla / Medida Editable */}
            <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200/70">
              <label className="flex items-center gap-1.5 text-xs font-black text-amber-900 uppercase tracking-wider mb-1.5">
                <Ruler className="w-3.5 h-3.5 text-amber-600" />
                Talla / Medida del Producto {watchInventoryType === 'MATERIALES' ? '(Material)' : '(Avío)'}
              </label>
              <div className="flex gap-2 items-center">
                <input
                  type="text"
                  value={watchSizes && watchSizes.length > 0 ? watchSizes[0] : 'ESTÁNDAR'}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setValue('sizes', [val]);
                  }}
                  className={`${inputBase} uppercase font-bold tracking-wider ${inputNormal}`}
                  placeholder="Ej: ESTÁNDAR, ST, 32, 28, M, 15MM..."
                />
              </div>
              <p className="mt-1.5 text-[11px] text-amber-800/90 flex items-center gap-1 font-medium">
                <Info className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                Si es <strong>ESTÁNDAR</strong> (o lo dejas por defecto), en el SKU se generará automáticamente como <strong>ST</strong>. Si especificas otra medida (ej. 32, 28, M), se reflejará en el SKU y en las variantes.
              </p>
            </div>

            {/* Tags Container */}
            {watchColors.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {watchColors.map((color) => (
                  <span
                    key={color}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-full text-xs font-bold transition-all"
                  >
                    🎨 {color}
                    <button
                      type="button"
                      onClick={() => handleColorRemove(color)}
                      className="w-4 h-4 rounded-full bg-amber-200 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px] transition-colors"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={colorInput}
                onChange={(e) => setColorInput(e.target.value)}
                onKeyDown={handleColorAdd}
                className={inputBase}
                placeholder="Escribe un color (ej. Blanco, Azul Noche, Negro) y presiona Enter o Agregar..."
              />
              <button
                type="button"
                onClick={() => addColorVariant(colorInput)}
                className="px-5 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shrink-0 transition"
              >
                + Agregar Color
              </button>
            </div>
            <p className="text-[10px] text-gray-400">
              💡 Cada color agregado creará una variante con su propio código de barras para entradas y salidas.
            </p>
          </div>
        </div>
      )}

      {/* ── Detalle de Variantes y SKUs (Solo Edición) ── */}
      {isEditing && watch('variants') && watch('variants')!.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-blue-50/50 to-indigo-50/30">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Barcode className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Variantes y SKUs Registrados</h2>
                <p className="text-[10px] text-gray-400">Listado de combinaciones, códigos de barras y stock actual</p>
              </div>
            </div>
          </div>

          <div className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    <th className="pb-3 font-semibold text-gray-500">Talla</th>
                    <th className="pb-3 font-semibold text-gray-500">Color</th>
                    <th className="pb-3 font-semibold text-gray-500">SKU de Variante</th>
                    <th className="pb-3 font-semibold text-right text-gray-500">Stock Actual</th>
                    <th className="pb-3 font-semibold text-center text-gray-500 w-24">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {watch('variants')?.map((variant: any, idx: number) => {
                    const stock = variant.stock !== undefined ? variant.stock : variant.initialStock;
                    return (
                      <tr key={variant.id || idx} className="hover:bg-gray-50/50 transition-colors">
                        <td className="py-3 text-sm font-bold text-gray-800">
                          <span className="inline-flex items-center justify-center px-2.5 py-1 bg-violet-50 text-violet-700 rounded-lg text-xs font-black">
                            {variant.size}
                          </span>
                        </td>
                        <td className="py-3 text-sm font-bold text-gray-800 capitalize">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-violet-400 shrink-0" />
                            {variant.color}
                          </span>
                        </td>
                        <td className="py-3 text-sm font-mono font-bold text-blue-600">
                          <div className="flex items-center gap-1.5">
                            <Barcode className="w-4 h-4 text-gray-400" />
                            {variant.variantSku}
                          </div>
                        </td>
                        <td className="py-3 text-sm font-bold text-gray-800 text-right">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${
                            stock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                          }`}>
                            {stock || 0} uds
                          </span>
                        </td>
                        <td className="py-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleVariantRemove(idx, variant.color)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            title={`Eliminar variante ${variant.color}`}
                          >
                            <Trash2 className="w-4 h-4 mx-auto" />
                          </button>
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

      {/* OP CONFIGURATION MODAL */}
      <AnimatePresence>
        {showOpConfigModal && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-md"
              onClick={() => setShowOpConfigModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col border border-white z-10 text-left"
            >
              <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-blue-50 to-white">
                <div>
                  <h2 className="text-2xl font-black text-gray-900">Configurar OP: {watchOp}</h2>
                  <p className="text-xs font-bold text-blue-600 mt-1 uppercase tracking-widest">
                    Vincular Tallas, Colores y Autogenerar SKUs
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOpConfigModal(false)}
                  className="p-3 bg-white hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-2xl transition shadow-xl shadow-gray-200/30"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-6">
                {/* Imported stock assignment banner */}
                {importedMetadata && (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-left flex gap-4 text-xs text-amber-800 w-full">
                    <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-4">
                      <div>
                        <p className="font-black uppercase tracking-wider mb-1 text-sm text-amber-900">Distribución de Stock Importado</p>
                        <p className="font-medium text-amber-800/90 leading-relaxed">
                          Distribuye las unidades importadas de cada talla entre sus respectivos colores a producir:
                        </p>
                      </div>
                      
                      <div className="space-y-4 divide-y divide-amber-200/50">
                        {importedMetadata.items.map((item) => {
                          const sizeColors = localOpVariants[item.size] || [];
                          const sizeQuantities = localImportedStockQuantities[item.size] || {};

                          // Calculate sum of currently assigned quantities for this size
                          const sumAssigned = sizeColors.reduce((sum, color) => sum + (sizeQuantities[color] || 0), 0);
                          const isMatch = sumAssigned === item.quantity;

                          return (
                            <div key={item.size} className="pt-4 first:pt-0 space-y-2">
                              <p className="font-black text-amber-950 text-xs uppercase tracking-wider">
                                Talla {item.size} <span className="font-medium text-amber-800">({item.quantity} uds. importadas)</span>
                              </p>

                              {sizeColors.length === 0 ? (
                                <p className="text-red-600 font-bold bg-red-50 p-2.5 rounded-xl border border-red-200 mt-2">
                                  ⚠️ Selecciona al menos un color para la Talla {item.size} en la lista de abajo para asignarle stock.
                                </p>
                              ) : (
                                <div className="space-y-2 bg-white/70 p-3 rounded-2xl border border-amber-200/60 shadow-sm max-w-md">
                                  {sizeColors.map(color => (
                                    <div key={color} className="flex items-center justify-between gap-3 py-0.5">
                                      <span className="font-bold text-gray-700 capitalize flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-violet-500" />
                                        {color}
                                      </span>
                                      <div className="flex items-center gap-2">
                                        <input
                                          type="number"
                                          min="0"
                                          max={item.quantity}
                                          value={sizeQuantities[color] ?? 0}
                                          onChange={(e) => {
                                            const val = parseInt(e.target.value, 10);
                                            setLocalImportedStockQuantities(prev => {
                                              const sizeData = prev[item.size] || {};
                                              return {
                                                ...prev,
                                                [item.size]: {
                                                  ...sizeData,
                                                  [color]: isNaN(val) ? 0 : Math.max(0, val)
                                                }
                                              };
                                            });
                                          }}
                                          className="w-20 px-2 py-1.5 border border-gray-200 rounded-xl text-center font-bold text-gray-800 outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500"
                                          placeholder="0"
                                        />
                                        <span className="text-[10px] text-gray-400 font-bold">uds</span>
                                      </div>
                                    </div>
                                  ))}
                                  
                                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold mt-2">
                                    <span className="text-gray-500">Asignado:</span>
                                    <span className={isMatch ? 'text-emerald-600 font-black' : 'text-rose-600 font-black'}>
                                      {sumAssigned} / {item.quantity} uds
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Sizes and Colors Mapping grid */}
                <div className="space-y-4 divide-y divide-gray-100 bg-gray-50/50 p-6 rounded-3xl border border-gray-100">
                  <h4 className="font-bold text-gray-900 text-sm">Combinaciones a Producir</h4>
                  {watchSizes.length > 0 ? (
                    watchSizes.map((size: string) => {
                      const sizeColors = localOpVariants[size] || [];
                      const allProductColors = watchColors || [];

                      return (
                        <div key={size} className="pt-4 first:pt-0 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-gray-700 bg-gray-100 px-3 py-1 rounded-xl">Talla {size}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const currentColors = localOpVariants[size] || [];
                                const nextColors = currentColors.length === allProductColors.length ? [] : [...allProductColors];
                                
                                setLocalOpVariants(prev => ({
                                  ...prev,
                                  [size]: nextColors
                                }));

                                // Sync imported quantities if it is an imported size
                                if (importedMetadata && importedMetadata.items.some(i => i.size === size)) {
                                  const targetItem = importedMetadata.items.find(i => i.size === size)!;
                                  setLocalImportedStockQuantities(prevQuantities => {
                                    const nextQuantities = { ...prevQuantities };
                                    const sizeData: Record<string, number> = {};
                                    nextColors.forEach(color => {
                                      sizeData[color] = (prevQuantities[size] || {})[color] || 0;
                                    });
                                    if (nextColors.length === 1) {
                                      sizeData[nextColors[0]] = targetItem.quantity;
                                    }
                                    nextQuantities[size] = sizeData;
                                    return nextQuantities;
                                  });
                                }
                              }}
                              className="text-[10px] font-black text-blue-600 hover:text-blue-700 uppercase tracking-widest"
                            >
                              {sizeColors.length === allProductColors.length ? 'Desmarcar Todos' : 'Marcar Todos'}
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {allProductColors.map((color: string) => {
                              const isChecked = sizeColors.includes(color);
                              return (
                                <button
                                  key={color}
                                  type="button"
                                  onClick={() => {
                                    const currentColors = localOpVariants[size] || [];
                                    const updatedColors = currentColors.includes(color)
                                      ? currentColors.filter(c => c !== color)
                                      : [...currentColors, color];

                                    setLocalOpVariants(prev => ({
                                      ...prev,
                                      [size]: updatedColors
                                    }));

                                    // Sync imported quantities if it is an imported size
                                    if (importedMetadata && importedMetadata.items.some(i => i.size === size)) {
                                      const targetItem = importedMetadata.items.find(i => i.size === size)!;
                                      setLocalImportedStockQuantities(prevQuantities => {
                                        const nextQuantities = { ...prevQuantities };
                                        const sizeData = { ...(prevQuantities[size] || {}) };
                                        if (currentColors.includes(color)) {
                                          delete sizeData[color];
                                        } else {
                                          sizeData[color] = 0;
                                        }
                                        if (updatedColors.length === 1) {
                                          sizeData[updatedColors[0]] = targetItem.quantity;
                                        }
                                        nextQuantities[size] = sizeData;
                                        return nextQuantities;
                                      });
                                    }
                                  }}
                                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                                    isChecked
                                      ? 'bg-violet-600 border-violet-600 text-white shadow-sm'
                                      : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                                  }`}
                                >
                                  {color}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-gray-400 font-bold">Selecciona al menos una talla en el formulario principal.</p>
                  )}
                </div>
              </div>

              <div className="p-6 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowOpConfigModal(false)}
                  className="px-6 py-3 bg-white border border-gray-200 text-gray-500 rounded-xl text-xs font-bold hover:bg-gray-50 transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveOpConfig}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-blue-500/25"
                >
                  Guardar Configuración
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Botones de Acción ── */}
      <div className="flex items-center justify-between pt-2 pb-8">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="px-6 py-3 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 hover:border-gray-300 transition-all shadow-sm"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-bold rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:-translate-y-0.5"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              {isEditing ? 'Actualizando...' : 'Guardando...'}
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              {isEditing ? 'Actualizar Producto' : 'Guardar Producto'}
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
};