# Contrato: rotas da interface e funções do servidor

## Rotas (PWA)

| Rota | Acesso | Histórias |
|---|---|---|
| `/entrar` | público | US1 (login por e-mail ou nome de usuário) |
| `/cadastro` | público | US1 |
| `/recuperar-senha` | público | US1 (solicitar link) |
| `/redefinir-senha` | link do e-mail | US1 (nova senha) |
| `/convite/:token` | público → exige conta | US3 (prévia do grupo, cadastro/login, confirmação) |
| `/grupos` | logado | US8 (meus grupos, alternar), convites diretos pendentes |
| `/grupos/novo` | logado | US2 |
| `/grupos/:groupId` | membro ativo | visão do grupo |
| `/grupos/:groupId/membros` | membro ativo | US4, US5 |
| `/grupos/:groupId/membros/:membershipId` | membro ativo (edição só organizador) | US5 |
| `/grupos/:groupId/convites` | organizador | US3, US5 (links e convite direto) |
| `/grupos/:groupId/modalidade` | membro ativo (edição só organizador) | US9 |
| `/grupos/:groupId/exclusoes` | organizador | US10, US11 |
| `/conta` | logado | US7, exclusão de conta |

O parâmetro `:token` é preservado durante cadastro e login, para que a pessoa volte à confirmação
(US3 cenários 3 e 4).

## Funções do servidor

### Edge Functions (Supabase)

| Função | Entrada | Saída | Motivo |
|---|---|---|---|
| `login` | `{ identifier, password }` | sessão | resolver nome de usuário → e-mail sem expor e-mails (research R6) |
| `delete-account` | — (usuário da sessão) | `204` ou `SOLE_ORGANIZER` | apagar usuário do Auth exige privilégio de serviço (R9) |

### RPCs (funções Postgres, chamadas pelo adaptador)

| RPC | Regras garantidas |
|---|---|
| `username_available(username)` | sem login; responde só "livre ou não" (normaliza para minúsculas); chamada antes do cadastro porque o Auth esconde o motivo quando o nome de usuário já existe (T022) |
| `create_group(name, description, modality_id)` | cria grupo, modalidade do grupo a partir do padrão, atributos e o criador como organizador, em uma transação |
| `accept_invite_link(token)` | token ativo, grupo existe, bloqueio de removidos, sem duplicar vínculo, reativação com perfil preservado |
| `find_account_for_invite(group_id, identifier)` | só organizadores; busca exata; devolve só nome e foto |
| `respond_direct_invite(invite_id, accept)` | só o convidado; aplica o papel definido; desfaz bloqueio de removido |
| `set_member_role`, `remove_member`, `leave_group` | invariante de ≥ 1 organizador |
| `apply_modality_config_change(group_modality_id, change)` | só organizadores; notas inteiras na escala; exclusão/adição de atributos; auditoria com `reason` |
| `request_deletion`, `respond_deletion_request`, `cancel_deletion_request` | organizadores atuais; recusa cancela; conclusão executa exclusão em cascata; bloqueio da única modalidade |

Quando o back-end migrar para uma API própria, cada RPC vira um endpoint com a mesma entrada,
saída e códigos de erro ([data-layer.md](data-layer.md)).
