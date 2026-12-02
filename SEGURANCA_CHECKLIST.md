# Segurança do Lume — não esquecer

Atualizado em 26/09/2026. **Não publicar só o frontend: banco e funções precisam acompanhar.**

`[x]` = código preparado localmente. Não significa publicado ou validado em produção.

## Correções

- [x] Painel exige compra verificada; falha de verificação bloqueia acesso.
- [x] Banco impede criação de eventos sem recibo Stripe válido.
- [x] Bloquear alteração de cargo, plano e campos financeiros pelo cliente.
- [x] Exigir JWT e conferir titularidade ao ativar compra.
- [x] Ambiente de teste escolhido apenas pela configuração do servidor.
- [x] Validar preço, moeda, plano, status e ambiente do pagamento.
- [x] Ativação transacional e proteção contra reutilização da compra.
- [x] Webhook com retries, pagamento assíncrono, estorno total e disputa.
- [x] Bucket privado e links de mídia temporários.
- [x] Senha do evento verificada no servidor; hash oculto dos convidados.
- [x] Sessões de convidados expiram e perdem validade quando a senha muda.
- [x] Limites persistentes de requisições e de tentativas de senha.
- [x] Reserva de quota antes de gravar arquivo; limite de 20 MB e formatos JPEG/WebM.
- [x] Moderação e cotas de mídia aplicadas no banco.
- [x] Endpoint de manutenção para uploads órfãos e registros expirados.
- [x] Dependências atualizadas; npm audit sem vulnerabilidades conhecidas.
- [x] 42 testes de aplicação e 23 verificações de banco isolado.
- [x] Histórico Git examinado sem detecção dos formatos de segredo pesquisados (339 blobs).
- [x] Script de reconciliação preparado, em modo leitura por padrão.

## Antes de publicar

- [ ] Confirmar regra comercial: atualmente um evento ativo no Básico/Standard e vários no Premium.
- [ ] Criar backup e homologação isolada; exportar o schema real do Supabase.
- [ ] Revisar administradores e reconciliar compras antigas com a API Stripe. Dados antigos de `plan/status` não são prova suficiente.
- [ ] Aplicar migrations novas na ordem e testar RLS com usuário sem pagamento e com usuário de outra conta.
- [ ] Publicar as Edge Functions da pasta **supabase/functions**, incluindo `event-access` e `security-maintenance`.
- [ ] Configurar `FRONTEND_URL`, `ALLOWED_ORIGIN`, chaves Stripe e `STRIPE_MODE=live` em produção.
- [ ] Testes Stripe somente em projeto Supabase isolado com `STRIPE_MODE=test`.
- [ ] Configurar webhook para `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded` e `charge.dispute.created`.
- [ ] Habilitar confirmação de email, configurar redirects de Auth e verificar recuperação de compra após confirmar o email.
- [ ] Agendar POST para `security-maintenance` com `MAINTENANCE_SECRET` aleatório, somente no servidor.
- [ ] Configurar alertas para respostas 5xx, falhas de webhook, recusas e falhas de limpeza.
- [ ] Ativar MFA para administradores no Supabase/Stripe e revisar acessos do time.
- [ ] Publicar frontend e conferir compra, cadastro, acesso, senha, galeria, vídeo, download e moderação.

## Limitações que exigem atenção

- Links assinados já emitidos continuam válidos por até 5 minutos. Arquivos já baixados não podem ser recolhidos.
- Reembolso parcial mantém acesso; disputa ou estorno total revoga. Reativação após disputa vencida exige reconciliação administrativa.
- Validação de upload verifica tamanho, MIME e assinatura do formato; não substitui análise antivírus ou transcodificação completa.
- URLs públicas antigas deixam de funcionar com o bucket privado. Logos externos devem usar bucket próprio e não o bucket de fotos.
- A configuração publicada e os pagamentos históricos não foram confirmados nesta máquina.

Detalhes e justificativas: [SECURITY_PLAN.md](SECURITY_PLAN.md).

## Comandos para retomar

```powershell
npm test
npm run typecheck
npm run test:security
npm run build
npm audit
node scripts/audit-secrets.mjs
```

Reconciliação: configurar `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `STRIPE_SECRET_KEY` em ambiente seguro, fora de arquivos versionados. Executar `node scripts/reconcile-payments.mjs` primeiro: não altera dados. Só usar `--apply` depois de revisar os resultados e validar em homologação. Assinaturas ignoradas exigem conferência manual; não marcar o checklist como concluído enquanto houver compras legítimas sem recibo.
