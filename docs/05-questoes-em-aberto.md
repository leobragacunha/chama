# Questões em Aberto

Decisões que ainda não foram tomadas. O `/speckit.clarify` provavelmente vai perguntar sobre elas — registre aqui a resposta quando decidir.

Formato: **Status** `ABERTA` | `RESOLVIDA` · *Sugestão* é apenas um ponto de partida.

---

## Avaliação de jogadores

### Q1. Quem avalia os jogadores? — `RESOLVIDA`
Opções:
- (a) Só o organizador
- (b) Autoavaliação
- (c) Todos avaliam todos (avaliação por pares)
- (d) Combinação: autoavaliação inicial + pares ao longo do tempo


*Sugestão:* (d). Autoavaliação resolve o "dia zero" (grupo novo, ninguém avaliou ninguém); avaliação por pares corrige o viés de quem se super/subestima.

**Decisão:** somente os organizadores avaliam. Quando um novo membro entra no grupo, ele aparece com alguma marcação específica dizendo que ainda não foi avaliado, e as notas default serão sempre 60% do total possível, para todos os atributos

### Q2. As avaliações são anônimas? — `RESOLVIDA`
*Sugestão:* sim. O jogador vê apenas a própria nota agregada (ou nem isso — ver Q3). Ninguém vê quem deu qual nota.

**Decisão**: as avaliações não são anônimas, e são feitas apenas por um organizador do grupo. Qualquer jogador poderá solicitar revisão das notas, a qualquer momento, para um organizador.


### Q3. O jogador pode ver as próprias notas? — `RESOLVIDA`
Opções: vê tudo / vê só um resumo (ex.: "ponto forte: passe") / não vê nada.
*Sugestão:* resumo qualitativo, sem números, para evitar constrangimento.

**Decisão**: todos podem ver as notas de todos. As pessoas de um mesmo grupo são amigas ou conhecidas, e tornar as notas públicas não causa constrangimento. O intuito das notas é ser uma ferramenta para equiparar as equipes.

### Q4. Como agregar as notas? — `RESOLVIDA`
Média simples, mediana, média descartando extremos, peso maior para o organizador, peso menor para autoavaliação…
*Sugestão:* mediana (ou média aparada) das avaliações por pares; autoavaliação só conta enquanto houver menos de N avaliações de pares.

**Decisão:** As notas serão agregadas por média simples de todos os atributos.

### Q5. Escala e lista de atributos — `RESOLVIDA`
*Sugestão:* escala 1–5 e cinco atributos (técnica, passe, finalização, defesa, físico). Ver `03-modelo-dominio.md`.
Alternativa mais simples para o MVP: uma **nota geral única** de 1–5 e atributos só na Fase 2.

**Decisão**: A lista de atributos varia de acordo com cada esporte. Para o **MVP**, será definida uma lista de atributos, ainda a fefinir, apenas para futsal e para jogadores de linha.

**Motivo**: iremos testar essa abordagem no MVP. Funcionando de acordo, iremos expandí-la, primeiramente, para os goleiros de futsal e, futuramente, para todos os esportes.

### Q6. Com que frequência as notas podem mudar? — `RESOLVIDA`
Avaliação a qualquer momento? Só após partidas? Notas "expiram"?
*Sugestão:* qualquer membro pode atualizar sua avaliação de outro a qualquer momento; vale a mais recente.

**Decisão:** no MVP as notas irão mudar somente quando o organizador editar algum jogador.

**Observação:** futuramente trabalharemos oportunidades para aumentar as notas dos jogadores de outras formas. Exemplo: todos os presentes votam os melhores da partida, e ele ganha 3 pontos a serem distribuídos entre os atributos.

### Q7. Jogador novo sem avaliações — `RESOLVIDA`
*Sugestão:* usa a autoavaliação; se não houver, usa a nota média do grupo.

**Decisão:** as notas default para novos jogadores serão sempre 60% do total possível, para todos os atributos. Novos jogadores que ainda não foram avaliados também devem ser sinalizados aos organizadores.
---

## Partidas e presença

### Q8. Partidas recorrentes ou avulsas? — `RESOLVIDA`
*Sugestão:* MVP com partida avulsa + botão "repetir na próxima semana". Recorrência automática na Fase 2.

**Decisão:**Seguir de acordo com a sugestão

### Q9. Existe limite de vagas e lista de espera? — `RESOLVIDA`
*Sugestão:* sim, vagas definidas pelo organizador; quem confirma depois entra em lista de espera por ordem de chegada. Promoção automática quando alguém desiste.

**Decisão:** Sim. A quantidade de vagas é parametrizada por grupo e por esporte. Contudo, o organizador pode editar, se quiser.

**Motivo:** supondo que, em determinada partida, muitas pessoas do grupo estejam interessadas, o app deve permitir que mais pessoas participem. Talvez os participantes queiram jogar por mais tempo, por exemplo.

