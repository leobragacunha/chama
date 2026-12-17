// Página do convite por link (T063) — /convite/:token. Referências: US3, FR-014 a FR-016, FR-018,
// FR-023, caso-limite "abrir o link logado com outra conta". Teste: E2E em
// tests/e2e/invite-link.spec.ts (T059).
//
// Pública: quem ainda não tem conta precisa ver o nome do grupo antes de se cadastrar. Mostra APENAS
// o nome do grupo (princípio V) — é tudo o que a prévia devolve.
//
// O que aparece depende da situação de quem abriu o link (InvitePreview.viewer):
//   signed_out      criar conta ou entrar; as duas telas voltam para cá depois (?redirect=)
//   can_join        confirmar em 1 toque, recusar, ou trocar de conta
//   can_rejoin      igual, com o botão "Voltar ao grupo" (FR-037)
//   already_member  vai direto para o grupo (FR-015)
// Link inválido (INVITE_INVALID) e removido (MEMBER_REMOVED) mostram a mensagem do erro.
//
// A decisão de verdade é do banco: a prévia só orienta a tela, e quem aceita ou recusa a entrada é
// a RPC accept_invite_link (T061).
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { AuthLayout } from '@/app/components/AuthLayout';
import { useSignOut } from '@/app/hooks/useAuthActions';
import { useAcceptInvite, useInvitePreview } from '@/app/hooks/useInvites';
import { groupPath, invitePath, MY_GROUPS_PATH } from '@/app/routes/paths';
import { pathKeepingRedirect, SIGN_IN_PATH } from '@/app/routes/redirect';
import { useSessionState } from '@/app/session/context';
import { common, errorMessage, inviteTexts, pageTitles } from '@/app/strings/pt-BR';

const SIGN_UP_PATH = '/cadastro';

export function InvitePage() {
  // A rota /convite/:token garante o parâmetro.
  const { token = '' } = useParams();
  const preview = useInvitePreview(token);

  return (
    <AuthLayout title={pageTitles.invite}>
      {preview.isPending && (
        <p role="status" className="text-muted-foreground">
          {common.loading}
        </p>
      )}

      {preview.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errorMessage(preview.error)}
        </p>
      )}

      {preview.data && (
        <>
          <p className="flex flex-col gap-1">
            <span className="text-muted-foreground">{inviteTexts.invitedTo}</span>
            <span className="text-2xl font-semibold break-words">{preview.data.groupName}</span>
          </p>

          {preview.data.viewer === 'signed_out' && <SignedOutActions token={token} />}
          {preview.data.viewer === 'already_member' && (
            <Navigate to={groupPath(preview.data.groupId)} replace />
          )}
          {(preview.data.viewer === 'can_join' || preview.data.viewer === 'can_rejoin') && (
            <JoinActions token={token} rejoin={preview.data.viewer === 'can_rejoin'} />
          )}
        </>
      )}
    </AuthLayout>
  );
}

/** Sem sessão: criar conta ou entrar, voltando para este convite depois (FR-014). */
function SignedOutActions({ token }: { token: string }) {
  const back = invitePath(token);
  return (
    <>
      <p>{inviteTexts.needAccount}</p>
      <div className="flex flex-col gap-3">
        <Link to={pathKeepingRedirect(SIGN_UP_PATH, back)} className={buttonVariants()}>
          {inviteTexts.signUp}
        </Link>
        <Link
          to={pathKeepingRedirect(SIGN_IN_PATH, back)}
          className={buttonVariants({ variant: 'ghost' })}
        >
          {inviteTexts.signIn}
        </Link>
      </div>
    </>
  );
}

/** Logado: confirmar em 1 toque, recusar ou trocar de conta. */
function JoinActions({ token, rejoin }: { token: string; rejoin: boolean }) {
  const session = useSessionState();
  const navigate = useNavigate();
  const accept = useAcceptInvite();
  const signOut = useSignOut();
  const busy = accept.isPending || signOut.isPending;

  const confirm = async () => {
    const { groupId } = await accept.mutateAsync(token);
    await navigate(groupPath(groupId));
  };

  // Sai desta conta e vai ao login, que volta para cá com a conta certa. A navegação espera a saída
  // terminar: antes disso, o login ainda veria a sessão antiga e voltaria direto para cá.
  const switchAccount = async () => {
    await signOut.mutateAsync();
    await navigate(pathKeepingRedirect(SIGN_IN_PATH, invitePath(token)), { replace: true });
  };

  return (
    <>
      {session.status === 'signed_in' && <p>{inviteTexts.joiningAs(session.session.email)}</p>}

      {accept.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errorMessage(accept.error)}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <Button disabled={busy} onClick={() => void confirm().catch(() => undefined)}>
          {rejoin ? inviteTexts.rejoin : inviteTexts.confirm}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => void navigate(MY_GROUPS_PATH)}>
          {inviteTexts.decline}
        </Button>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => void switchAccount().catch(() => undefined)}
        >
          {inviteTexts.switchAccount}
        </Button>
      </div>
    </>
  );
}
