import { effectiveTableStatus } from './table-state.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import type { CreateServiceSessionResponseDto } from './dto/create-service-session-response.dto.js';
import type { CreateServiceSessionDto } from './dto/create-service-session.dto.js';
import { catalogRelations, groupPricedItems, priceItem } from './pricing.js';
import { PrismaService } from './prisma.service.js';

const sessionInclude = { tabs: { where: { payment: null }, orderBy: { number: 'asc' } } } as const;
type SavedSession = Prisma.ServiceSessionGetPayload<{
  include: typeof sessionInclude;
}>;

function response(
  session: SavedSession,
  storedHash: string,
  requestHash: string,
): CreateServiceSessionResponseDto {
  if (storedHash !== requestHash) {
    throw new ConflictException(
      'O identificador já foi usado para outro atendimento.',
    );
  }
  return {
    id: session.id,
    status: 'OPEN',
    tableId: session.tableId,
    tabs: session.tabs.map(({ id, number }) => ({ id, number })),
    createdAt: session.createdAt.toISOString(),
  };
}

@Injectable()
export class ServiceSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateServiceSessionDto, employee?: { id: string; name: string }) {
    const requestHash = createHash('sha256')
      .update(JSON.stringify(dto))
      .digest('hex');
    const where = { requestId: dto.requestId };
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const existing = await tx.order.findUnique({
              where,
              include: { session: { include: sessionInclude } },
            });
            if (existing)
              return response(
                existing.session,
                existing.requestHash,
                requestHash,
              );

            const table = await tx.restaurantTable.findUnique({
              where: { id: dto.tableId },
            });
            if (!table) throw new BadRequestException('Mesa inválida.');
            if (effectiveTableStatus(table) === 'CLEANING') throw new ConflictException('A mesa está aguardando limpeza. Libere-a antes de iniciar o atendimento.');
            const tabs = new Map<string, string>(
              dto.tabs.map(({ number }) => [number, randomUUID()]),
            );
            if (tabs.size !== dto.tabs.length)
              throw new BadRequestException('Comandas duplicadas.');
            const openTabs = await tx.registeredTab.findMany({
              where: { number: { in: [...tabs.keys()] }, closedAt: null },
              select: { number: true, customerName: true, customerPhone: true },
            });
            const openNumbers = new Set(openTabs.map(({ number }) => number));
            const unavailable = [...tabs.keys()].filter(
              (number) => !openNumbers.has(number),
            );
            if (unavailable.length) {
              throw new BadRequestException(
                `Comandas sem abertura na portaria: ${unavailable.join(', ')}.`,
              );
            }

            function tabId(number: string) {
              const id = tabs.get(number);
              if (!id)
                throw new BadRequestException(
                  'Comanda inexistente no atendimento.',
                );
              return id;
            }

            const items = dto.tabs.flatMap(({ number, items }) =>
              items.map((item) => {
                if (
                  item.requestedBy !== number ||
                  !item.participants.includes(number)
                ) {
                  throw new BadRequestException('Solicitante inválido.');
                }
                return item;
              }),
            );
            if (!items.length)
              throw new BadRequestException('Inclua pelo menos um produto.');

            const products = await tx.product.findMany({
              where: {
                id: {
                  in: [...new Set(items.map(({ productId }) => productId))],
                },
              },
              include: catalogRelations,
            });
            const catalog = new Map(
              products.map((product) => [product.id, product]),
            );
            const linkedTabs = await tx.tab.findMany({
              where: {
                number: { in: [...tabs.keys()] },
                payment: null,
                session: { closedAt: null },
              },
              include: {
                session: { select: { tableId: true, tableName: true } },
                payment: { select: { id: true } },
              },
            });
            for (const tab of linkedTabs) {
              if (tab.payment) {
                throw new ConflictException(
                  `A comanda ${tab.number} já foi fechada e ainda pertence a um atendimento ativo.`,
                );
              }
              if (tab.session.tableId !== table.id) {
                throw new ConflictException(
                  `A comanda ${tab.number} já está na mesa ${tab.session.tableName}.`,
                );
              }
            }

            await tx.restaurantTable.update({ where: { id: table.id }, data: { occupancy: 'OCCUPIED', availableAt: null } });
            const active = await tx.serviceSession.findFirst({
              where: { tableId: table.id, closedAt: null },
              include: sessionInclude,
            });
            const session =
              active ??
              (await tx.serviceSession.create({
                data: {
                  ...where,
                  requestHash,
                  tableId: table.id,
                  tableName: table.name,
                },
                include: sessionInclude,
              }));
            for (const tab of session.tabs) {
              if (tabs.has(tab.number)) tabs.set(tab.number, tab.id);
            }
            const assignedNumbers = new Set(
              session.tabs.map(({ number }) => number),
            );
            const newTabs = [...tabs]
              .filter(([number]) => !assignedNumbers.has(number))
              .map(([number, id]) => {
                const customer = openTabs.find((tab) => tab.number === number);
                return { id, number, sessionId: session.id,
                  customerName: customer?.customerName, customerPhone: customer?.customerPhone };
              });
            if (newTabs.length) await tx.tab.createMany({ data: newTabs });

            const groups = groupPricedItems(
              items.map((item) => {
                const product = catalog.get(item.productId);
                if (!product)
                  throw new BadRequestException('Produto inválido.');
                return {
                  ...priceItem(item, product),
                  requestedById: tabId(item.requestedBy),
                };
              }),
            );
            await tx.order.create({
              data: {
                ...where,
                requestHash,
                createdById: employee?.id, createdByName: employee?.name,
                sessionId: session.id,
                items: {
                  create: groups.map(
                    ({ ingredients, modifiers, participants, ...priced }) => ({
                      ...priced,
                      station: catalog.get(priced.productId)?.station,
                      ingredients: { createMany: { data: ingredients } },
                      modifiers: { createMany: { data: modifiers } },
                      participants: {
                        createMany: {
                          data: participants.map(
                            ({ number, amountInCents }) => ({
                              tabId: tabId(number),
                              amountInCents,
                            }),
                          ),
                        },
                      },
                    }),
                  ),
                },
              },
            });
            const saved = await tx.serviceSession.findUniqueOrThrow({
              where: { id: session.id },
              include: sessionInclude,
            });
            return response(saved, requestHash, requestHash);
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        const retryable =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === 'P2002' || error.code === 'P2034');
        if (!retryable) throw error;
        if (attempt >= 3) {
          throw new ConflictException(
            'O atendimento foi atualizado simultaneamente. Tente confirmar novamente.',
          );
        }
      }
    }
  }
}
