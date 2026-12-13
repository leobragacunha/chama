// Página "Meus grupos" (T123) — /grupos. Referências: US2, FR-024, contracts/routes-and-functions.md.
// Teste: E2E em tests/e2e/create-group.spec.ts (T122).
//
// Versão mínima, para a US2 ser usável de ponta a ponta: a lista dos meus grupos (com o meu papel),
// cada um levando à página do grupo, e o caminho para criar um grupo. Os convites diretos
// pendentes entram na T095 (US8).
//
// "Novo grupo" é um LINK com aparência de botão (e não um botão que navega por código): o leitor de
// tela o anuncia como link e dá para abri-lo em outra aba.
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { useMyGroups } from '@/app/hooks/useGroups';
import { groupPath, NEW_GROUP_PATH } from '@/app/routes/paths';
import { common, errorMessage, myGroupsTexts, pageTitles, roleLabels } from '@/app/strings/pt-BR';

export function MyGroupsPage() {
  const myGroups = useMyGroups();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">{pageTitles.groups}</h1>
        <Link to={NEW_GROUP_PATH} className={buttonVariants({ size: 'sm' })}>
          {myGroupsTexts.newGroup}
        </Link>
      </div>

      {myGroups.isPending && (
        <p role="status" className="text-muted-foreground">
          {common.loading}
        </p>
      )}

      {myGroups.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errorMessage(myGroups.error)}
        </p>
      )}

      {myGroups.data?.length === 0 && (
        <p className="text-muted-foreground">{myGroupsTexts.empty}</p>
      )}

      {myGroups.data && myGroups.data.length > 0 && (
        <ul className="flex flex-col gap-3">
          {myGroups.data.map((group) => (
            <li key={group.id}>
              <Link
                to={groupPath(group.id)}
                className="flex items-center justify-between gap-4 rounded-md border border-border bg-card px-4 py-3 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-medium">{group.name}</span>
                <span className="text-sm text-muted-foreground">{roleLabels[group.myRole]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
