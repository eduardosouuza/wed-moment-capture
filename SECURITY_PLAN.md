# Plano de segurança — Lume

Auditoria do código em 25–26/09/2026. Não é uma certificação do ambiente publicado.

## P0 — impedir acesso sem pagamento

Implementado localmente:

- `ProtectedRoute` consulta `my_paid_access`; ausência de pagamento leva aos planos e erro de verificação bloqueia o acesso.
- Criação de evento, campos financeiros, visibilidade pública e inserção de mídia são protegidos no banco, independentemente do navegador.
- O servidor escolhe o ambiente Stripe usando `STRIPE_MODE`, nunca `Origin`.
- Ativação exige pagamento `paid`, modo `payment`, ambiente, moeda e preço corretos.
- Claim exige JWT válido, identidade correta e, para compra como visitante, email confirmado correspondente à compra.
- `fulfill_stripe_payment` grava recibo, assinatura, perfil e evento na mesma transação. Bloqueio por sessão evita claims concorrentes; RPC disponível somente ao `service_role`.
- Escrita direta em tabelas financeiras e execução de RPCs antigos de ativação são revogadas.
- Perfil não aceita alteração de cargo, plano, email ou identidade pelo navegador. Políticas recursivas de administrador foram substituídas.
- Diagnóstico e conversão de evento conferem o proprietário.
- Webhook trata pagamento assíncrono e retorna erro quando a persistência falha, permitindo nova tentativa.
- Planos podem ser comprados antes de criar evento; cadastro não anuncia ativação se o claim falhar.

As regras de quantidade seguem a oferta existente: Básico/Standard permitem um evento ativo; Premium permite vários. Confirmar a regra comercial antes da implantação. Não foi adotada cobrança por evento sem essa confirmação.

## P1 — mídia, privacidade e abuso

Implementado localmente: uploads novos usam pasta do evento; banco valida acesso pago, limite de fotos/vídeos e moderação na inserção. Leitura pública dos metadados exige aprovação. Os limites são serializados por evento para impedir inserções concorrentes acima da cota.

Implementado na segunda etapa:

1. Bucket privado; operações de convidados passam por `event-access`, com URLs assinadas de 5 minutos. Mídias pendentes só recebem URL para dono/admin. Leitura direta de eventos e mídias fica restrita aos proprietários/admins.
2. Senha validada no servidor e sessão opaca de convidado com validade de 2 horas. Hashes não são enviados aos convidados. Novas senhas usam PBKDF2 com sal aleatório; SHA-256 antigo é aceito apenas para compatibilidade.
3. Reservas de quota no banco antes de gravar no Storage, corpo HTTP limitado, máximo de 20 MB, MIME e assinatura JPEG/WebM verificados. `security-maintenance` limpa reservas expiradas e arquivos órfãos rastreados. Não há transcodificação ou antivírus completo.
4. Contadores persistentes no PostgreSQL para endpoints de pagamento, acesso e uploads, com limites por IP/evento. Logs de erro sem tokens. Configuração de alertas e agendamento de limpeza continuam operacionais.
5. Estorno total e abertura de disputa revogam assinatura. Registro persistente impede que eventos atrasados reativem a compra. Claim verifica o PaymentIntent/Charge, pois Checkout continua `paid` mesmo depois de estornado. Reembolso parcial mantém acesso; reativação após disputa ganha exige revisão administrativa.

## P2 — operação e qualidade

- Reconciliar usuários, cargos administrativos, assinaturas e eventos antigos contra Stripe. `scripts/reconcile-payments.mjs` faz dry-run por padrão e só escreve com `--apply`. Abrange assinaturas com session ID registrado; compras sem vínculo confiável exigem conferência manual. Não confiar em `profiles.plan` ou `subscriptions.status` antigos como comprovante.
- Dependências atualizadas; auditoria npm sem vulnerabilidades conhecidas após atualização do React Router. `scripts/audit-secrets.mjs` examinou 339 blobs do histórico sem detectar os formatos de chave pesquisados. Isso não cobre todos os formatos possíveis de segredo. Revisar configurações reais de Auth e MFA dos administradores.
- Consolidar histórico de migrations. Existem scripts legados destrutivos e esquemas divergentes; não executar `supabase-setup*.sql` ou reset em produção.
- Manter `supabase/` como fonte de implantação. As entradas antigas de funções em `src/supabase/` agora encaminham para as implementações canônicas.
- Testes de PostgreSQL/RLS em banco PGlite isolado (`npm run test:security`), testes unitários de pagamento/senha/mídia e testes das rotas. Storage real, entregas de webhook e jornada completa precisam de homologação. Monitorar pagamentos pendentes, falhas de ativação e tentativas negadas.

## Ordem de implantação e validação

1. Obter acesso ao projeto Supabase/Stripe correto e exportar o esquema real, policies, grants e funções. Criar backup e ambiente de homologação isolado.
2. Validar as migrations `20260925*` e `20260926*` em homologação, na ordem. Elas não apagam dados; a exigência de recibos bloqueia pagamentos legados ainda não reconciliados. O histórico antigo contém exclusões de eventos: não rodar reset ou db push indiscriminadamente.
3. Publicar funções em homologação. Usar `STRIPE_MODE=test` somente em projeto isolado, com `STRIPE_SECRET_KEY_TEST` e `STRIPE_WEBHOOK_SECRET_TEST`. Produção usa chaves live e `STRIPE_MODE=live`; não misturar os bancos.
4. Reconciliar pagamentos existentes com a API Stripe e registrar recibos válidos pelo fluxo confiável. Associar eventos antigos à assinatura verificada. Não fabricar recibos com base apenas nos dados atuais do banco.
5. Validar: usuário sem compra; compra válida; email não confirmado; conta diferente; sessão de teste em produção; mesmo pagamento repetido e concorrente; falha de banco e retry; alteração de cargo/plano; evento de terceiro; uploads acima do limite e moderação.
6. Publicar banco, funções e frontend de forma coordenada. Inscrever webhooks `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded` e `charge.dispute.created`. Configurar `MAINTENANCE_SECRET` e agendar `security-maintenance` a cada hora. Confirmar recebimento e acompanhar falhas reais.

Verificação local: 42 testes Vitest e 23 verificações de banco isolado; checagem TypeScript e build. Deno foi disponibilizado para verificar as Edge Functions. Os testes de banco emulam Auth/Storage para exercitar SQL e RLS; não substituem o projeto Supabase real nem testes integrados com Stripe.

As mudanças de design que já estavam sendo feitas no workspace foram preservadas. Nenhuma alteração de infraestrutura ou de dados de produção foi executada.

Referências: [Supabase — segurança de funções](https://supabase.com/docs/guides/database/functions), [Supabase — RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Stripe — Checkout Session](https://docs.stripe.com/api/checkout/sessions).
