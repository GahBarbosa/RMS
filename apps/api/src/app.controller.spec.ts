import { describe, expect, it } from 'vitest';
import { AppController } from './app.controller.js';

describe('Identificação da API', () => {
  it('identifica o serviço RMS sem declarar saúde do banco', () => {
    expect(new AppController().identify()).toEqual({ name: 'RMS', service: 'api' });
  });
});
