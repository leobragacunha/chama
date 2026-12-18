// Página inicial do grupo (T056) — /grupos/:groupId. Referências: US2, FR-009, FR-023,
// contracts/routes-and-functions.md ("visão do grupo", só membros ativos).
// Teste: E2E em tests/e2e/create-group.spec.ts (T122).
//
// Mostra o que todo membro ativo pode ver do grupo: nome, descrição, modalidade e o próprio papel,
// e leva às seções do grupo. "Convites" e "Pedidos de exclusão" só aparecem para organizadores
// (contrato de rotas) — o que de fato protege essas ações é o banco (RLS/RPCs); aqui é só para não
// mostrar um caminho que daria FORBIDDEN.
//
// Quem não é membro ativo (ou abre um grupo que não existe) recebe NOT_A_MEMBER da porta (T121) e vê
// a página "sem acesso" (T070), a mesma nos dois casos e sem nenhum dado do grupo (FR-023).
import { Link, useParams } from 'react-router';
import type { GroupDetail } from '@/data/ports';
import { isDomainError } from '@/domain/errors';
import { useGroup } from '@/app/hooks/useGroups';
import { NoAccessPage } from '@/app/routes/no-access';
import { groupSectionPaths, MY_GROUPS_PATH } from '@/app/routes/paths';
import { common, errorMessage, groupHomeTexts, roleLabels } from '@/app/strings/pt-BR';

const LINK_CLASSES = 'font-medium text-primary-text underline underline-offset-4';

export function GroupHomePage() {
  // A rota /grupos/:groupId garante o parâmetro.
  const { groupId = '' } = useParams();
  const group = useGroup(groupId);

  if (isDomainError(group.error, 'NOT_A_MEMBER')) return <NoAccessPage />;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      {group.isPending && (
        <p role="status" className="text-muted-foreground">
          {common.loading}
        </p>
      )}

      {group.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errorMessage(group.error)}
        </p>
      )}

      {group.data && <GroupOverview group={group.data} />}

      <Link to={MY_GROUPS_PATH} className={LINK_CLASSES}>
        {groupHomeTexts.backToMyGroups}
      </Link>
    </main>
  );
}

function GroupOverview({ group }: { group: GroupDetail }) {
  const isOrganizer = group.myRole === 'organizer';
  const sections = [
    { to: groupSectionPaths.members(group.id), label: groupHomeTexts.members },
    { to: groupSectionPaths.modality(group.id), label: groupHomeTexts.modalityConfig },
    ...(isOrganizer
      ? [
          { to: groupSectionPaths.invites(group.id), label: groupHomeTexts.invites },
          { to: groupSectionPaths.deletions(group.id), label: groupHomeTexts.deletions },
        ]
      : []),
  ];

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold break-words">{group.name}</h1>
        {group.description && (
          // whitespace-pre-line: mantém as quebras de linha que a pessoa escreveu na descrição.
          <p className="whitespace-pre-line text-muted-foreground">{group.description}</p>
        )}
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md border border-border bg-card px-4 py-3">
        <dt className="text-sm text-muted-foreground">{groupHomeTexts.myRole}</dt>
        <dd className="font-medium">{roleLabels[group.myRole]}</dd>
        <dt className="text-sm text-muted-foreground">{groupHomeTexts.modality}</dt>
        <dd className="font-medium">
          {group.modalities.map((groupModality) => groupModality.modality.name).join(', ')}
        </dd>
      </dl>

      <nav aria-label={groupHomeTexts.sections}>
        <ul className="flex flex-col gap-3">
          {sections.map((section) => (
            <li key={section.to}>
              <Link
                to={section.to}
                className="flex rounded-md border border-border bg-card px-4 py-3 font-medium hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {section.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
