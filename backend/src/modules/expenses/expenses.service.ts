import { Injectable, OnModuleInit, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ExpensesService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "expense_categories" (
          "id" TEXT PRIMARY KEY,
          "name" TEXT NOT NULL UNIQUE,
          "description" TEXT,
          "color" TEXT DEFAULT '#3B82F6',
          "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
          "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS "expenses" (
          "id" TEXT PRIMARY KEY,
          "code" TEXT NOT NULL UNIQUE,
          "category_id" TEXT NOT NULL,
          "amount" DOUBLE PRECISION NOT NULL,
          "expense_date" TIMESTAMP(3) NOT NULL,
          "description" TEXT NOT NULL,
          "beneficiary" TEXT,
          "payment_method" TEXT NOT NULL DEFAULT 'EFECTIVO',
          "reference" TEXT,
          "voucher_url" TEXT,
          "status" TEXT NOT NULL DEFAULT 'PAGADO',
          "notes" TEXT,
          "created_by_id" TEXT,
          "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS "idx_expenses_category_id" ON "expenses"("category_id");
        CREATE INDEX IF NOT EXISTS "idx_expenses_date" ON "expenses"("expense_date");
      `);

      // Seed default categories if none exist
      const count = await this.prisma.expenseCategory.count();
      if (count === 0) {
        const defaultCategories = [
          { name: 'Servicios Básicos (Luz, Agua, Internet)', color: '#3B82F6', description: 'Servicios de luz, agua, telefonía, internet' },
          { name: 'Alquiler de Local y Almacén', color: '#8B5CF6', description: 'Pagos mensuales de arrendamiento de locales o talleres' },
          { name: 'Planilla y Personal Operativo', color: '#EC4899', description: 'Sueldos, jornales, adelantos a operarios y ayudantes' },
          { name: 'Mantenimiento de Maquinaria', color: '#F59E0B', description: 'Reparaciones, repuestos y aceites de máquinas de coser y corte' },
          { name: 'Transporte, Envíos y Fletes', color: '#10B981', description: 'Movilidad, flete de rollos, envíos a agencias y entregas' },
          { name: 'Alimentación y Refrigerios', color: '#F97316', description: 'Refrigerios, almuerzos del personal o horas extra' },
          { name: 'Útiles de Oficina y Limpieza', color: '#06B6D4', description: 'Insumos de oficina, papelería y productos de limpieza' },
          { name: 'Impuestos y Tributos SUNAT', color: '#EF4444', description: 'Declaraciones, detracciones y pagos tributarios' },
          { name: 'Marketing y Publicidad', color: '#6366F1', description: 'Pautas digitales, volantes, diseño y publicidad' },
          { name: 'Gastos Varios / Operativos', color: '#64748B', description: 'Gastos menores de caja chica e imprevistos' },
        ];

        for (const cat of defaultCategories) {
          await this.prisma.expenseCategory.upsert({
            where: { name: cat.name },
            update: {},
            create: cat,
          });
        }
      }

      console.log('✅ Expense tables & default categories initialized');
    } catch (err: any) {
      console.warn('⚠️ Note on Expenses table init:', err.message);
    }
  }

  // --- CATEGORIES ---

  async getCategories() {
    const categories = await this.prisma.expenseCategory.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { expenses: true },
        },
        expenses: {
          select: { amount: true },
        },
      },
    });

    return categories.map((cat) => {
      const totalAmount = cat.expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
      return {
        id: cat.id,
        name: cat.name,
        description: cat.description,
        color: cat.color,
        isActive: cat.isActive,
        createdAt: cat.createdAt,
        totalExpensesCount: cat._count.expenses,
        totalAmount: Math.round(totalAmount * 100) / 100,
      };
    });
  }

  async createCategory(data: { name: string; description?: string; color?: string }) {
    if (!data.name || !data.name.trim()) {
      throw new BadRequestException('El nombre de la categoría es requerido');
    }

    const trimmed = data.name.trim();
    const existing = await this.prisma.expenseCategory.findFirst({
      where: { name: { equals: trimmed, mode: 'insensitive' } },
    });

    if (existing) {
      if (!existing.isActive) {
        // Re-activate
        return this.prisma.expenseCategory.update({
          where: { id: existing.id },
          data: {
            isActive: true,
            description: data.description || existing.description,
            color: data.color || existing.color,
          },
        });
      }
      throw new BadRequestException('Ya existe una categoría con ese nombre');
    }

    return this.prisma.expenseCategory.create({
      data: {
        name: trimmed,
        description: data.description?.trim() || null,
        color: data.color || '#3B82F6',
      },
    });
  }

  async updateCategory(id: string, data: { name?: string; description?: string; color?: string; isActive?: boolean }) {
    const cat = await this.prisma.expenseCategory.findUnique({ where: { id } });
    if (!cat) throw new NotFoundException('Categoría no encontrada');

    if (data.name && data.name.trim() !== cat.name) {
      const existing = await this.prisma.expenseCategory.findFirst({
        where: { name: { equals: data.name.trim(), mode: 'insensitive' } },
      });
      if (existing && existing.id !== id) {
        throw new BadRequestException('Ya existe otra categoría con ese nombre');
      }
    }

    return this.prisma.expenseCategory.update({
      where: { id },
      data: {
        name: data.name ? data.name.trim() : undefined,
        description: data.description !== undefined ? data.description.trim() || null : undefined,
        color: data.color || undefined,
        isActive: data.isActive !== undefined ? data.isActive : undefined,
      },
    });
  }

  async deleteCategory(id: string) {
    const cat = await this.prisma.expenseCategory.findUnique({
      where: { id },
      include: { _count: { select: { expenses: true } } },
    });
    if (!cat) throw new NotFoundException('Categoría no encontrada');

    if (cat._count.expenses > 0) {
      // Soft delete if it has expenses
      return this.prisma.expenseCategory.update({
        where: { id },
        data: { isActive: false },
      });
    }

    return this.prisma.expenseCategory.delete({ where: { id } });
  }

  // --- EXPENSES ---

  async findAll(query: any = {}) {
    const { search, categoryId, paymentMethod, status, startDate, endDate, month, year } = query;

    const where: any = {};

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (paymentMethod) {
      where.paymentMethod = paymentMethod;
    }

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.expenseDate = {};
      if (startDate) {
        where.expenseDate.gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.expenseDate.lte = end;
      }
    } else if (month && year) {
      const m = parseInt(month, 10);
      const y = parseInt(year, 10);
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m, 0, 23, 59, 59, 999);
      where.expenseDate = { gte: start, lte: end };
    } else if (year && !month) {
      const y = parseInt(year, 10);
      const start = new Date(y, 0, 1);
      const end = new Date(y, 11, 31, 23, 59, 59, 999);
      where.expenseDate = { gte: start, lte: end };
    }

    if (search) {
      const term = search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { beneficiary: { contains: term, mode: 'insensitive' } },
        { reference: { contains: term, mode: 'insensitive' } },
        { notes: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [expenses, totalAgg] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        orderBy: { expenseDate: 'desc' },
        include: {
          category: true,
          createdBy: {
            select: { id: true, name: true, email: true },
          },
        },
      }),
      this.prisma.expense.aggregate({
        where,
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    const totalAmount = Math.round((totalAgg._sum.amount || 0) * 100) / 100;
    const totalCount = totalAgg._count.id || 0;

    return {
      expenses,
      totalAmount,
      totalCount,
    };
  }

  async getStats() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const startOfMonth = new Date(currentYear, currentMonth, 1);
    const endOfMonth = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);

    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const [totalAgg, monthAgg, todayAgg, expensesByCategory] = await Promise.all([
      this.prisma.expense.aggregate({
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.expense.aggregate({
        where: { expenseDate: { gte: startOfMonth, lte: endOfMonth } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.expense.aggregate({
        where: { expenseDate: { gte: startOfToday, lte: endOfToday } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.expense.groupBy({
        by: ['categoryId'],
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    // Categories details
    const categories = await this.prisma.expenseCategory.findMany();
    const categoryMap = new Map(categories.map((c) => [c.id, c]));

    const byCategory = expensesByCategory
      .map((item) => {
        const cat = categoryMap.get(item.categoryId);
        return {
          categoryId: item.categoryId,
          categoryName: cat?.name || 'Sin Categoría',
          color: cat?.color || '#3B82F6',
          total: Math.round((item._sum.amount || 0) * 100) / 100,
          count: item._count.id,
        };
      })
      .sort((a, b) => b.total - a.total);

    const topCategory = byCategory[0] || null;

    return {
      totalAccumulated: Math.round((totalAgg._sum.amount || 0) * 100) / 100,
      totalCount: totalAgg._count.id || 0,
      currentMonthTotal: Math.round((monthAgg._sum.amount || 0) * 100) / 100,
      currentMonthCount: monthAgg._count.id || 0,
      todayTotal: Math.round((todayAgg._sum.amount || 0) * 100) / 100,
      todayCount: todayAgg._count.id || 0,
      topCategory,
      byCategory,
    };
  }

  async findOne(id: string) {
    const expense = await this.prisma.expense.findUnique({
      where: { id },
      include: {
        category: true,
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!expense) throw new NotFoundException('Gasto no encontrado');
    return expense;
  }

  async create(userId: string, data: any) {
    const {
      categoryId,
      amount,
      expenseDate,
      description,
      beneficiary,
      paymentMethod = 'EFECTIVO',
      reference,
      voucherUrl,
      notes,
      status = 'PAGADO',
    } = data;

    if (!categoryId) {
      throw new BadRequestException('Debes seleccionar una categoría para el gasto');
    }

    if (!amount || Number(amount) <= 0) {
      throw new BadRequestException('El monto debe ser mayor a 0');
    }

    if (!description || !description.trim()) {
      throw new BadRequestException('Debes ingresar el motivo o comentario del gasto');
    }

    // Verify category exists
    const category = await this.prisma.expenseCategory.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      throw new BadRequestException('La categoría seleccionada no existe');
    }

    // Generate consecutive code GST-00001
    const count = await this.prisma.expense.count();
    const code = `GST-${String(count + 1).padStart(5, '0')}`;

    const date = expenseDate ? new Date(expenseDate) : new Date();

    return this.prisma.expense.create({
      data: {
        code,
        categoryId,
        amount: Math.round(Number(amount) * 100) / 100,
        expenseDate: date,
        description: description.trim(),
        beneficiary: beneficiary?.trim() || null,
        paymentMethod: paymentMethod || 'EFECTIVO',
        reference: reference?.trim() || null,
        voucherUrl: voucherUrl || null,
        notes: notes?.trim() || null,
        status: status || 'PAGADO',
        createdById: userId || null,
      },
      include: {
        category: true,
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  async update(id: string, data: any) {
    const expense = await this.prisma.expense.findUnique({ where: { id } });
    if (!expense) throw new NotFoundException('Gasto no encontrado');

    const updateData: any = {};

    if (data.categoryId) {
      const cat = await this.prisma.expenseCategory.findUnique({ where: { id: data.categoryId } });
      if (!cat) throw new BadRequestException('Categoría no existe');
      updateData.categoryId = data.categoryId;
    }

    if (data.amount !== undefined) {
      if (Number(data.amount) <= 0) throw new BadRequestException('El monto debe ser mayor a 0');
      updateData.amount = Math.round(Number(data.amount) * 100) / 100;
    }

    if (data.description !== undefined) {
      if (!data.description.trim()) throw new BadRequestException('El comentario o motivo no puede estar vacío');
      updateData.description = data.description.trim();
    }

    if (data.expenseDate) {
      updateData.expenseDate = new Date(data.expenseDate);
    }

    if (data.beneficiary !== undefined) updateData.beneficiary = data.beneficiary?.trim() || null;
    if (data.paymentMethod !== undefined) updateData.paymentMethod = data.paymentMethod;
    if (data.reference !== undefined) updateData.reference = data.reference?.trim() || null;
    if (data.voucherUrl !== undefined) updateData.voucherUrl = data.voucherUrl || null;
    if (data.notes !== undefined) updateData.notes = data.notes?.trim() || null;
    if (data.status !== undefined) updateData.status = data.status;

    return this.prisma.expense.update({
      where: { id },
      data: updateData,
      include: {
        category: true,
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  async delete(id: string) {
    const expense = await this.prisma.expense.findUnique({ where: { id } });
    if (!expense) throw new NotFoundException('Gasto no encontrado');

    return this.prisma.expense.delete({ where: { id } });
  }
}
