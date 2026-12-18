// Página "sem acesso" (T070). Referências: US4 (cenário 2), FR-023, SC-007.
// Teste: E2E em tests/e2e/no-access.spec.ts.
//
// Não é uma rota própria: as páginas de grupo a mostram NO LUGAR do conteúdo quando a porta responde
// NOT_A_MEMBER (assim o endereço continua o mesmo):
//     if (isDomainError(query.error, 'NOT_A_MEMBER')) return <NoAccessPage />;
//
// O adaptador responde NOT_A_MEMBER tanto para "não participo" quanto para "o grupo não existe", e
// esta página é idêntica nos dois casos: tentar endereços não revela quais grupos existem.
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { MY_GROUPS_PATH } from '@/app/routes/paths';
import { noAccessTexts } from '@/app/strings/pt-BR';

export function NoAccessPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <h1 className="text-3xl font-bold">{noAccessTexts.title}</h1>
      <p className="text-muted-foreground">{noAccessTexts.description}</p>
      <Link to={MY_GROUPS_PATH} className={buttonVariants()}>
        {noAccessTexts.backToMyGroups}
      </Link>
    </main>
  );
}
