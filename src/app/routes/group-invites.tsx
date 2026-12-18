// Links de convite do grupo (T065) — /grupos/:groupId/convites. Referências: US3 (cenários 1 e 2),
// FR-013, SC-001 ("compartilhar um link em menos de 1 minuto"). Teste: E2E em
// tests/e2e/invite-link.spec.ts (T059).
//
// Só organizadores: a página inicial do grupo só mostra o caminho para eles, e quem decide de verdade
// é o banco (jogador recebe FORBIDDEN da porta e vê a mensagem; quem não é membro vê a página "sem
// acesso", T070).
//
// Revogar pede uma segunda confirmação na própria linha: um toque sem querer, no celular, desligaria
// um link que a turma já recebeu. Não usamos o `confirm()` do navegador: ele trava a página e não
// segue o visual do app.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import type { Id, InviteLink } from '@/data/ports';
import { Button } from '@/components/ui/button';
import { isDomainError } from '@/domain/errors';
import { useGroup } from '@/app/hooks/useGroups';
import { NoAccessPage } from '@/app/routes/no-access';
import { useCreateInviteLink, useInviteLinks, useRevokeInviteLink } from '@/app/hooks/useInvites';
import { groupPath, invitePath } from '@/app/routes/paths';
import { common, errorMessage, inviteLinksTexts, pageTitles } from '@/app/strings/pt-BR';

const LINK_CLASSES = 'font-medium text-primary-text underline underline-offset-4';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

/** Endereço completo do convite, para colar no grupo de mensagens. */
function inviteUrl(token: string): string {
  return `${window.location.origin}${invitePath(token)}`;
}

export function GroupInvitesPage() {
  // A rota /grupos/:groupId/convites garante o parâmetro.
  const { groupId = '' } = useParams();
  const group = useGroup(groupId);
  const links = useInviteLinks(groupId);
  const create = useCreateInviteLink(groupId);

  if (isDomainError(links.error, 'NOT_A_MEMBER')) return <NoAccessPage />;

  const active = links.data?.filter((link) => link.revokedAt === null) ?? [];
  const revoked = links.data?.filter((link) => link.revokedAt !== null) ?? [];

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{pageTitles.invites}</h1>
        {group.data && <p className="text-muted-foreground break-words">{group.data.name}</p>}
      </header>

      {links.isPending && (
        <p role="status" className="text-muted-foreground">
          {common.loading}
        </p>
      )}

      {links.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errorMessage(links.error)}
        </p>
      )}

      {links.data && (
        <>
          <p className="text-muted-foreground">{inviteLinksTexts.intro}</p>

          <Button disabled={create.isPending} onClick={() => create.mutate()}>
            {inviteLinksTexts.generate}
          </Button>
          {create.isError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {errorMessage(create.error)}
            </p>
          )}

          <section className="flex flex-col gap-3" aria-labelledby="active-links">
            <h2 id="active-links" className="text-xl font-semibold">
              {inviteLinksTexts.activeTitle}
            </h2>
            {active.length === 0 ? (
              <p className="text-muted-foreground">{inviteLinksTexts.empty}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {active.map((link) => (
                  <ActiveLink
                    key={link.id}
                    link={link}
                    groupId={groupId}
                    groupName={group.data?.name}
                  />
                ))}
              </ul>
            )}
          </section>

          {revoked.length > 0 && (
            <section className="flex flex-col gap-3" aria-labelledby="revoked-links">
              <h2 id="revoked-links" className="text-xl font-semibold">
                {inviteLinksTexts.revokedTitle}
              </h2>
              <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                {revoked.map((link) => (
                  <li key={link.id} className="break-all">
                    {inviteUrl(link.token)}
                    <br />
                    {inviteLinksTexts.revokedAt(dateFormat.format(new Date(link.revokedAt!)))}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Link to={groupPath(groupId)} className={LINK_CLASSES}>
        {inviteLinksTexts.backToGroup}
      </Link>
    </main>
  );
}

interface ActiveLinkProps {
  link: InviteLink;
  groupId: Id;
  groupName: string | undefined;
}

/** Um link ativo: endereço, copiar, compartilhar (se o aparelho permitir) e revogar. */
function ActiveLink({ link, groupId, groupName }: ActiveLinkProps) {
  const revoke = useRevokeInviteLink(groupId);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = inviteUrl(link.token);
  // Compartilhar abre a lista de apps do celular (WhatsApp etc.); nem todo navegador tem.
  const canShare = typeof navigator.share === 'function';

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };

  const share = async () => {
    await navigator.share({
      text: groupName ? inviteLinksTexts.shareText(groupName) : undefined,
      url,
    });
  };

  return (
    <li className="flex flex-col gap-3 rounded-md border border-border bg-card px-4 py-3">
      <p className="font-mono text-sm break-all">{url}</p>
      <p className="text-sm text-muted-foreground">
        {inviteLinksTexts.createdAt(dateFormat.format(new Date(link.createdAt)))}
      </p>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void copy().catch(() => undefined)}>{inviteLinksTexts.copy}</Button>
        {canShare && (
          // Fechar a lista de apps sem escolher nenhum também "falha": não é erro para mostrar.
          <Button variant="ghost" onClick={() => void share().catch(() => undefined)}>
            {inviteLinksTexts.share}
          </Button>
        )}
        {!confirming && (
          <Button variant="ghost" onClick={() => setConfirming(true)}>
            {inviteLinksTexts.revoke}
          </Button>
        )}
      </div>
      {copied && (
        <p role="status" className="text-sm font-medium">
          {inviteLinksTexts.copied}
        </p>
      )}

      {confirming && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">{inviteLinksTexts.revokeWarning}</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={revoke.isPending} onClick={() => revoke.mutate(link.id)}>
              {inviteLinksTexts.confirmRevoke}
            </Button>
            <Button
              variant="ghost"
              disabled={revoke.isPending}
              onClick={() => setConfirming(false)}
            >
              {inviteLinksTexts.cancel}
            </Button>
          </div>
          {revoke.isError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {errorMessage(revoke.error)}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
