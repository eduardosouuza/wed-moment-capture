# Métricas do Lume com PostHog

Estado atual: integração implementada, mas coleta PostHog ainda desativada porque o proprietário ainda não criou conta/projeto. Nenhuma chave fictícia é usada em produção.

## Ativar quando o projeto existir

1. Criar conta e projeto em https://app.posthog.com e habilitar Product Analytics, Session Replay e Error Tracking.
2. Na Vercel, configurar `VITE_POSTHOG_PROJECT_KEY` com a chave pública `phc_...` e `VITE_POSTHOG_HOST` com o host de ingestão do projeto. EUA: `https://us.i.posthog.com`; Europa: `https://eu.i.posthog.com`. Publicar novo build.
3. No Supabase, configurar `POSTHOG_PROJECT_KEY` com a mesma chave e `POSTHOG_HOST` com o mesmo host. O webhook Cakto já está preparado para enviar os eventos financeiros confirmados pelo servidor.
4. Conectar a integração PostHog para consultar métricas e criar os dashboards a partir desta conversa. Nunca colocar chave pessoal `phx_...` no frontend.
5. Fazer uma navegação de teste e confirmar os eventos no PostHog. A instrumentação fica desativada em desenvolvimento; `VITE_POSTHOG_DEBUG=true` permite testes locais deliberados.

## Eventos disponíveis

| Área | Recuperação de compra | `purchase_recovery_checked`, `purchase_recovery_failed`, `purchase_recovery_resumed` |
| Eventos |
| --- | --- |
| Navegação e comportamento | `$pageview`, `$pageleave`, autocapture de interações, rage clicks, mapas de cliques e desempenho |
| Funil | `plan_selected`, `checkout_started`, `checkout_created`, `checkout_failed`, `checkout_opened`, `checkout_login_clicked`, `payment_confirmed`, `purchase_claimed` |
| Conta | `signup_completed`, `signup_failed`, `login_completed`, `login_failed`, `logout_completed`, `account_link_requested`, `account_link_sent`, `account_link_failed`, `password_reset_completed` |
| Recuperação de compra | `purchase_recovery_checked`, `purchase_recovery_failed`, `purchase_recovery_resumed` |
| Eventos | `event_created`, `event_updated`, `event_deleted` |
| Cabine e mídia | `camera_opened`, `media_uploaded`, `media_upload_failed` |
| Pagamentos no servidor | `payment_approved`, `payment_refunded`, `payment_chargeback` |
| Erros | Exceções JavaScript não tratadas e falhas capturadas pelo ErrorBoundary |

Os eventos financeiros do servidor usam UUID determinístico por evento/pedido para deduplicação. Pedidos anônimos usam referência hash; usuários conhecidos usam seu UUID de conta. Eventos do navegador representam comportamento e confirmação observada; não são um livro financeiro.

## Painéis para criar após conectar

- **Visão geral:** visitantes únicos, contas ativas diárias/semanais/mensais, páginas, duração da sessão, dispositivo, navegador e origem.
- **Conversão:** seleção de plano → checkout criado → checkout aberto → pagamento confirmado → cadastro/login → compra ativada.
- **Receita:** aprovações, valor por plano, reembolsos e chargebacks, usando os eventos do servidor.
- **Ativação:** conta → primeiro evento → câmera aberta → primeira foto/vídeo enviada.
- **Qualidade:** erros JavaScript, falhas de upload/checkout, Web Vitals e rage clicks.
- **Retenção:** retorno de usuários por semana, criação de eventos e atividade na cabine.

## Proteção do conteúdo

Identificação usa UUID da conta e plano, sem nome ou email. URLs têm query/hash removidos e rotas de eventos normalizadas. Formulários e textos são mascarados nos replays; imagens, câmera, vídeos, canvas e elementos privados são bloqueados. Replays ficam desativados em páginas com parâmetros privados e nas rotas de eventos. Headers e corpos de rede não são gravados. Falhas na coleta não interrompem login, pagamento ou upload.

A integração permite consultar os dados quando o projeto estiver conectado. Monitoramento recorrente e alertas ainda precisam ser configurados no projeto; não existe acompanhamento contínuo autônomo já ativo.

Referências: https://posthog.com/docs/libraries/react e https://posthog.com/docs/session-replay/privacy.
