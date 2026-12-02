# Pagamentos Cakto

## Estado da implantação — 23/11/2026

- MCP oficial `https://mcp.cakto.com.br` adicionado e autenticado via OAuth.
- Produto ativo: `1858ca44-a015-42e2-aeff-e4e6836d509a`; os três planos são ofertas desse mesmo produto.
- Webhook ativo: `87430`, nome `Lume - pagamentos do site`, com `purchase_approved`, `refund` e `chargeback`.
- Segredo armazenado no Supabase como `CAKTO_WEBHOOK_SECRET`; nenhum valor de segredo é necessário no frontend.
- Teste oficial de entrega `36620149`: HTTP 200, resposta `{"received":true}`, sem erro.
- `CAKTO_ENABLED=true` no Supabase. Criação e recuperação de compras habilitadas na Vercel.
- Migrations específicas `20261125000000`, `20261125000001` e `20261125000002` aplicadas e registradas. As migrations históricas não foram reaplicadas.
- Os 3 eventos e as 11 assinaturas ativas existentes foram preservados. `legacy_subscription_access` preserva o acesso anterior, sem classificá-lo como um novo recibo verificado pela Cakto.
- Os links dos três planos foram testados com reservas fictícias. Cada reserva retornou `payment_pending`, sem liberar acesso; as três reservas foram removidas depois. Nenhuma cobrança real foi criada.

A tela `/payment` mantém o Lume aberto enquanto o checkout Cakto abre em outra aba. Ela consulta a confirmação a cada 15 segundos e segue para cadastro ou painel depois da aprovação. Assim, o fluxo funciona sem depender da liberação de redirect pós-pagamento da Cakto.

Novas compras usam `create-cakto-checkout`, o checkout hospedado e `cakto-webhook`.
As funções Stripe de consulta, recuperação e reembolso continuam disponíveis para compras antigas.
Os SDKs Stripe do navegador foram removidos. O pacote Node Stripe permanece para a reconciliação de compras antigas.

## Ofertas configuradas

| Plano | Valor | Checkout |
| --- | --- | --- |
| Básico | R$ 29,90 | https://pay.cakto.com.br/38qd9yp_1363798 |
| Standard | R$ 49,90 | https://pay.cakto.com.br/qh9podk |
| Premium | R$ 99,90 | https://pay.cakto.com.br/sqaywnk |

Os links estão em `supabase/functions/_shared/cakto-hosted.ts`. As variáveis `CAKTO_OFFER_BASICO`, `CAKTO_OFFER_STANDARD` e `CAKTO_OFFER_PREMIUM` permitem substituir as ofertas no servidor.
O Básico mantém o link completo `38qd9yp_1363798`; a oferta validada no webhook é `38qd9yp`, confirmada nos dados públicos do checkout. O sufixo do checkout não é incluído na comparação de oferta.

## Publicação

1. Aplicar somente as migrations específicas da Cakto e suas dependências compatíveis. No projeto de produção atual foram aplicadas `20261125000000_cakto_hosted_checkout.sql`, `20261125000001_cakto_event_service.sql` e `20261125000002_legacy_payment_verification.sql`. Não executar `db push` indiscriminadamente: existem migrations históricas não registradas que removem dados.
2. Publicar `create-cakto-checkout`, `verify-cakto-payment` e `cakto-webhook`. As três funções usam `verify_jwt=false` no gateway; a autenticação das operações de conta é feita internamente. O webhook exige HMAC válido.
3. Cadastrar na Cakto o webhook V1 ou V2 `https://SEU_PROJETO.supabase.co/functions/v1/cakto-webhook`, para os três produtos, com os eventos `purchase_approved`, `refund` e `chargeback`. Guardar o segredo gerado em `CAKTO_WEBHOOK_SECRET` nos secrets do Supabase.
4. Configurar `ALLOWED_ORIGIN` com o domínio publicado e `CAKTO_ENABLED=true` nos secrets do Supabase. O checkout hospedado não exige token da API Cakto.
5. Opcionalmente, configurar o redirect pós-pagamento como `https://SEU_DOMINIO/register?session_id={{callback}}`. A API pública de produtos não expõe esse campo e o recurso pode exigir liberação pela Cakto. O fluxo atual usa a tela `/payment` como retorno independente. O callback também é enviado ao webhook; o retorno do navegador nunca confirma o pagamento sozinho.
6. Habilitar `VITE_PURCHASE_CREATION_ENABLED=true` e `VITE_PURCHASE_CLAIM_ENABLED=true` no frontend e publicar o build.
7. Executar os testes de checkout, ativação por email confirmado, criação de evento e revogação. O teste oficial da Cakto verifica a entrega assinada; ele não representa uma venda real. Uma compra efetiva ainda não foi realizada nesta implantação.

O mesmo email precisa ser usado na captura inicial, no checkout Cakto e na conta Lume. O identificador `ck_...` é preservado no navegador para retomar o cadastro, mesmo sem redirect automático. A tela de cadastro permite verificar novamente enquanto o webhook está pendente.

As tabelas de pagamento e as funções SQL de ativação só aceitam operações do servidor. Pedidos aprovados são ativados uma única vez; reembolso e chargeback revogam o acesso, inclusive se o evento chegar antes de uma aprovação atrasada.

## Verificação local

```powershell
# PowerShell · CAKTO_SETUP.md · Lume · Windows · npm
npm test -- --run src/test/cakto-hosted.test.ts src/test/cakto-hosted-sql.test.ts src/test/cakto-webhook.test.ts src/test/purchase-availability.test.tsx src/test/paid-access.test.tsx
npm run typecheck
npm run build
```

Contrato oficial: [redirect e callback](https://docs.cakto.com.br/conceitos/redirect-pos-pagamento), [webhooks e assinatura](https://docs.cakto.com.br/conceitos/webhooks).

## Purchase recovery (2026-11-24)

`/recover-purchase` uses a Supabase email magic link and then the authenticated `recover-cakto-purchases` function. Only the confirmed session email is used to find orders; browser-supplied emails and user IDs are ignored. Paid guest orders are claimed only by the matching confirmed account. New recovered accounts complete their name and password before activation.

Production Auth Site URL now uses `https://lume-cabine-de-fotos-virtual.vercel.app`; both Vercel aliases are allowed redirect URLs. The previous Site URL was localhost. Custom SMTP is disabled on the remote project: configure a transactional mail provider before relying on signup confirmation or recovery email delivery for public buyers. No real email delivery or charge was tested.

By user decision, Cakto is used only for payments and signed payment webhooks. Product content delivery remains disabled and the temporary email access link was removed. Lume account emails will use Supabase Auth with Resend SMTP; see RESEND_SETUP.md. Custom SMTP remains inactive until a Resend sending key and verified sender domain are available.
