import { Injectable, OnModuleInit, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class LoansService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "company_loans" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "code" TEXT NOT NULL UNIQUE,
          "entity_name" TEXT NOT NULL,
          "total_amount" DOUBLE PRECISION NOT NULL,
          "interest_rate" DOUBLE PRECISION DEFAULT 0,
          "total_to_pay" DOUBLE PRECISION NOT NULL,
          "paid_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
          "remaining_amount" DOUBLE PRECISION NOT NULL,
          "installments_count" INTEGER NOT NULL DEFAULT 1,
          "disbursement_date" TIMESTAMP(3) NOT NULL,
          "first_due_date" TIMESTAMP(3),
          "status" TEXT NOT NULL DEFAULT 'ACTIVO',
          "destination" TEXT,
          "document_url" TEXT,
          "notes" TEXT,
          "created_by_id" TEXT,
          "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS "company_loan_installments" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "loan_id" TEXT NOT NULL,
          "installment_number" INTEGER NOT NULL,
          "amount" DOUBLE PRECISION NOT NULL,
          "due_date" TIMESTAMP(3) NOT NULL,
          "status" TEXT NOT NULL DEFAULT 'PENDIENTE',
          "payment_date" TIMESTAMP(3),
          "payment_method" TEXT,
          "operation_number" TEXT,
          "voucher_url" TEXT,
          "notes" TEXT,
          "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS "company_loan_investments" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "loan_id" TEXT NOT NULL,
          "title" TEXT NOT NULL,
          "category" TEXT NOT NULL DEFAULT 'MATERIA_PRIMA',
          "invested_amount" DOUBLE PRECISION NOT NULL,
          "expected_return" DOUBLE PRECISION DEFAULT 0,
          "actual_return" DOUBLE PRECISION DEFAULT 0,
          "investment_date" TIMESTAMP(3) NOT NULL,
          "status" TEXT NOT NULL DEFAULT 'EN_CURSO',
          "notes" TEXT,
          "evidence_url" TEXT,
          "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
      console.log('✅ Company Loans tables verified/initialized in Database');
    } catch (err) {
      console.warn('⚠️ Note on Company Loans table init (ignorable if tables exist):', err.message);
    }
  }

  async create(userId: string, data: any) {
    const {
      entityName,
      totalAmount,
      interestRate = 0,
      totalToPay,
      installmentsCount = 1,
      disbursementDate,
      firstDueDate,
      destination,
      documentUrl,
      notes,
      installments = [],
    } = data;

    if (!entityName || !totalAmount) {
      throw new BadRequestException('La entidad y el monto del préstamo son obligatorios');
    }

    const netAmount = Number(totalAmount);
    const payableAmount = totalToPay ? Number(totalToPay) : netAmount;
    const numInstallments = Math.max(1, Number(installmentsCount) || 1);

    // Generar correlativo automático PREST-0001
    const count = await this.prisma.companyLoan.count();
    const code = `PREST-${String(count + 1).padStart(4, '0')}`;

    // Desembolso date
    const dDate = disbursementDate ? new Date(disbursementDate) : new Date();

    // Crear el préstamo
    const loan = await this.prisma.companyLoan.create({
      data: {
        code,
        entityName: entityName.trim(),
        totalAmount: netAmount,
        interestRate: Number(interestRate) || 0,
        totalToPay: payableAmount,
        paidAmount: 0,
        remainingAmount: payableAmount,
        installmentsCount: numInstallments,
        disbursementDate: dDate,
        firstDueDate: firstDueDate ? new Date(firstDueDate) : null,
        status: 'ACTIVO',
        destination: destination ? destination.trim() : null,
        documentUrl: documentUrl || null,
        notes: notes ? notes.trim() : null,
        createdById: userId,
      },
    });

    // Generar cuotas/letras
    if (installments && Array.isArray(installments) && installments.length > 0) {
      for (const inst of installments) {
        await this.prisma.companyLoanInstallment.create({
          data: {
            loanId: loan.id,
            installmentNumber: inst.installmentNumber,
            amount: Number(inst.amount),
            dueDate: new Date(inst.dueDate),
            status: 'PENDIENTE',
            notes: inst.notes || null,
          },
        });
      }
    } else {
      // Autogenerar cuotas iguales mensuales
      const installmentAmount = Math.round((payableAmount / numInstallments) * 100) / 100;
      const baseDueDate = firstDueDate ? new Date(firstDueDate) : new Date(dDate.getTime() + 30 * 24 * 60 * 60 * 1000);

      let accumulated = 0;
      for (let i = 1; i <= numInstallments; i++) {
        // En la última cuota ajustar centavos
        const currentAmount = i === numInstallments ? Math.round((payableAmount - accumulated) * 100) / 100 : installmentAmount;
        accumulated += currentAmount;

        const dueDate = new Date(baseDueDate);
        dueDate.setMonth(dueDate.getMonth() + (i - 1));

        await this.prisma.companyLoanInstallment.create({
          data: {
            loanId: loan.id,
            installmentNumber: i,
            amount: currentAmount,
            dueDate,
            status: 'PENDIENTE',
          },
        });
      }
    }

    return this.findOne(loan.id);
  }

  async findAll(query?: any) {
    const where: any = {};
    if (query?.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query?.searchTerm) {
      const term = query.searchTerm.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { entityName: { contains: term, mode: 'insensitive' } },
        { destination: { contains: term, mode: 'insensitive' } },
      ];
    }

    return this.prisma.companyLoan.findMany({
      where,
      include: {
        installments: {
          orderBy: { installmentNumber: 'asc' },
        },
        investments: {
          orderBy: { investmentDate: 'desc' },
        },
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { disbursementDate: 'desc' },
    });
  }

  async getStats() {
    const loans = await this.prisma.companyLoan.findMany({
      include: {
        installments: true,
        investments: true,
      },
    });

    let totalPrestado = 0;
    let totalADevolver = 0;
    let totalPagado = 0;
    let totalPendiente = 0;
    let totalInvertido = 0;
    let totalRetornoEsperado = 0;
    let totalRetornoReal = 0;
    let cuotasPendientesCount = 0;
    let cuotasPagadasCount = 0;
    let prestamosActivosCount = 0;
    let prestamosCanceladosCount = 0;

    loans.forEach(loan => {
      totalPrestado += Number(loan.totalAmount) || 0;
      totalADevolver += Number(loan.totalToPay) || 0;
      totalPagado += Number(loan.paidAmount) || 0;
      totalPendiente += Number(loan.remainingAmount) || 0;

      if (loan.status === 'ACTIVO') {
        prestamosActivosCount++;
      } else {
        prestamosCanceladosCount++;
      }

      loan.installments.forEach(inst => {
        if (inst.status === 'PAGADO') {
          cuotasPagadasCount++;
        } else {
          cuotasPendientesCount++;
        }
      });

      loan.investments.forEach(inv => {
        totalInvertido += Number(inv.investedAmount) || 0;
        totalRetornoEsperado += Number(inv.expectedReturn) || 0;
        totalRetornoReal += Number(inv.actualReturn) || 0;
      });
    });

    const gananciaNetaInversiones = Math.round((totalRetornoReal - totalInvertido) * 100) / 100;

    return {
      totalPrestado: Math.round(totalPrestado * 100) / 100,
      totalADevolver: Math.round(totalADevolver * 100) / 100,
      totalPagado: Math.round(totalPagado * 100) / 100,
      totalPendiente: Math.round(totalPendiente * 100) / 100,
      totalInvertido: Math.round(totalInvertido * 100) / 100,
      totalRetornoEsperado: Math.round(totalRetornoEsperado * 100) / 100,
      totalRetornoReal: Math.round(totalRetornoReal * 100) / 100,
      gananciaNetaInversiones,
      cuotasPendientesCount,
      cuotasPagadasCount,
      prestamosActivosCount,
      prestamosCanceladosCount,
      totalPrestamos: loans.length,
    };
  }

  async findOne(id: string) {
    const loan = await this.prisma.companyLoan.findUnique({
      where: { id },
      include: {
        installments: {
          orderBy: { installmentNumber: 'asc' },
        },
        investments: {
          orderBy: { investmentDate: 'desc' },
        },
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!loan) {
      throw new NotFoundException(`Préstamo con ID ${id} no encontrado`);
    }

    return loan;
  }

  async payInstallment(loanId: string, installmentId: string, data: any) {
    const loan = await this.findOne(loanId);
    const installment = loan.installments.find(i => i.id === installmentId);

    if (!installment) {
      throw new NotFoundException(`Cuota ${installmentId} no encontrada`);
    }

    const paymentDate = data.paymentDate ? new Date(data.paymentDate) : new Date();
    const paidAmount = data.amount ? Number(data.amount) : installment.amount;

    // Actualizar la cuota
    await this.prisma.companyLoanInstallment.update({
      where: { id: installmentId },
      data: {
        status: 'PAGADO',
        amount: paidAmount,
        paymentDate,
        paymentMethod: data.paymentMethod || 'TRANSFERENCIA',
        operationNumber: data.operationNumber ? data.operationNumber.trim() : null,
        voucherUrl: data.voucherUrl || null,
        notes: data.notes ? data.notes.trim() : installment.notes,
      },
    });

    // Recalcular saldo total del préstamo
    const allInstallments = await this.prisma.companyLoanInstallment.findMany({
      where: { loanId },
    });

    const totalPaid = allInstallments
      .filter(i => i.status === 'PAGADO')
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    const remaining = Math.max(0, Math.round((loan.totalToPay - totalPaid) * 100) / 100);
    const isFinished = remaining <= 0.05 || allInstallments.every(i => i.status === 'PAGADO');

    await this.prisma.companyLoan.update({
      where: { id: loanId },
      data: {
        paidAmount: Math.round(totalPaid * 100) / 100,
        remainingAmount: remaining,
        status: isFinished ? 'CANCELADO' : 'ACTIVO',
      },
    });

    return this.findOne(loanId);
  }

  async createInvestment(loanId: string, data: any) {
    await this.findOne(loanId);

    if (!data.title || !data.investedAmount) {
      throw new BadRequestException('El título y monto invertido son requeridos');
    }

    const investment = await this.prisma.companyLoanInvestment.create({
      data: {
        loanId,
        title: data.title.trim(),
        category: data.category || 'MATERIA_PRIMA',
        investedAmount: Number(data.investedAmount),
        expectedReturn: Number(data.expectedReturn) || 0,
        actualReturn: Number(data.actualReturn) || 0,
        investmentDate: data.investmentDate ? new Date(data.investmentDate) : new Date(),
        status: data.status || 'EN_CURSO',
        notes: data.notes ? data.notes.trim() : null,
        evidenceUrl: data.evidenceUrl || null,
      },
    });

    return investment;
  }

  async updateInvestment(loanId: string, investmentId: string, data: any) {
    const updateData: any = {};
    if (data.title !== undefined) updateData.title = data.title.trim();
    if (data.category !== undefined) updateData.category = data.category;
    if (data.investedAmount !== undefined) updateData.investedAmount = Number(data.investedAmount);
    if (data.expectedReturn !== undefined) updateData.expectedReturn = Number(data.expectedReturn);
    if (data.actualReturn !== undefined) updateData.actualReturn = Number(data.actualReturn);
    if (data.investmentDate !== undefined) updateData.investmentDate = new Date(data.investmentDate);
    if (data.status !== undefined) updateData.status = data.status;
    if (data.notes !== undefined) updateData.notes = data.notes ? data.notes.trim() : null;
    if (data.evidenceUrl !== undefined) updateData.evidenceUrl = data.evidenceUrl || null;

    return this.prisma.companyLoanInvestment.update({
      where: { id: investmentId },
      data: updateData,
    });
  }

  async deleteInvestment(loanId: string, investmentId: string) {
    return this.prisma.companyLoanInvestment.delete({
      where: { id: investmentId },
    });
  }

  async delete(id: string) {
    const loan = await this.findOne(id);
    const hasPaidInstallments = loan.installments.some(i => i.status === 'PAGADO');

    if (hasPaidInstallments) {
      throw new BadRequestException('No se puede eliminar un préstamo que ya cuenta con cuotas o letras pagadas');
    }

    await this.prisma.companyLoan.delete({
      where: { id },
    });

    return { message: 'Préstamo eliminado exitosamente' };
  }
}
