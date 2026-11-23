import { describe, expect, it, vi } from 'vitest';
import { CatalogController } from './catalog.controller.js';
import type { PrismaService } from './prisma.service.js';

describe('Seleção rápida de comandas do garçom', () => {
  it('consulta somente comandas abertas e retorna número e identificação do cliente', async () => {
    const rows = [{ number: '131', customerName: 'Gabriel Barbosa' }];
    const findMany = vi.fn().mockResolvedValue(rows);
    const controller = new CatalogController({ registeredTab: { findMany } } as unknown as PrismaService);
    expect(await controller.openTabs()).toEqual(rows);
    expect(findMany).toHaveBeenCalledWith({ where: { closedAt: null }, select: { number: true, customerName: true }, orderBy: { number: 'asc' } });
  });
});
