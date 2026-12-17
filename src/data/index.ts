// Registro de adaptadores (T015, research R4).
//
// É daqui que o app obtém as portas da camada de dados: `getDataPorts()`. O app NÃO sabe qual
// back-end está por trás. Para trocar de back-end no futuro (ex.: uma API própria em Django,
// FastAPI ou Node), basta criar o novo adaptador (ex.: src/data/http/) e mudar a linha marcada
// abaixo; nenhuma tela ou hook precisa mudar.
import type { DataPorts } from '@/data/ports';
import { createSupabasePorts } from '@/data/supabase';

export type { DataPorts } from '@/data/ports';

let current: DataPorts | undefined;

/** Portas em uso no app. Criadas na primeira chamada e reaproveitadas depois. */
export function getDataPorts(): DataPorts {
  // ↓ ÚNICO ponto de escolha do back-end.
  current ??= createSupabasePorts();
  return current;
}

/** Substitui as portas em uso. Para testes de telas com portas falsas (sem banco). */
export function setDataPorts(ports: DataPorts): void {
  current = ports;
}

/** Volta ao padrão: a próxima chamada a `getDataPorts()` cria as portas reais de novo. */
export function resetDataPorts(): void {
  current = undefined;
}
