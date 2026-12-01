// backend/src/modules/products/products.service.ts
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateProductDto, UpdateProductDto, CreateVariantDto } from './dto/product.dto';
import { generateSKU, generateVariantSKU, generateAvioSKU } from '../../utils/sku-generator';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) { }

  async create(userId: string, createProductDto: CreateProductDto) {
    // Generar SKU principal único del producto si no se proporciona uno manual
    let sku = createProductDto.sku?.trim();
    if (sku) {
      const existingProduct = await this.prisma.product.findUnique({
        where: { sku },
      });
      if (existingProduct) {
        throw new BadRequestException(`El SKU "${sku}" ya está registrado en otro producto.`);
      }
    } else {
      const totalProducts = await this.prisma.product.count();
      let counter = Math.max(1, totalProducts + 1);

      if (
        createProductDto.inventoryType === 'AVIOS' ||
        createProductDto.inventoryType === 'MERCHAN_DESIGN' ||
        createProductDto.inventoryType === 'MATERIALES'
      ) {
        let avioCorr = createProductDto.correlative
          ? parseInt(String(createProductDto.correlative).replace(/\D/g, ''), 10)
          : counter;
        if (isNaN(avioCorr) || avioCorr <= 0) avioCorr = counter;

        while (true) {
          const candidateSku = generateAvioSKU({
            name: createProductDto.name,
            category: createProductDto.category,
            size: (createProductDto.sizes && createProductDto.sizes[0]) || '01',
            color: (createProductDto.colors && createProductDto.colors[0]) || 'UN',
            location: (createProductDto.location && createProductDto.location.trim())
              ? createProductDto.location.trim().toUpperCase()
              : 'A1',
            correlative: avioCorr,
          });
          const existing = await this.prisma.product.findUnique({
            where: { sku: candidateSku },
          });
          if (!existing) {
            sku = candidateSku;
            break;
          }
          avioCorr++;
        }
      } else {
        while (true) {
          const candidateSku = generateSKU(
            createProductDto.category,
            '00', // SKU base sin talla específica
            '000', // SKU base sin color específico
            counter
          );
          const existing = await this.prisma.product.findUnique({
            where: { sku: candidateSku },
          });
          if (!existing) {
            sku = candidateSku;
            break;
          }
          counter++;
        }
      }
    }

    // Crear producto de manera segura
    const product = await this.prisma.product.create({
      data: {
        sku,
        name: createProductDto.name,
        category: createProductDto.category,
        inventoryType: createProductDto.inventoryType || 'TERMINADOS',
        description: createProductDto.description,
        op: createProductDto.op,
        unit: createProductDto.unit || 'UND',
        entalle: createProductDto.entalle,
        purchasePrice: Number(createProductDto.purchasePrice) || 0,
        sellingPrice: Number(createProductDto.sellingPrice) || 0,
        realPrice: Number(createProductDto.realPrice) || 0.0,
        minStock: Number(createProductDto.minStock) || 5,
        weight: createProductDto.weight !== undefined && createProductDto.weight !== null ? Number(createProductDto.weight) : null,
        location: (createProductDto.location && createProductDto.location.trim()) ? createProductDto.location.trim().toUpperCase() : 'A1',
        sizes: createProductDto.sizes || [],
        colors: createProductDto.colors || [],
        imageUrl: createProductDto.imageUrl,
      } as any,
    });

    // Si viene de una compra, vincular el ítem
    if (createProductDto.purchaseItemId) {
      await this.prisma.purchaseItem.update({
        where: { id: createProductDto.purchaseItemId },
        data: {
          productId: product.id,
          status: 'RECIBIDO', // Marcar como ya inventariado/recibido (Consistente con Quality)
        },
      });
    }

    // Si hay variantes, crearlas
    if (createProductDto.variants && createProductDto.variants.length > 0) {
      const isOnlyVariant = createProductDto.variants.length === 1;
      for (const variant of createProductDto.variants) {
        await this.createVariant(userId, product.id, variant, isOnlyVariant);
      }
    } else if (createProductDto.sizes && createProductDto.sizes.length > 0 && createProductDto.colors && createProductDto.colors.length > 0 && !createProductDto.sizes.includes('ESTÁNDAR')) {
      for (const size of createProductDto.sizes) {
        for (const color of createProductDto.colors) {
          await this.createVariant(userId, product.id, {
            size,
            color,
            initialStock: 0,
          });
        }
      }
    } else {
      // Si no se proporcionaron variantes, crear la variante base única con el SKU del producto
      await this.createVariant(userId, product.id, {
        size: 'ESTÁNDAR',
        color: 'ÚNICO',
        variantSku: product.sku,
        initialStock: 0,
      }, true);
    }

    return this.findOne(product.id);
  }

  async createVariant(userId: string, productId: string, createVariantDto: CreateVariantDto, isOnlyVariant = false) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    // Verificar si ya existe la variante
    const existingVariant = await this.prisma.productVariant.findFirst({
      where: {
        productId,
        size: createVariantDto.size,
        color: createVariantDto.color,
      },
    });

    if (existingVariant) {
      throw new BadRequestException('Variant already exists');
    }

    // Generar SKU único para la variante si no se proporciona uno manual
    let variantSku = createVariantDto.variantSku;
    const isAvioOrMat = product.inventoryType === 'AVIOS' || product.inventoryType === 'MERCHAN_DESIGN' || product.inventoryType === 'MATERIALES';

    if (isOnlyVariant && isAvioOrMat) {
      variantSku = product.sku;
    } else if (!variantSku) {
      if (isAvioOrMat) {
        variantSku = generateAvioSKU({
          name: product.name,
          category: product.category,
          size: createVariantDto.size,
          color: createVariantDto.color,
          location: (createVariantDto.location && createVariantDto.location.trim()) ? createVariantDto.location.trim().toUpperCase() : (product.location || 'A1'),
        });
      } else if (product.op) {
        variantSku = await this.generateUniqueSkuForOp(product.op);
      } else if (isOnlyVariant || (createVariantDto.color === 'ÚNICO' && createVariantDto.size === 'ESTÁNDAR')) {
        variantSku = product.sku;
      } else {
        variantSku = generateVariantSKU(
          product.sku,
          createVariantDto.size,
          createVariantDto.color
        );
      }
    }

    // Garantizar que variantSku sea verdaderamente único en la base de datos
    let candidateVariantSku = variantSku;
    let vCounter = 1;
    while (await this.prisma.productVariant.findUnique({ where: { variantSku: candidateVariantSku } })) {
      candidateVariantSku = `${variantSku}-${vCounter}`;
      vCounter++;
    }
    variantSku = candidateVariantSku;

    const variant = await this.prisma.productVariant.create({
      data: {
        productId,
        size: createVariantDto.size,
        color: createVariantDto.color,
        stock: createVariantDto.initialStock || 0,
        variantSku,
        location: (createVariantDto.location && createVariantDto.location.trim()) ? createVariantDto.location.trim().toUpperCase() : (product.location || 'A1'),
        op: product.op || undefined,
      },
    });

    // Registrar movimiento si hay stock inicial
    if (createVariantDto.initialStock && createVariantDto.initialStock > 0) {
      await this.prisma.movement.create({
        data: {
          type: 'ENTRY',
          quantity: createVariantDto.initialStock,
          reason: 'STOCK_INICIAL',
          reference: 'INVENTARIO_INICIAL',
          previousStock: 0,
          newStock: createVariantDto.initialStock,
          variantId: variant.id,
          userId,
        },
      });
    }

    return variant;
  }

  async findAll() {
    return this.prisma.product.findMany({
      where: { isActive: true },
      include: {
        variants: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        variants: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async findBySku(sku: string) {
    return this.prisma.product.findUnique({
      where: { sku },
      include: {
        variants: true,
      },
    });
  }

  async findByVariantSku(variantSku: string) {
    return this.prisma.productVariant.findUnique({
      where: { variantSku },
      include: {
        product: true,
      },
    });
  }

  async update(userId: string, id: string, updateProductDto: UpdateProductDto) {
    const product = await this.findOne(id);

    const { variants, correlative, ...productData } = updateProductDto;

    // Actualizar datos del producto
    const updatedProduct = await this.prisma.product.update({
      where: { id },
      data: productData,
      include: {
        variants: true,
      },
    });

    // Si el producto tiene OP y se actualizaron los precios, actualizar el precio en todos los productos con la misma OP
    if (updatedProduct.op && (productData.purchasePrice !== undefined || productData.sellingPrice !== undefined || productData.realPrice !== undefined)) {
      const updatePricesData: any = {};
      if (productData.purchasePrice !== undefined) {
        updatePricesData.purchasePrice = productData.purchasePrice;
      }
      if (productData.sellingPrice !== undefined) {
        updatePricesData.sellingPrice = productData.sellingPrice;
      }
      if (productData.realPrice !== undefined) {
        updatePricesData.realPrice = productData.realPrice;
      }
      
      await this.prisma.product.updateMany({
        where: {
          op: updatedProduct.op,
          id: { not: id }, // Evitar re-actualizar el mismo
        },
        data: updatePricesData,
      });
    }

    const isAvioOrMerchan = updatedProduct.inventoryType === 'AVIOS' || updatedProduct.inventoryType === 'MERCHAN_DESIGN' || updatedProduct.inventoryType === 'MATERIALES';

    // Si NO se especificó arreglo de variantes en el DTO, sincronizar variantes existentes con cambios en SKU o campos base
    if (!variants || !Array.isArray(variants)) {
      if (productData.sku && productData.sku !== product.sku) {
        const isOnlyVariant = updatedProduct.variants.length === 1;
        for (const variant of updatedProduct.variants) {
          const variantSku = (isOnlyVariant || (isAvioOrMerchan && isOnlyVariant))
            ? productData.sku 
            : (isAvioOrMerchan
              ? generateAvioSKU({
                  name: updatedProduct.name,
                  category: updatedProduct.category,
                  size: variant.size,
                  color: variant.color,
                  location: variant.location || updatedProduct.location || 'A1',
                  correlative: correlative,
                  existingSku: productData.sku,
                })
              : generateVariantSKU(
                  productData.sku,
                  variant.size,
                  variant.color
                ));
          await this.prisma.productVariant.update({
            where: { id: variant.id },
            data: { 
              variantSku,
              location: variant.location || productData.location || undefined
            },
          });
        }
      } else if (isAvioOrMerchan && (productData.location !== undefined || productData.name !== undefined || productData.category !== undefined || correlative !== undefined)) {
        const newBaseSku = generateAvioSKU({
          name: updatedProduct.name,
          category: updatedProduct.category,
          size: updatedProduct.sizes?.[0] || 'ESTÁNDAR',
          color: updatedProduct.colors?.[0] || 'ÚNICO',
          location: updatedProduct.location || 'A1',
          correlative: correlative,
          existingSku: product.sku,
        });

        await this.prisma.product.update({
          where: { id },
          data: { sku: newBaseSku },
        });

        const isOnlyVar = updatedProduct.variants.length === 1;
        for (const variant of updatedProduct.variants) {
          const variantSku = isOnlyVar
            ? newBaseSku
            : generateAvioSKU({
                name: updatedProduct.name,
                category: updatedProduct.category,
                size: variant.size,
                color: variant.color,
                location: variant.location || updatedProduct.location || 'A1',
                correlative: correlative,
                existingSku: variant.variantSku || product.sku,
              });
          await this.prisma.productVariant.update({
            where: { id: variant.id },
            data: { 
              variantSku,
              location: variant.location || updatedProduct.location || undefined
            },
          });
        }
      }
    }

    // Manejar variantes si se proporcionan explícitamente
    if (variants && Array.isArray(variants)) {
      const isOnlyVariant = variants.length === 1;
      const variantIdsToKeep = variants.filter(v => v.id).map(v => v.id);

      // 1. ELIMINAR PRIMERO las variantes que no están en la nueva lista para liberar SKUs y restricciones
      const variantsToDelete = product.variants.filter(
        v => !variantIdsToKeep.includes(v.id)
      );

      for (const variant of variantsToDelete) {
        try {
          await this.prisma.purchaseItem.updateMany({
            where: { variantId: variant.id },
            data: { variantId: null },
          });
          await this.prisma.movement.deleteMany({
            where: { variantId: variant.id },
          });
          await this.prisma.productVariant.delete({
            where: { id: variant.id },
          });
        } catch (err) {
          console.error(`Error deleting variant ${variant.id}:`, err);
        }
      }

      // 2. ACTUALIZAR O CREAR las variantes proporcionadas
      for (const variant of variants) {
        const assignedVariantSku = (isAvioOrMerchan && isOnlyVariant)
          ? updatedProduct.sku
          : (variant.variantSku || undefined);

        if (variant.id) {
          // Actualizar variante existente
          const stockValue = variant.stock !== undefined ? variant.stock : variant.initialStock;
          await this.prisma.productVariant.update({
            where: { id: variant.id },
            data: {
              size: variant.size,
              color: variant.color,
              stock: stockValue !== undefined ? stockValue : undefined,
              variantSku: assignedVariantSku,
              location: variant.location || productData.location || undefined,
            },
          });
        } else {
          // Crear nueva variante
          const stockValue = variant.stock !== undefined ? variant.stock : variant.initialStock;
          await this.createVariant(userId, id, {
            size: variant.size,
            color: variant.color,
            variantSku: assignedVariantSku,
            initialStock: stockValue || 0,
          }, isOnlyVariant);
        }
      }
    }

    // Retornar producto actualizado con variantes
    return this.findOne(id);
  }

  async remove(id: string) {
    await this.findOne(id);

    // Soft delete
    return this.prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async searchProducts(query: string) {
    if (!query) return [];
    return this.prisma.product.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { sku: { contains: query, mode: 'insensitive' } },
        ],
        isActive: true,
      },
      include: {
        variants: true,
      },
      take: 10,
    });
  }

  async searchMaterials(query: string) {
    if (!query) return [];
    return this.prisma.product.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { sku: { contains: query, mode: 'insensitive' } },
        ],
        isActive: true,
        NOT: {
          inventoryType: {
            in: ['TERMINADOS', 'PROCESO', 'SEGUNDA', 'ESPECIALES']
          }
        }
      },
      include: {
        variants: true,
      },
      take: 10,
    });
  }

  async getFinishedMasterProducts(query?: string) {
    const where: any = {
      isActive: true,
      inventoryType: {
        in: ['TERMINADOS', 'TALLAS ESPECIALES', 'ESPECIALES'],
      },
    };

    if (query && query.trim()) {
      where.OR = [
        { name: { contains: query.trim(), mode: 'insensitive' } },
        { sku: { contains: query.trim(), mode: 'insensitive' } },
        { category: { contains: query.trim(), mode: 'insensitive' } },
      ];
    }

    const products = await this.prisma.product.findMany({
      where,
      include: {
        variants: true,
      },
      orderBy: { name: 'asc' },
    });

    const masterMap = new Map<string, any>();

    for (const prod of products) {
      const key = `${prod.name.trim().toUpperCase()}__${prod.inventoryType || 'TERMINADOS'}`;
      if (!masterMap.has(key)) {
        masterMap.set(key, {
          id: prod.id,
          name: prod.name.trim(),
          category: prod.category,
          inventoryType: prod.inventoryType,
          sku: prod.sku,
          description: prod.description,
          imageUrl: prod.imageUrl,
          entalle: prod.entalle,
          sizes: Array.from(new Set(prod.sizes || [])),
          colors: Array.from(new Set(prod.colors || [])),
          skus: [prod.sku].filter(Boolean),
          ops: [prod.op].filter(Boolean),
          totalStock: prod.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0,
          purchasePrice: prod.purchasePrice || 0,
          sellingPrice: prod.sellingPrice || 0,
        });
      } else {
        const existing = masterMap.get(key);
        if (prod.sku && !existing.skus.includes(prod.sku)) existing.skus.push(prod.sku);
        if (prod.op && !existing.ops.includes(prod.op)) existing.ops.push(prod.op);
        if (!existing.imageUrl && prod.imageUrl) existing.imageUrl = prod.imageUrl;
        if (!existing.entalle && prod.entalle) existing.entalle = prod.entalle;
        if (prod.sizes) {
          existing.sizes = Array.from(new Set([...existing.sizes, ...prod.sizes]));
        }
        if (prod.colors) {
          existing.colors = Array.from(new Set([...existing.colors, ...prod.colors]));
        }
        existing.totalStock += prod.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0;
      }
    }

    return Array.from(masterMap.values());
  }

  async getPreviousMaterials(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { variants: true },
    });

    if (!product) return [];

    // 1. Buscar en muestras por nombre similar, por OP o por código
    const sample = await this.prisma.productSample.findFirst({
      where: {
        OR: [
          { name: { equals: product.name, mode: 'insensitive' } },
          ...(product.op ? [{ op: product.op }] : []),
          { code: product.sku },
        ],
        materials: { some: {} },
      },
      include: {
        materials: {
          include: {
            product: {
              include: { variants: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (sample && sample.materials && sample.materials.length > 0) {
      return sample.materials.map(sm => ({
        productId: sm.productId,
        variantId: null,
        name: sm.product?.name || sm.customMaterial || 'Material',
        imageUrl: sm.product?.imageUrl || null,
        sku: sm.product?.sku || '',
        quantity: sm.quantity || 1,
        unitPriceAtTime: sm.unitPriceAtTime || sm.product?.purchasePrice || 0,
        customMaterial: sm.customMaterial || null,
      }));
    }

    // 2. Si hay compras asociadas a la OP de este producto o de productos con el mismo nombre
    const allOps = await this.prisma.product.findMany({
      where: {
        name: { equals: product.name, mode: 'insensitive' },
        op: { not: null },
      },
      select: { op: true },
    });

    const opList = Array.from(new Set([product.op, ...allOps.map(p => p.op)].filter(Boolean))) as string[];

    if (opList.length > 0) {
      const purchases = await this.prisma.purchase.findMany({
        where: {
          op: { in: opList },
          type: { not: 'SERVICE' },
        },
        include: {
          items: {
            include: { product: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const materialsFound: any[] = [];
      const seenKeys = new Set<string>();

      for (const pur of purchases) {
        for (const item of pur.items) {
          const key = item.productId || item.name;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            materialsFound.push({
              productId: item.productId || null,
              variantId: item.variantId || null,
              name: item.name || item.product?.name || 'Insumo',
              imageUrl: item.product?.imageUrl || null,
              sku: item.product?.sku || '',
              quantity: item.quantity || 1,
              unitPriceAtTime: item.price || item.product?.purchasePrice || 0,
              customMaterial: item.productId ? null : item.name,
            });
          }
        }
      }

      if (materialsFound.length > 0) {
        return materialsFound;
      }
    }

    return [];
  }

  async getLowStockProducts() {
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      include: {
        variants: true,
      },
    });

    return products.filter(product =>
      product.variants.some(variant => variant.stock <= product.minStock)
    );
  }

  async getCostBreakdown(sku: string) {
    // 1. Encontrar el producto o variante
    let product = await this.prisma.product.findUnique({
      where: { sku },
      include: { variants: true }
    });

    if (!product) {
      const variant = await this.prisma.productVariant.findUnique({
        where: { variantSku: sku },
        include: { product: { include: { variants: true } } }
      });
      if (variant) {
        product = variant.product;
      }
    }

    // 1.2. Fallback: Buscar por OP en productos
    if (!product) {
      product = await this.prisma.product.findFirst({
        where: { op: sku },
        include: { variants: true }
      });
    }

    // 1.3. Fallback: Buscar por Barcode en Muestras (si el producto aún no existe)
    if (!product) {
      const sample = await this.prisma.productSample.findFirst({
        where: { 
          OR: [
            { barcode: sku },
            { op: sku }
          ]
        }
      });

      if (sample) {
        // Simular un objeto "product" desde la muestra para mostrar costos acumulados
        product = {
          id: 'sample-' + sample.id,
          name: sample.name,
          sku: (sample.barcode || sample.op) as string,
          op: sample.op,
          category: 'Muestra / Lote',
          sellingPrice: 0,
          purchasePrice: 0,
          variants: []
        } as any;
      }
    }

    if (!product) {
      throw new NotFoundException('Producto o variante no encontrado');
    }

    // 2. Si el producto no tiene OP, no podemos jalar costos de producción vinculados
    if (!product.op) {
      return {
        product,
        materials: [],
        services: [],
        totalMaterialCost: 0,
        totalServiceCost: 0,
        totalCost: product.purchasePrice || 0,
        message: 'Este producto no tiene una Orden de Producción (OP) vinculada para desglosar costos.'
      };
    }

    // 3. Buscar todas las compras y servicios vinculados a esta OP
    const relatedPurchases = await this.prisma.purchase.findMany({
      where: { op: product.op },
      include: {
        items: true,
        supplier: true
      }
    });

    const materials: any[] = [];
    const services: any[] = [];
    let totalMaterialCost = 0;
    let totalServiceCost = 0;

    relatedPurchases.forEach(purchase => {
      purchase.items.forEach(item => {
        const costItem = {
          id: item.id,
          name: item.name,
          category: item.category,
          quantity: item.quantity,
          price: item.price,
          total: item.quantity * item.price,
          supplier: purchase.supplier?.name || 'N/A',
          date: purchase.createdAt
        };

        if (purchase.type === 'SERVICE') {
          services.push(costItem);
          totalServiceCost += costItem.total;
        } else {
          materials.push(costItem);
          totalMaterialCost += costItem.total;
        }
      });
    });

    // 4. Intentar jalar también de SampleMaterials si existe relación
    const sampleMaterials = await this.prisma.sampleMaterial.findMany({
      where: {
        sample: { op: product.op }
      },
      include: {
        product: true
      }
    });

    sampleMaterials.forEach(sm => {
      const costItem = {
        id: sm.id,
        name: sm.product?.name || sm.customMaterial || 'Material de Muestra',
        category: 'Insumo',
        quantity: sm.quantity,
        price: sm.unitPriceAtTime,
        total: sm.quantity * sm.unitPriceAtTime,
        supplier: 'Inventario Interno',
        date: sm.createdAt
      };
      materials.push(costItem);
      totalMaterialCost += costItem.total;
    });
    
    // 5. Jalar costos de Auditoría de Procesos (NUEVO)
    const processAudits = await (this.prisma as any).processAudit.findMany({
      where: { op: product.op },
    });

    processAudits.forEach((pa: any) => {
      const history = Array.isArray(pa.processHistory) ? pa.processHistory : [];
      
      history.forEach((step: any, idx: number) => {
        if (step.servicePrice > 0) {
          const costItem = {
            id: `${pa.id}-${idx}`,
            name: step.process || pa.process,
            category: 'Servicio Producción',
            quantity: pa.totalQuantity || 1,
            price: step.servicePrice,
            total: (pa.totalQuantity || 1) * step.servicePrice,
            supplier: step.externalCompany || pa.externalCompany || 'Taller Interno',
            date: step.date || pa.auditDate
          };
          services.push(costItem);
          totalServiceCost += costItem.total;
        }
      });

      // Fallback: Si no hay historial pero hay precio en el registro principal
      if (history.length === 0 && pa.servicePrice > 0) {
        const costItem = {
          id: pa.id,
          name: pa.process,
          category: 'Servicio Producción',
          quantity: pa.totalQuantity || 1,
          price: pa.servicePrice,
          total: (pa.totalQuantity || 1) * pa.servicePrice,
          supplier: pa.externalCompany || 'Taller Interno',
          date: pa.auditDate
        };
        services.push(costItem);
        totalServiceCost += costItem.total;
      }
    });

    return {
      product,
      op: product.op,
      materials,
      services,
      totalMaterialCost,
      totalServiceCost,
      totalCost: totalMaterialCost + totalServiceCost
    };
  }

  async getFirstQualityOps() {
    const productsWithOp = await this.prisma.product.findMany({
      where: {
        isActive: true,
        op: { not: null },
      },
      include: {
        variants: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    const opMap = new Map<string, any>();

    for (const p of productsWithOp) {
      if (!p.op) continue;
      const opKey = p.op.trim();
      if (!opMap.has(opKey)) {
        const totalStock = p.variants.reduce((acc, v) => acc + (v.stock || 0), 0);
        opMap.set(opKey, {
          op: opKey,
          productId: p.id,
          productName: p.name,
          category: p.category,
          inventoryType: p.inventoryType,
          purchasePrice: p.purchasePrice,
          sellingPrice: p.sellingPrice,
          realPrice: p.realPrice,
          totalStock,
          variantsCount: p.variants.length,
          imageUrl: p.imageUrl,
          createdAt: p.createdAt,
        });
      }
    }

    return Array.from(opMap.values());
  }

  async linkOpToProduct(id: string, op: string, syncPrices: boolean = true) {
    const product = await this.findOne(id);
    const cleanOp = op.trim();

    // Buscar si existe un producto de referencia con esta OP
    const refProduct = await this.prisma.product.findFirst({
      where: {
        op: cleanOp,
        isActive: true,
      },
      include: { variants: true },
    });

    // Determinar tallas y colores a usar
    const sizesToUse = (product.sizes && product.sizes.length > 0)
      ? product.sizes
      : (refProduct?.sizes || []);

    const colorsToUse = (product.colors && product.colors.length > 0)
      ? product.colors
      : (refProduct?.colors || []);

    const updateData: any = {
      op: cleanOp,
      sizes: sizesToUse,
      colors: colorsToUse,
    };

    if (refProduct) {
      if (syncPrices) {
        updateData.purchasePrice = refProduct.purchasePrice;
        if (refProduct.realPrice !== undefined && refProduct.realPrice !== null) {
          updateData.realPrice = refProduct.realPrice;
        }
      }
      if (!product.entalle && refProduct.entalle) {
        updateData.entalle = refProduct.entalle;
      }
      if (!product.imageUrl && refProduct.imageUrl) {
        updateData.imageUrl = refProduct.imageUrl;
      }
    }

    // Actualizar producto
    await this.prisma.product.update({
      where: { id },
      data: updateData,
    });

    // Armar la lista consolidada de variantes que debe tener el producto
    const desiredVariantsMap = new Map<string, { size: string; color: string }>();

    // 1. Tomar variantes existentes en refProduct si las hay
    if (refProduct?.variants && refProduct.variants.length > 0) {
      for (const v of refProduct.variants) {
        const s = (v.size || 'Única').trim();
        const c = (v.color || 'Sin Color').trim();
        const key = `${s.toUpperCase()}_${c.toUpperCase()}`;
        desiredVariantsMap.set(key, { size: s, color: c });
      }
    }

    // 2. Tomar combinaciones de sizesToUse x colorsToUse
    if (sizesToUse.length > 0 && colorsToUse.length > 0) {
      for (const s of sizesToUse) {
        for (const c of colorsToUse) {
          const sClean = s.trim();
          const cClean = c.trim();
          const key = `${sClean.toUpperCase()}_${cClean.toUpperCase()}`;
          if (!desiredVariantsMap.has(key)) {
            desiredVariantsMap.set(key, { size: sClean, color: cClean });
          }
        }
      }
    } else if (sizesToUse.length > 0) {
      for (const s of sizesToUse) {
        const sClean = s.trim();
        const cClean = 'Sin Color';
        const key = `${sClean.toUpperCase()}_${cClean.toUpperCase()}`;
        if (!desiredVariantsMap.has(key)) {
          desiredVariantsMap.set(key, { size: sClean, color: cClean });
        }
      }
    } else if (colorsToUse.length > 0) {
      for (const c of colorsToUse) {
        const sClean = 'Única';
        const cClean = c.trim();
        const key = `${sClean.toUpperCase()}_${cClean.toUpperCase()}`;
        if (!desiredVariantsMap.has(key)) {
          desiredVariantsMap.set(key, { size: sClean, color: cClean });
        }
      }
    }

    // Variantes actuales del producto
    const existingVariants = await this.prisma.productVariant.findMany({
      where: { productId: id },
    });

    const existingKeys = new Set<string>();

    for (const v of existingVariants) {
      const key = `${(v.size || '').trim().toUpperCase()}_${(v.color || '').trim().toUpperCase()}`;
      existingKeys.add(key);

      // Actualizar variantSku para que corresponda a la OP
      const newVariantSku = await this.generateUniqueSkuForOp(cleanOp);
      await this.prisma.productVariant.update({
        where: { id: v.id },
        data: { variantSku: newVariantSku },
      });
    }

    // Crear las variantes faltantes
    for (const [key, item] of desiredVariantsMap.entries()) {
      if (!existingKeys.has(key)) {
        const newVariantSku = await this.generateUniqueSkuForOp(cleanOp);
        await this.prisma.productVariant.create({
          data: {
            productId: id,
            size: item.size,
            color: item.color,
            stock: 0,
            variantSku: newVariantSku,
          },
        });
        existingKeys.add(key);
      }
    }

    // Si aún así no hay variantes registradas, crear al menos una variante básica
    const countAfter = await this.prisma.productVariant.count({ where: { productId: id } });
    if (countAfter === 0) {
      const defaultVariantSku = await this.generateUniqueSkuForOp(cleanOp);
      await this.prisma.productVariant.create({
        data: {
          productId: id,
          size: 'Única',
          color: 'Sin Color',
          stock: 0,
          variantSku: defaultVariantSku,
        },
      });
    }

    return this.findOne(id);
  }

  private async generateUniqueSkuForOp(opNumber: string): Promise<string> {
    const cleanOp = opNumber.replace(/\D/g, ''); // Solo dígitos
    const opLen = cleanOp.length;

    let attempts = 0;
    while (attempts < 100) {
      const neededRandom = Math.max(0, 12 - opLen);
      let randomPart = '';
      for (let i = 0; i < neededRandom; i++) {
        randomPart += Math.floor(Math.random() * 10).toString();
      }
      const candidateSku = (randomPart + cleanOp).slice(-12);

      // Verificar que no exista en ProductVariant ni en Product
      const existsVar = await this.prisma.productVariant.findUnique({
        where: { variantSku: candidateSku },
      });
      const existsProd = await this.prisma.product.findUnique({
        where: { sku: candidateSku },
      });

      if (!existsVar && !existsProd) {
        return candidateSku;
      }
      attempts++;
    }

    throw new BadRequestException('No se pudo generar un SKU único para la variante después de 100 intentos.');
  }
}