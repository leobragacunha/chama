// Lista de membros do grupo (T069) — /grupos/:groupId/membros. Referências: US4 (cenário 1), FR-022,
// FR-028. Teste: E2E em tests/e2e/group-members.spec.ts.
//
// Mostra os membros ATIVOS, cada um com o papel e, se ainda não foi avaliado, a marca "Não avaliado"
// (FR-028). Nunca o e-mail: ele nem chega da porta (T067).
//
// Quem não é membro ativo recebe NOT_A_MEMBER da porta e vê a página "sem acesso" (T070), sem
// nenhum dado do grupo (FR-023).
import { Link, useParams } from 'react-router';
import type { MemberSummary } from '@/data/ports';
import { isDomainError } from '@/domain/errors';
import { useGroup } from '@/app/hooks/useGroups';
import { NoAccessPage } from '@/app/routes/no-access';
import { useMembers } from '@/app/hooks/useMembers';
import { groupPath } from '@/app/routes/paths';
import { common, errorMessage, membersTexts, pageTitles, roleLabels } from '@/app/strings/pt-BR';

const LINK_CLASSES = 'font-medium text-primary-text underline underline-offset-4';

export function GroupMembersPage() {
  // A rota /grupos/:groupId/membros garante o parâmetro.
  const { groupId = '' } = useParams();
  const group = useGroup(groupId);
  const members = useMembers(groupId);

  if (isDomainError(members.error, 'NOT_A_MEMBER')) return <NoAccessPage />;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{pageTitles.members}</h1>
        {group.data && <p className="text-muted-foreground break-words">{group.data.name}</p>}
      </header>

      {members.isPending && (
        <p role="status" className="text-muted-foreground">
          {common.loading}
        </p>
      )}

      {members.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errorMessage(members.error)}
        </p>
      )}

      {members.data && (
        <ul aria-label={membersTexts.list} className="flex flex-col gap-3">
          {members.data.map((member) => (
            <MemberRow key={member.membershipId} member={member} />
          ))}
        </ul>
      )}

      <Link to={groupPath(groupId)} className={LINK_CLASSES}>
        {membersTexts.backToGroup}
      </Link>
    </main>
  );
}

function MemberRow({ member }: { member: MemberSummary }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="font-medium break-words">{member.name}</span>
        {member.username && (
          <span className="text-sm text-muted-foreground break-all">@{member.username}</span>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
        <span>{roleLabels[member.role]}</span>
        {member.isUnrated && (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
            {membersTexts.unrated}
          </span>
        )}
      </div>
    </li>
  );
}
