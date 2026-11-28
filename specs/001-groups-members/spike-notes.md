# Spike T001 — Riscos externos

**Data**: 2026-11-26 | **Tarefa**: T001 | **Origem**: research R3, R6, R7

Objetivo: confirmar o comportamento atual dos serviços externos antes de investir em código.
Resultado resumido: **nenhum risco bloqueia o plano**; há **3 ajustes** a aplicar em tarefas
seguintes e **1 ponto que só um teste prático resolve** (entrega de e-mail no Gmail).

---

## (a) Pausa do Supabase gratuito por inatividade — research R3

**Confirmado**
- Projetos do plano gratuito são pausados após ~1 semana de **pouca atividade no banco**.
  Conta a atividade real (consultas, transações), não apenas conexões.
- O dono recebe um aviso por e-mail cerca de uma semana antes e outro quando a pausa acontece.
- Projetos pausados podem ser restaurados pelo painel. O prazo de restauração aparece de forma
  divergente na documentação (90 dias vs. 1 ano) — não depender disso.
- Planos pagos não são pausados (fora do orçamento de custo zero).

**Conclusão**: a mitigação do plano continua válida, com um ajuste.

**Ajuste → T114** (workflow de manutenção): o workflow deve executar **uma consulta real no
banco** (ex.: `select` em uma tabela pequena via API REST com a chave pública), e não só um
"ping" HTTP. Frequência sugerida: a cada 3 dias.

---

## (b) Limite de tentativas de login via Edge Function — research R6

**Confirmado**
- O Auth do Supabase limita por IP: endpoint de token (login por senha) com padrão de
  **150 requisições / 5 min por IP**, e cadastro/login com **30 requisições / 5 min por IP**.
- Quando o login passa pela Edge Function, o Auth vê o **IP do servidor da função**, não o do
  usuário — todos os logins por nome de usuário dividiriam o mesmo limite.
- Existe suporte oficial para repassar o IP real do usuário: cabeçalho **`Sb-Forwarded-For`**,
  aceito **somente** em requisições feitas com a **chave secreta** e com o recurso habilitado no
  projeto. `X-Forwarded-For` comum não muda a contagem.
- Não há bloqueio por conta após várias senhas erradas (só por IP).

**Conclusão**: risco aceitável para o MVP (~30 pessoas por grupo), com ajuste para eliminá-lo.

**Ajuste → T043** (Edge Function `login`): chamar o Auth com a chave secreta (disponível só no
servidor) e enviar `Sb-Forwarded-For` com o IP do cliente; habilitar o repasse de IP no projeto
Supabase (registrar o passo no README, T119). Proteção contra força bruta por conta fica como
item de backlog (ver abaixo).

---

## (c) E-mails do Auth: SMTP padrão do Supabase e Brevo — research R7

**Confirmado — SMTP padrão do Supabase**
- Sem SMTP próprio, o Auth **só entrega e-mails para membros da equipe da organização** no
  Supabase; outros endereços recebem erro de "e-mail não autorizado".
- Limite muito baixo (poucos e-mails por hora) e sem garantia de entrega — uso de teste.
- Em projetos gratuitos novos que usam o SMTP padrão, a **edição dos modelos de e-mail fica
  bloqueada**; configurar SMTP próprio libera a edição. Isso afeta a T045 (modelo em pt-BR).
- Com SMTP próprio, o limite inicial é ~30 e-mails/hora para o projeto (ajustável). Suficiente.

**Confirmado — Brevo**
- Plano gratuito permanente com SMTP e **300 e-mails/dia**. Há guia oficial do Brevo para
  integrar com o Supabase Auth.

**Não confirmado (precisa de teste prático)**
- **Entrega no Gmail sem domínio próprio.** O remetente seria um endereço pessoal verificado
  (ex.: `@gmail.com`). Como o e-mail sai dos servidores do Brevo e não do domínio do remetente,
  a verificação DMARC pode falhar, e o e-mail pode ir para o spam ou ser rejeitado.
- Mitigações, em ordem: (1) testar o envio para contas Gmail e Outlook e ler o cabeçalho
  `Authentication-Results`; (2) se cair no spam, orientar o grupo a procurar no spam durante a
  validação; (3) se for rejeitado, a solução definitiva é domínio próprio (**BL-004**, tem custo).

**Ajustes**
- **→ T045**: o modelo de e-mail em pt-BR no ambiente local segue funcionando
  (`supabase/templates/`); em produção, só é editável **depois** de configurar o SMTP do Brevo.
- **→ T119**: documentar a ordem em produção: configurar SMTP do Brevo → editar modelos →
  testar entrega no Gmail e no Outlook.
- **→ T120** (validação do quickstart): incluir o teste de entrega real do e-mail de recuperação.

---

## Decisão

- O plano segue como está. Nenhuma decisão de stack muda.
- Ajustes em tarefas futuras: **T043**, **T045**, **T114**, **T119**, **T120** (detalhados acima).
- Backlog novo:
  - **BL-008 — Proteção contra força bruta por conta**: limitar tentativas de login por conta (não só
    por IP), com espera progressiva ou CAPTCHA. Motivo do adiamento: fora do escopo do MVP.

## Fontes

- [Supabase — Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
- [Supabase — Do projects pause when inactive? (FAQ)](https://supabase.com/kb/faqs/platform/free-project-pausing)
- [Supabase — Pricing](https://supabase.com/docs/pricing)
- [Supabase — Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)
- [Supabase — Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- [Supabase changelog — changes to default email provider](https://supabase.com/changelog/29370-supabase-auth-changes-to-default-email-provider)
- [Brevo — Supabase SMTP integration](https://developers.brevo.com/docs/supabase-smtp-integration)
- [Brevo — Free SMTP server](https://www.brevo.com/free-smtp-server)
- [Captain DNS — Brevo technical guide (DMARC/DKIM)](https://www.captaindns.com/en/blog/brevo-transactional-email-technical-guide)
- [Dreamlit — Supabase auth emails going to spam](https://dreamlit.ai/blog/supabase-auth-emails-going-to-spam)
