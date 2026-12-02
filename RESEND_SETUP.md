# Emails do Lume pelo Resend

Decisão: Cakto cuida do pagamento e dos webhooks. O Supabase Auth cuida da confirmação de cadastro, recuperação de senha e links de acesso, usando Resend como SMTP. Os dados do provedor ficam no servidor; nenhuma chave de email deve usar o prefixo `VITE_`.

## Situação atual

- As telas e a função autenticada de recuperação de compras estão publicadas.
- O domínio de retorno do Supabase já aponta para o site publicado.
- Conta Resend conectada por OAuth em 2026-11-24, sem usar nem salvar a chave enviada no chat.
- Primeiro email de teste enviado por API com o remetente onboarding@resend.dev. O Resend registrou status opened. Evidencias privadas em .cakto-runtime/resend/.
- A conta ainda nao tem dominios cadastrados. SMTP de producao permanece desativado: falta um dominio verificado e, depois, uma chave de envio dedicada armazenada no servidor.
- Sem domínio próprio, `onboarding@resend.dev` só envia testes ao email da própria conta Resend. Isso não atende clientes reais. Não ativar esse remetente no SMTP de produção.
- O site pode continuar no endereço `.vercel.app`. O domínio de envio pode ser separado do endereço do site.

## Ativação

1. Conta criada e conexao OAuth concluida. Revogar no painel a chave compartilhada no chat; ela nao foi usada nem armazenada pelo projeto.
2. Adicionar um domínio próprio no Resend e verificar os registros DNS solicitados. É possível usar um subdomínio dedicado para envio.
3. Criar uma chave com permissão de envio. Guardá-la em um gerenciador de segredos ou variável temporária de ambiente, nunca no código, no chat ou no frontend.
4. No Supabase, abrir Authentication → Email → SMTP Settings e configurar:

| Campo | Valor |
| --- | --- |
| Host | `smtp.resend.com` |
| Porta | `465` |
| Usuário | `resend` |
| Senha | Chave de envio do Resend |
| Nome | `Lume` |
| Remetente | Endereço no domínio verificado |

Alternativamente, o modelo `config/resend/supabase/config.toml.example` permite configurar somente SMTP pelo CLI. As variáveis `RESEND_API_KEY` e `LUME_EMAIL_FROM` devem existir no ambiente do comando. Copiar o modelo para `config.toml`, revisar `config diff` e só então aplicar `config push` usando esse diretório como workdir. Não aplicar o config.toml geral do projeto para essa tarefa.

## Validação antes de abrir as vendas

Com o SMTP ativo, testar cadastro com confirmação, recuperação de senha e recuperação de compra em outro dispositivo usando uma conta controlada. Confirmar nos logs do Supabase e do Resend o envio e a entrega, e verificar que o link retorna ao site publicado. O teste direto de API foi executado; os fluxos reais de cadastro, senha e recuperacao ainda aguardam SMTP com remetente verificado.

Fontes: https://resend.com/docs/send-with-supabase-smtp e https://resend.com/docs/knowledge-base/403-error-resend-dev-domain.

## Design dos emails

Sete modelos seguem o visual do site: fundo creme, rosa Lume, títulos grandes, cartões brancos e botões arredondados. A estrutura usa tabelas e estilos inline, com texto alternativo ao HTML e sem imagens externas obrigatórias.

- Fonte compartilhada: `emails/lume-templates.mjs`. Regenerar com `node scripts/build-email-templates.mjs`.
- Galeria local: `emails/previews/index.html`.
- Cinco modelos de autenticação foram aplicados e conferidos no Supabase: confirmação, senha, link de acesso, alteração de email e convite. Os links usam `{{ .ConfirmationURL }}` para preservar o token e o destino individual de cada solicitação. A confirmação já contém a mensagem de boas-vindas.
- Boas-vindas separado e pagamento aprovado estão publicados no Resend como `lume-welcome` e `lume-purchase`. Seus identificadores estão em `emails/providers.json`. Não há gatilho de envio automático desses dois emails separado da autenticação neste momento.
- O SMTP continua desativado enquanto falta domínio verificado. Publicar um modelo não ativa o envio.
- `config/emails` permite validar as versões locais. O `content_path` do CLI é local; para aplicar o HTML hospedado, usar `node scripts/apply-auth-email-designs.mjs --apply`. Esse script altera apenas os dez campos de assunto/conteúdo, preserva uma cópia dos modelos anteriores e confere o resultado por nova consulta. A credencial existente do CLI é usada apenas em memória.
- As sete versões foram revisadas em navegador com larguras de 700 e 390 pixels, sem rolagem horizontal. Isso não substitui testes reais em diferentes clientes de email após ativar o remetente.