### Q10. Status "talvez" faz sentido? — `RESOLVIDA`
Ajuda a prever quórum, mas atrapalha a decisão. *Sugestão:* manter, mas "talvez" não ocupa vaga.

**Decisão: REMOVER Status talvez**. Contudo, deve ser possível editar a resposta até uma data e hora de corte, para possibilitar que pessoas da lista de espera vejam as atualizações e consigam se planejar para participar, caso chegue na posição dela.

### Q11. Convidados (não membros) podem jogar? — `RESOLVIDA`
Muito comum na pelada ("vou levar um amigo"). *Sugestão:* membro pode adicionar convidado avulso com nome e uma nota geral estimada por quem convidou.

**Decisão:** Seguir com a sugestão. Neste caso, o jogador pode avaliar o amigo ou enviar apenas uma nota geral dele, que seria equivalente à meda de todos os atributos de um jogador do grupo. Haverá um status pendente, mas que não será configurável pelos usuários, somente atribuído pelo sistema, de acordo com a decisão tomada em Q12.

---

## Divisão de times

### Q12. Quantos times e como lidar com sobra? — `RESOLVIDA`
Ex.: 13 jogadores de linha para times de 4 → 3 times de 4 + 1 sobrando, ou 3 times de 4/4/5?
*Sugestão:* organizador escolhe o número de times; o app distribui a sobra da forma mais equilibrada possível (times com tamanhos diferentes no máximo em 1 jogador).

**Decisão:** Parametrizado por grupo e por esporte, porém o organizador pode alterar. Para o MVP, seguiremos com 3 times de 4 pessoas para futsal, de modo a **NÃO** considerar goleiros no sorteio das equipes. Logo, teremos 12 jogadores por default, e qualquer excedente além dessa quantidade será alocado na lista de espera, sempre na ordem da inscrição na partida. Em caso de desistência de alguém anteriormente confirmado, o primeiro da lista de espera assume a posição, com status 'Pendente'. Esta pessoa que passa a compor a lista de participante deverá ser notificada e confirmar presença.

### Q13. Goleiros no MVP — `RESOLVIDA`
Goleiros não são avaliados, mas existem na quadra. Eles entram na lista de presença? São alocados nos times?
*Sugestão:* membro pode marcar "vou de goleiro" na confirmação; esses ficam fora do balanceamento e são distribuídos um por time (ou listados à parte).

**Decisão:**membro pode marcar "vou de goleiro" na confirmação; esses ficam fora do balanceamento e são distribuídos um por time (ou listados à parte). Cada partida terá, no máximo, três goleiros, e eles **NÃO** entrarão no algoritmo que sorteia as equipes.

### Q14. O que é "equilibrado"? — `RESOLVIDA`
- (a) Soma de força dos times o mais próxima possível
- (b) (a) + equilíbrio por atributo (não deixar um time com todos os bons defensores)
- (c) (b) + variedade (evitar repetir os mesmos times de partidas anteriores)

*Sugestão:* (b) no MVP; (c) na Fase 2.

**Decisão:** seguir de acordo com a sugestão.

### Q15. Ajuste manual após o sorteio — `RESOLVIDA`
*Sugestão:* organizador pode trocar jogadores entre times; o app mostra em tempo real como fica o equilíbrio.

**Decisão:** seguir de acordo com a sugestão

### Q16. Restrições de "juntos/separados" — `RESOLVIDA`
Ex.: irmãos querem jogar juntos; dois craques nunca no mesmo time.
*Sugestão:* fora do MVP, mas manter o algoritmo preparado para receber restrições.

**Decisão:** desconsiderar. Caso algum jogador queira isso, o organizador pode alterar as equipes manualmente, até achar uma boa combinação.

---

## Geral

### Q17. Plataforma — `ABERTA`
App mobile nativo, PWA, ou web responsivo? (Ver `speckit-inputs/99-plan-stack.md`.)

### Q18. Login — `RESOLVIDA`
Telefone (SMS/WhatsApp), Google/Apple, e-mail? *Sugestão:* priorizar o que tiver menos atrito para o público (provavelmente Google/Apple + link de convite).

**Decisão:** MVP com login por e-mail ou nome de usuário + senha; recuperação de senha por link no e-mail. Telefone (login, busca), recuperação por WhatsApp e verificação por SMS ficam para o futuro, por terem custo (backlog da spec 001: BL-001 a BL-003).

### Q19. Convite para o grupo — `RESOLVIDA`
*Sugestão:* link compartilhável (para colar no WhatsApp do grupo existente).

**Decisão:** seguir de acordo com a sugestão. Ao clicar no link, a pessoa é redirecionada para uma paágina de criação de perfil.

**Pendente**: definir como prosseguir para usuários que já tem conta no app, versus usuários que ainda não tem conta no app.
