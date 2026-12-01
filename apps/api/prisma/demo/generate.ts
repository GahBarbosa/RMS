import { readFileSync, writeFileSync } from 'node:fs';
const source = readFileSync(new URL('../schema.prisma', import.meta.url), 'utf8');
const schema = source.replace('provider = "postgresql"', 'provider = "sqlite"')
 .replace('output              = "../src/generated/prisma"', 'output              = "../../src/generated/prisma-demo"')
 .replace(/\s+@db\.\w+(?:\([^)]*\))?/g, '')
 .replace(/roles\s+EmployeeRole\[\]/, 'roles          Json')
 .replace(/sectors\s+String\[\]\s+@default\(\[\]\)/, 'sectors Json @default("[]")');
writeFileSync(new URL('./schema.prisma', import.meta.url), '// Generated from ../schema.prisma by generate.ts. Do not edit.\n' + schema);
