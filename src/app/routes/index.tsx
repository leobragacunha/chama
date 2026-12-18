// Rotas do app (T037) — exatamente as de contracts/routes-and-functions.md.
//
// Por enquanto, cada rota mostra uma página provisória com o título; as páginas reais entram nas
// tarefas de cada história (US1 a US11).
//
// Acesso:
//   - públicas: abrem para qualquer pessoa;
//   - logado: ficam dentro de <RequireSession>, que manda para /entrar guardando o destino.
// "Membro ativo" e "organizador" NÃO são decididos aqui: dependem de dados do grupo e são
// garantidos pelo banco (RLS); a página trata a recusa (NOT_A_MEMBER, FORBIDDEN).
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { PlaceholderPage } from '@/app/components/PlaceholderPage';
import { RequireSession } from '@/app/components/RequireSession';
import { DEFAULT_AFTER_SIGN_IN } from '@/app/routes/redirect';
import { ForgotPasswordPage } from '@/app/routes/forgot-password';
import { GroupHomePage } from '@/app/routes/group-home';
import { GroupInvitesPage } from '@/app/routes/group-invites';
import { GroupMembersPage } from '@/app/routes/group-members';
import { NewGroupPage } from '@/app/routes/group-new';
import { MyGroupsPage } from '@/app/routes/groups';
import { InvitePage } from '@/app/routes/invite';
import { SignInPage } from '@/app/routes/login';
import { ResetPasswordPage } from '@/app/routes/reset-password';
import { SignUpPage } from '@/app/routes/signup';
import { common, pageTitles } from '@/app/strings/pt-BR';

export const routes: RouteObject[] = [
  // Início: quem está logado vai para os grupos; quem não está, RequireSession manda para /entrar.
  { path: '/', element: <Navigate to={DEFAULT_AFTER_SIGN_IN} replace /> },

  // Públicas (US1, US3)
  { path: '/entrar', element: <SignInPage /> },
  { path: '/cadastro', element: <SignUpPage /> },
  { path: '/recuperar-senha', element: <ForgotPasswordPage /> },
  // Aberta pelo link do e-mail de recuperação (o Supabase cria a sessão a partir do link).
  { path: '/redefinir-senha', element: <ResetPasswordPage /> },
  // Pública para mostrar a prévia; entrar no grupo exige conta (a página pede login/cadastro).
  { path: '/convite/:token', element: <InvitePage /> },

  // Exigem login
  {
    element: <RequireSession />,
    children: [
      { path: '/grupos', element: <MyGroupsPage /> },
      { path: '/grupos/novo', element: <NewGroupPage /> },
      { path: '/grupos/:groupId', element: <GroupHomePage /> },
      { path: '/grupos/:groupId/membros', element: <GroupMembersPage /> },
      {
        path: '/grupos/:groupId/membros/:membershipId',
        element: <PlaceholderPage title={pageTitles.member} />,
      },
      { path: '/grupos/:groupId/convites', element: <GroupInvitesPage /> },
      {
        path: '/grupos/:groupId/modalidade',
        element: <PlaceholderPage title={pageTitles.modality} />,
      },
      {
        path: '/grupos/:groupId/exclusoes',
        element: <PlaceholderPage title={pageTitles.deletions} />,
      },
      { path: '/conta', element: <PlaceholderPage title={pageTitles.account} /> },
    ],
  },

  // Qualquer outro endereço
  {
    path: '*',
    element: (
      <PlaceholderPage title={pageTitles.notFound} description={common.notFoundDescription} />
    ),
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
