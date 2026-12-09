import { afterEach, describe, expect, it } from 'vitest';
import { getDataPorts, resetDataPorts, setDataPorts } from '@/data';
import type { DataPorts } from '@/data/ports';
import { isDomainError } from '@/domain/errors';

const PORT_NAMES = [
  'auth',
  'account',
  'groups',
  'membership',
  'invites',
  'modalityConfig',
  'deletion',
] as const;

afterEach(() => resetDataPorts());

describe('registro de adaptadores (getDataPorts)', () => {
  it('entrega as 7 portas do contrato', () => {
    const ports = getDataPorts();
    for (const name of PORT_NAMES) {
      expect(ports[name], name).toBeDefined();
    }
  });

  it('entrega sempre o MESMO conjunto (um só por app)', () => {
    expect(getDataPorts()).toBe(getDataPorts());
  });

  it('permite substituir as portas, por exemplo por versões falsas em testes de telas', () => {
    const fake = { groups: { listMyGroups: () => Promise.resolve([]) } } as unknown as DataPorts;

    setDataPorts(fake);
    expect(getDataPorts()).toBe(fake);

    resetDataPorts();
    expect(getDataPorts()).not.toBe(fake);
  });
});

describe('portas ainda não implementadas (marcadores)', () => {
  it('chamar um método lança um erro que diz a porta, o método e a tarefa que vai implementá-lo', () => {
    const { account } = getDataPorts();

    expect(() => account.getMyProfile()).toThrow(/AccountPort\.getMyProfile.*T091/);
  });

  it('esse erro é de desenvolvimento, NÃO uma falha prevista (não vira mensagem para o usuário)', () => {
    const { groups } = getDataPorts();
    try {
      void groups.listMyGroups();
      expect.unreachable();
    } catch (error) {
      expect(isDomainError(error)).toBe(false);
    }
  });

  it('o marcador não se passa por Promise (await na porta não fica pendurado)', async () => {
    // Um objeto com `then` seria tratado como Promise pelo `await`; o marcador não pode ter `then`.
    const { invites } = getDataPorts();
    await expect(Promise.resolve(invites)).resolves.toBe(invites);
  });
});
