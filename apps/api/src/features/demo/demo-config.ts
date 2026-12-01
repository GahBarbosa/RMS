import { createHmac, timingSafeEqual } from 'node:crypto';
export const demoEmployees = [
  { id: 'd0000000-0000-4000-8000-000000000001', username: 'demo.gerente', name: 'Marina Demo', roles: ['MANAGER'] },
  { id: 'd0000000-0000-4000-8000-000000000002', username: 'demo.caixa', name: 'Lucas Demo', roles: ['CASHIER'] },
  { id: 'd0000000-0000-4000-8000-000000000003', username: 'demo.portaria', name: 'Ana Demo', roles: ['RECEPTION'] },
  { id: 'd0000000-0000-4000-8000-000000000004', username: 'demo.garcom', name: 'Gabriel Demo', roles: ['WAITER'] },
  { id: 'd0000000-0000-4000-8000-000000000005', username: 'demo.bar', name: 'Pedro Demo', roles: ['BAR'] },
  { id: 'd0000000-0000-4000-8000-000000000006', username: 'demo.cozinha', name: 'Beatriz Demo', roles: ['KITCHEN'] },
  { id: 'd0000000-0000-4000-8000-000000000007', username: 'demo.estoque', name: 'Rafael Demo', roles: ['STOCK'] },
] as const;
export const isDemoEnabled = (value: unknown = process.env.RMS_DEMO_MODE) => value === 'true';
// Only public, fictitious accounts can use these tokens. Never accepted in normal mode.
const signature = (payload: string) => createHmac('sha256', process.env.RMS_DEMO_SESSION_SECRET ?? 'rms-public-demo-not-production-auth').update(payload).digest('hex').slice(0, 24);
export function createDemoToken(id: string, now = Date.now()) {
  if (!demoEmployees.some((e) => e.id === id)) throw new Error('Perfil de demonstração inválido.');
  const expiresAt = new Date(now + 8 * 60 * 60 * 1000);
  const payload = id.replaceAll('-', '') + Math.floor(expiresAt.getTime() / 1000).toString(16).padStart(8, '0');
  return { token: payload + signature(payload), expiresAt };
}
export function demoTokenEmployee(token: string, now = Date.now()) {
  if (!/^[a-f0-9]{64}$/.test(token)) return undefined;
  const payload = token.slice(0, 40);
  if (Number.parseInt(payload.slice(32), 16) * 1000 <= now || !timingSafeEqual(Buffer.from(token.slice(40)), Buffer.from(signature(payload)))) return undefined;
  return demoEmployees.find((e) => e.id.replaceAll('-', '') === payload.slice(0, 32));
}
