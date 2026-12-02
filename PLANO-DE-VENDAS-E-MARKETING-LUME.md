# Lume — plano prático para começar a vender

Preparado em 26/09/2026. Horizonte: primeiros 90 dias, com execução detalhada para os primeiros 30.

## 1. A decisão principal

**Começar vendendo para quem está organizando um casamento e conquistar cerimonialistas como parceiros de indicação. Usar Instagram e TikTok para demonstrar o produto e levar interessados para uma conversa ou compra.**

O Lume permite criar uma experiência de fotos pelo celular dos convidados, acessada por QR Code, com galeria do evento. Isso é visual: a pessoa precisa ver funcionando para entender o valor.

Não precisamos esperar milhares de seguidores. A primeira etapa é conseguir clientes pagantes, acompanhar eventos e descobrir qual mensagem gera vendas com margem.

Distribuição inicial do tempo comercial:

- **50%:** conversas com cerimonialistas, assessorias e fornecedores.
- **30%:** conteúdo demonstrativo para Instagram e TikTok.
- **20%:** atendimento, acompanhamento de propostas e sucesso dos primeiros clientes.

Premissas: operação individual, cerca de 2 horas por dia útil, orçamento enxuto e nenhuma audiência ou carteira de clientes presumida. Começar pela cidade/região em que você consegue conversar com profissionais e acompanhar um evento. Expandir depois. Metas, comissões e verbas abaixo são hipóteses de teste, não projeções garantidas.

## 2. O que vender e para quem

### Posicionamento

**Frase principal:** “Transforme o celular dos convidados em uma cabine de fotos para o seu evento.”

**Explicação curta:** “Com o Lume, seus convidados acessam um QR Code, tiram fotos pelo celular e participam da galeria do evento, sem instalar aplicativo.”

**Mensagem emocional:** “Veja sua festa pelo olhar de quem viveu esse dia com você.”

**Para parceiros:** “Ofereça uma experiência de fotos aos seus clientes e receba pelas indicações que virarem vendas.”

Vender participação, diversão e lembranças compartilhadas. Mostrar a tirinha de fotos como diferencial visual. Explicar que o produto complementa o fotógrafo; ele não entrega cobertura profissional nem impressão física.

### Públicos, em ordem de prioridade

| Prioridade | Público | Necessidade | Abordagem |
|---|---|---|---|
| 1 | Casais com casamento nos próximos 30–120 dias | Uma experiência simples para os convidados | Vídeo de demonstração + QR de teste + compra por evento |
| 1 | Cerimonialistas e assessorias com eventos agendados | Oferecer algo útil sem aumentar muito a operação | Demonstração de 10 minutos + primeiro evento acompanhado |
| 2 | Espaços de festas e buffets | Complementar a experiência oferecida | QR demonstrativo durante visitas e indicação ao contratante |
| 2 | Fotógrafos e videomakers | Agregar participação dos convidados | Apresentar como complemento ao registro profissional |
| 2 | Empresas de convites e papelaria | Adicionar o QR à identidade visual do evento | Material conjunto e indicação cruzada |
| 3 | Aniversários adultos, festas de 15 anos e formaturas | Diversão e lembranças em grupo | Adaptar os conteúdos que já geraram vendas |
| 3 | Produtoras e eventos corporativos | Participação e personalização | Validar operação e condições comerciais antes de ampliar |

**Comprador não é o mesmo que usuário:** o contratante paga; o convidado usa; o fornecedor indica ou opera. Medir essas três coisas separadamente. Ter muitos convidados usando não significa ter muitos clientes.

Nos primeiros 30 dias, usar casamentos como mensagem central. Atender demandas de outros eventos, mas evitar cinco campanhas para cinco públicos ao mesmo tempo.

## 3. Oferta inicial e pontos para conferir hoje

### O que encontrei no projeto

A leitura foi do código local, não de uma compra em produção. Há componentes de câmera, galeria, slideshow, QR e download. A tabela comercial apresenta:

| Plano | Preço exibido | Observação comercial |
|---|---:|---|
| Básico | R$ 29,90/evento | Exibe 30 fotos e apenas fotos; não equivale a 30 convidados fotografando livremente |
| Standard | R$ 49,90/evento | Exibe fotos e vídeos, um evento ativo e galeria personalizada |
| Premium | R$ 99,90/evento | Exibe também eventos e armazenamento ilimitados; precisa de esclarecimento |

Referências locais: `src/components/PricingCards.tsx`, `src/pages/Plans.tsx`, `src/components/FAQ.tsx` e `src/components/landing/PricingSection.tsx`. O README apresenta outra organização de planos e não deve ser a fonte da proposta comercial.

### Checklist antes de enviar tráfego para compra

- [ ] Confirmar que valores do site, checkout e cobrança real coincidem.
- [ ] Definir quantos eventos cada pagamento libera e por quanto tempo. Resolver “por evento” versus “eventos ilimitados” no Premium.
- [ ] Informar limites de fotos, vídeos, armazenamento, duração e prazo para download. Não anunciar “ilimitado” sem uma entrega sustentável e claramente definida.
- [ ] Confirmar quais planos realmente entregam logo, domínio personalizado, qualidade original e analytics antes de divulgar esses recursos.
- [ ] Testar o caminho completo no celular: pagamento, acesso do organizador, criação, QR, câmera, envio, galeria e download.
- [ ] Testar o QR em outro celular, em Wi-Fi e rede móvel. Informar que o uso depende de internet.
- [ ] Verificar a operação do telão e explicar que TV/projetor, computador e internet são providenciados pelo contratante/local.
- [ ] Publicar condições claras de atendimento, cancelamento e reembolso que a operação consiga cumprir; conferir a promessa de garantia já exibida no site.
- [ ] Conferir as provas sociais antes de usá-las em vendas.

**Ponto concreto de credibilidade:** `StatsSection.tsx` contém números fixos como “247+ eventos” e “98%”; `TestimonialsSection.tsx` contém depoimentos escritos no código com avatares externos; `HeroSection.tsx` alterna eventos e contagens fixos apresentados como atividade ao vivo. Isso não comprova que os dados sejam falsos, mas também não comprova que sejam reais. Se forem exemplos, retirar a apresentação como prova real ou identificar como demonstração. Só publicar avaliações, números e casos que você consiga sustentar.

Esses itens são ajustes pontuais de oferta. Enquanto os confere, já pode abordar parceiros e demonstrar o produto com uma simulação identificada.

### Oferta para os primeiros clientes

Depois da validação acima, usar o **Standard a R$ 49,90 por evento como oferta principal de teste**, se seus limites atenderem à festa. Não alterar o preço apenas para parecer barato.

Proposta: “Lume para seu evento + ajuda na configuração inicial + orientação para usar o QR com os convidados.”

O acompanhamento é um serviço manual de lançamento. Limitar inicialmente a cinco eventos, se essa for sua capacidade real. Informar o horário de atendimento; não prometer plantão durante toda festa sem poder cumprir.

Evitar desconto generalizado. Primeiro testar o valor percebido com demonstração e ajuda inicial. Depois de cinco vendas, registrar objeções e tempo de suporte para decidir se o preço sustenta a operação.

**Ficha que acompanha cada proposta:** plano, valor total, quantidade de eventos, limites de mídia, período de uso, prazo para download, itens incluídos, itens que o cliente fornece, atendimento e condições de cancelamento. Preencher com condições confirmadas, nunca deixar campos em aberto para o comprador.

## 4. Como conseguir as primeiras vendas

### Funil direto

Reel/TikTok/indicação → visita ao perfil → demonstração → conversa qualificada → checkout → evento configurado → uso → depoimento e indicação.

Uma conversa é qualificada quando a pessoa tem um evento concreto e você conhece tipo, data, tamanho aproximado e participação na decisão. “Achei legal” não é oportunidade de venda.

### Funil de parceiros

Contato personalizado → demonstração → acordo de indicação → apresentação a um cliente → pagamento → evento realizado → nova indicação.

Parceiro ativo = parceiro que gerou pelo menos uma venda paga. Aceitar uma reunião ou dizer “vamos fazer algo” não basta.

### Onde encontrar interessados

1. Rede pessoal: pessoas organizando festas e profissionais que você já conhece. Pedir apresentação, sem pressionar pela compra.
2. Instagram e Google Maps: pesquisar “cerimonialista + cidade”, “assessoria de casamento + cidade”, “espaço de eventos + cidade” e “papelaria casamento + cidade”. Montar lista manual de contatos profissionais públicos.
3. Perfis de espaços locais: observar os profissionais marcados em eventos recentes e entender seu trabalho antes de abordar.
4. Comunidades de casamento e eventos: participar com autorização dos administradores, responder dúvidas e demonstrar quando for pertinente.
5. Visitas agendadas a dois espaços de festas: levar QR funcionando e vídeo curto. Pedir apresentação a quem cuida das propostas.

Não comprar listas nem disparar mensagens em massa. Não abordar convidados de eventos de clientes usando seus dados. Captar interesse comercial por escolha da própria pessoa.

### Volume inicial possível para uma pessoa

- Cinco novos contatos profissionais personalizados por dia útil: 25 por semana.
- Até três acompanhamentos por dia, quando houver contexto.
- Duas demonstrações de parceiros por semana como meta inicial.
- Quatro vídeos originais por semana, adaptados para as duas redes.
- Revisão de resultados toda sexta-feira.

Priorizar qualidade. Se não houver respostas, revisar lista e mensagem antes de aumentar volume.

## 5. Programa piloto de parceiros

Começar com **indicação**, com o cliente contratando o Lume diretamente. Não depender de painel de afiliados, revenda automatizada ou contas multiempresa para validar o canal.

### Proposta de piloto

| Item | Proposta inicial a validar |
|---|---|
| Participantes | Até cinco parceiros com perfil e agenda compatíveis |
| Prazo | 30 dias de teste comercial |
| Comissão | 20% do valor efetivamente recebido na venda atribuída, descontados reembolsos |
| Exemplo | Venda de R$ 49,90 → comissão de R$ 9,98, sem desconto ou reembolso |
| Identificação | Código manual, como `ANA01`, informado antes da compra, ou apresentação registrada |
| Atribuição | Primeiro parceiro registrado para aquele cliente; janela proposta de 30 dias |
| Apuração | Conferência mensal das vendas e estornos; pagamento conforme condições combinadas por escrito |
| Material | Vídeo, QR de demonstração, texto curto e guia de operação |
| Atendimento | Lume atende sobre o produto; responsabilidades no evento ficam combinadas |

Antes de convidar, conferir a margem. A comissão é uma proposta, não uma funcionalidade ou condição já existente. Registrar por escrito a base de cálculo, datas de apuração e pagamento, tratamento de cancelamentos, vendas duplicadas e encerramento do piloto.

Não oferecer comissão recorrente se a receita é por evento. Não prometer renda ao parceiro. Em um ticket de R$ 49,90, a comissão é pequena: o benefício comercial precisa incluir a experiência que ele oferece ao cliente.

### Como adaptar a conversa

- **Cerimonialista:** “Eu ajudo a configurar; você orienta onde o QR aparece e quando convidar as pessoas a participar.”
- **Espaço/buffet:** “Podemos demonstrar na visita do casal e combinar quem cuida da conectividade e da tela.”
- **Fotógrafo:** “É uma experiência feita pelos convidados, complementar à sua cobertura.”
- **Papelaria:** “O QR pode entrar no material da festa depois de validado e testado no tamanho de impressão.”
- **DJ/empresa de audiovisual:** “Você pode apresentar a experiência na tela, se os equipamentos e o plano contratado comportarem.”

Depois de três parceiros com vendas, investigar uma oferta profissional por volume. Definir preço e limites com dados de uso; não lançar revenda ilimitada por antecipação.

## 6. Mensagens prontas para vender

Substituir todos os campos entre colchetes. Usar apenas observações verdadeiras sobre o destinatário.

### Primeiro contato com cerimonialista

> Oi, [nome]! Sou o Eduardo, do Lume. Vi [detalhe real do trabalho]. Criei uma experiência em que os convidados acessam um QR Code, tiram fotos pelo celular e participam da galeria da festa. Estou apresentando a solução a cerimonialistas de [cidade]. Posso te mandar um vídeo de 30 segundos para você avaliar se combina com seus eventos?

### Depois da resposta positiva

> Aqui está: [vídeo]. Este é um evento de demonstração: [link]. A ideia é complementar a experiência da festa, com configuração inicial acompanhada por mim. Você tem algum evento próximo em que isso faria sentido? Posso mostrar o fluxo em 10 minutos.

### Convite à parceria, depois da demonstração

> Estou montando um piloto de indicação por 30 dias. O cliente contrata diretamente com o Lume e, nas vendas atribuídas a você, a proposta é uma comissão de 20%, conforme as condições do piloto. Eu cuido do suporte do produto. Posso te enviar o resumo e pensarmos em um primeiro evento?

### Contato com alguém organizando evento

> Oi, [nome]! [Contexto real da conversa/apresentação]. O Lume permite que os convidados tirem fotos pelo celular via QR Code e participem da galeria da festa. Posso te mostrar uma demonstração para você ver se combina com [evento]?

### Qualificação no Direct ou WhatsApp

> Seu evento é de que tipo e em qual data? Quantas pessoas você espera? Você quer usar só pelo celular ou também mostrar a galeria em uma tela?

Perguntar depois sobre internet e quem decide a contratação. Conversar naturalmente; não enviar um questionário enorme.

### Proposta curta

> Para [evento/data], a opção que atende ao que conversamos é [plano], por R$ [valor total]. Inclui [recursos e limites confirmados], com acesso até [prazo] e download até [prazo]. Eu ajudo na configuração inicial em [horário/condição]. Aqui está a demonstração: [link]. Para contratar: [checkout]. Condições completas: [link].

### Acompanhamento

**Após dois dias:**

> Oi, [nome]! Conseguiu ver a demonstração? Ficou alguma dúvida sobre o QR ou o uso no seu evento?

**Após mais três a cinco dias, se não houver resposta:**

> Oi, [nome]! Vou encerrar este acompanhamento por aqui. Se fizer sentido retomar para [evento], é só me chamar. Obrigado pelo tempo!

Parar após recusa. Quando a pessoa disser que decide em outra data, combinar o retorno para essa data.

### Pedido de depoimento

> Obrigado por usar o Lume! O que funcionou melhor no seu evento e o que podemos melhorar? Se você quiser, pode mandar um relato curto sobre a experiência. Posso publicar seu relato com [nome/identificação combinada]? O uso de fotos será combinado separadamente.

### Respostas às principais objeções

| Objeção | Resposta sugerida |
|---|---|
| “Já tenho fotógrafo.” | “Ótimo! O Lume complementa a cobertura com uma experiência em que os convidados também participam.” |
| “Posso fazer um grupo no WhatsApp.” | “Pode, sim. O Lume faz sentido se você quer a experiência de cabine pelo QR e uma galeria dedicada. Posso mostrar para você comparar?” |
| “As pessoas vão saber usar?” | “O acesso é pelo QR, sem instalar aplicativo. Vamos testar com alguém antes e deixar uma instrução curta nas mesas.” |
| “E se a internet for ruim?” | “O envio depende de conexão. Precisamos testar o local; sem uma conexão adequada, não recomendo depender da galeria ao vivo.” |
| “Está caro.” | “Qual parte da experiência é mais importante para você? Posso conferir a opção compatível, sem tirar recursos necessários para sua festa.” |
| “Vocês imprimem?” | “A experiência é digital. Impressão física não faz parte desta oferta.” |
| “Quero pensar.” | “Claro. O que você precisa avaliar e quando faz sentido retomarmos?” |

## 7. Instagram e TikTok: conteúdo que abre conversas

### Papel de cada canal

- **Instagram:** vitrine, relacionamento local, publicações com parceiros e atendimento por Direct.
- **TikTok:** descoberta por demonstrações simples, reações e bastidores. Tratar alcance como teste, não como promessa.
- **WhatsApp:** demonstração, esclarecimento e fechamento com quem escolheu conversar.
- **Site:** explicar, mostrar preço e concluir a compra sem depender de uma chamada.

Não começar com vários perfis separados. Um perfil do Lume por rede é suficiente.

### Arrumar o perfil no primeiro dia

**Nome sugerido:** `Lume | Fotos para eventos`

**Bio:**

> Seu evento pelo olhar dos convidados 📸  
> Cabine de fotos no celular, via QR Code  
> Veja como funciona ↓

Link principal: página real com demonstração e compra. Se o atendimento for o gargalo inicial, usar uma conversa com mensagem pronta. Não inventar um endereço que ainda não está publicado.

**Fixar três publicações:** como funciona; demonstração da experiência; planos e o que está incluído.

**Destaques no Instagram:** Como funciona, Planos, Dúvidas, Parceiros e Eventos reais — este último somente quando houver material autorizado.

### Rotina de produção

Gravar quatro vídeos por semana em um bloco de aproximadamente 90 minutos. Publicar versões nas duas redes, ajustando legenda e chamada. Usar arquivo original sem marca d’água de outra plataforma.

Estrutura de teste: vídeo vertical, 15–30 segundos, problema ou resultado logo no início, demonstração real e uma chamada final. Usar legendas legíveis, voz compreensível e imagens que você possa divulgar. O TikTok recomenda criação vertical com gancho, desenvolvimento e chamada para ação; a duração e frequência aqui são hipóteses para o Lume. [Guia oficial de criação do TikTok](https://ads.tiktok.com/business/en/guides/what-is-ad-creative-guide).

Distribuição editorial proposta: 50% demonstração, 25% dúvidas, 15% casos reais e 10% oferta/parcerias. Enquanto não houver casos, substituir por bastidores e simulações explicitamente identificadas.

Em dias úteis, publicar até três Stories: uma demonstração/bastidor, uma pergunta ou resposta, e um convite para testar. Não precisa preencher a rede com publicações sem propósito.

### Oito roteiros prontos

| Vídeo | Gancho inicial | O que gravar | Chamada final |
|---|---|---|---|
| 1. QR funcionando | “Olha o que esse QR faz na festa.” | Outro celular escaneando → câmera → resultado na galeria | “Quer testar? Me chama com a palavra DEMO.” |
| 2. Tirinha digital | “A tirinha de fotos, agora no celular dos convidados.” | Sequência de fotos → composição pronta | “Veja a demonstração no perfil.” |
| 3. Participação | “Como convidar as pessoas a fotografar na sua festa?” | Plaquinha com QR + instrução curta + uso | “Salve esta ideia para seu evento.” |
| 4. Sem aplicativo | “Precisa baixar app para usar?” | Gravação contínua do acesso pelo navegador | “Teste pelo link do perfil.” |
| 5. Cerimonialista | “Uma ideia para apresentar ao seu próximo casal.” | Você mostrando QR e galeria | “Me chama com PARCERIA.” |
| 6. Fotógrafo | “Os convidados também têm histórias para registrar.” | Simulação de registros espontâneos + cabine | “Conheça a experiência do Lume.” |
| 7. Tela ao vivo | “Dá para mostrar a galeria na festa?” | Notebook conectado a tela e nova foto aparecendo, se validado | “Me conta como será seu evento.” |
| 8. Caso real | “Como o Lume foi usado em [evento autorizado].” | Montagem, participação e relato real | “Quer fazer no seu? Veja os planos.” |

**Roteiro falado completo para o vídeo 1:**

> “Olha o que esse QR faz na festa. Você aponta a câmera, abre o Lume e tira suas fotos pelo celular. Elas entram na galeria do evento, e os convidados participam dessa lembrança. Quer experimentar? Me chama com DEMO.”

Mostrar o resultado enquanto fala. Se o plano demonstrado incluir vídeo ou outros recursos adicionais, identificar o plano; não insinuar que tudo está no Básico.

**Legenda para venda:**

> Uma experiência de fotos que começa com um QR Code 📸 Seus convidados usam o próprio celular e participam da galeria da festa. Vai organizar um evento? Me chama com DEMO para conhecer o Lume. Uso com internet; recursos conforme o plano.

**Legenda para parceiro:**

> Você organiza casamentos ou trabalha com eventos? Estou apresentando o Lume a parceiros de [região]: uma experiência de fotos pelo celular dos convidados. Me chama com PARCERIA para ver uma demonstração e conhecer o piloto de indicação.

### Calendário editorial de quatro semanas

| Semana | Segunda | Terça | Quinta | Sexta | Apoio nos Stories |
|---|---|---|---|---|---|
| 1 | Vídeo 1: QR | Vídeo 2: tirinha | Vídeo 4: sem app | Vídeo 5: parceiro | Enquete sobre tipo de evento + caixa de dúvidas |
| 2 | Vídeo 3: participação | Vídeo 6: complemento ao fotógrafo | Tutorial de configuração | Oferta principal com limites claros | Respostas às dúvidas recebidas |
| 3 | Nova abertura do vídeo mais eficaz | Vídeo 7: tela, se validada | Bastidor com parceiro | Caso real ou simulação identificada | Mostrar o material de mesa e teste do QR |
| 4 | Objeção mais frequente | Nova demonstração com convite para testar | Publicação conjunta com parceiro, se combinada | Resultado real do mês ou aprendizados | Convite para os próximos eventos |

Medir conversas qualificadas e vendas por conteúdo. Curtidas ajudam a entender reação, mas não pagam a operação. Comparar ganchos mantendo o restante do vídeo semelhante. Após duas semanas, repetir os temas que trouxeram compradores potenciais.

## 8. Plano de execução dos primeiros 30 dias

Dia 1 significa o próximo dia em que você começar. Não depende de uma data de lançamento perfeita.

| Dia | Ação principal | Entrega verificável |
|---|---|---|
| 1 | Conferir oferta, preços e fluxo de compra; escolher cidade/região | Ficha comercial e lista curta de correções |
| 2 | Criar evento demonstrativo e gravar o uso em outro celular | Link de demonstração + vídeo de 30 segundos |
| 3 | Organizar perfis, bio, links e controle de contatos | Perfis prontos e 25 parceiros mapeados |
| 4 | Publicar primeiro vídeo e fazer cinco abordagens | Contatos e origem registrados |
| 5 | Publicar segunda demonstração e abordar mais cinco parceiros | Primeiras respostas e convites de demonstração |
| 6 | Gravar o próximo lote de conteúdo e revisar dúvidas | Quatro vídeos disponíveis para a semana seguinte |
| 7 | Revisar o que gerou interesse | Uma mudança de mensagem baseada nas respostas |
| 8–10 | Fazer demonstrações, enviar propostas e novos contatos | Pelo menos duas demonstrações realizadas como meta |
| 11–12 | Formalizar primeiros pilotos de parceiros | Condições registradas e materiais enviados |
| 13–14 | Acompanhar compradores e testar operação do evento | QR testado e instruções entregues |
| 15–17 | Retomar propostas abertas e publicar respostas às objeções | Motivos de compra/perda registrados |
| 18–20 | Visitar ou reunir com dois espaços e propor demonstração | Próximo passo combinado com cada interessado |
| 21 | Revisar funil, margem e tempo de suporte | Decisão sobre teste pago ou continuidade orgânica |
| 22–24 | Repetir abordagem que funcionou; iniciar mídia só se elegível | Um teste com hipótese, verba e limite definidos |
| 25–27 | Acompanhar eventos e coletar feedback autorizado | Primeiro caso real, se houver evento realizado |
| 28–30 | Fechar o relatório mensal e planejar o próximo ciclo | Vendas, receita, custos e canal prioritário definidos |

Nos dias úteis: 35 minutos de prospecção, 25 de acompanhamento, 30 de conteúdo/atendimento e 30 de demonstrações ou configuração. Ajustar nos dias de gravação. Ao atingir a capacidade de suporte, reduzir aquisição e cuidar dos eventos vendidos.

## 9. Metas e controle comercial

### Meta experimental do primeiro mês

| Indicador | Meta de trabalho |
|---|---:|
| Novos contatos profissionais personalizados | 100 |
| Respostas a esses contatos | 20 |
| Demonstrações a parceiros | 8 |
| Parceiros que aceitam o piloto | 3 |
| Parceiros que geram uma venda | 2 |
| Clientes pagantes, todos os canais, sem duplicar | 5 |
| Vídeos originais | 16, adaptados para as duas redes |
| Casos reais autorizados | 1–2, conforme as datas dos eventos |

São metas para organizar trabalho; não são taxas esperadas de mercado. As vendas de parceiros estão incluídas nas cinco vendas totais. Eventos podem acontecer depois do primeiro mês, por isso venda e evento realizado têm datas diferentes.

Cinco vendas de Standard a R$ 49,90 representam **R$ 249,50 de receita bruta**, antes dos custos. Isso valida interesse inicial; ainda não demonstra uma operação rentável. Se a meta pessoal for R$ 3.000 brutos/mês nesse ticket, seriam necessárias 61 vendas, sem contar custos e descontos. O preço e o volume precisam ser avaliados juntos.

### Modelo de controle — copiar e preencher

| Entrada | Nome/empresa | Tipo | Origem/conteúdo | Evento/data | Etapa | Próxima ação/data | Plano/valor | Parceiro | Resultado/motivo |
|---|---|---|---|---|---|---|---|---|---|
| [data] | [nome] | [cliente/parceiro] | [Instagram/reel01] | [tipo/data] | [qualificado] | [enviar demo/data] | [plano/R$] | [código ou vazio] | [em aberto] |

Etapas de cliente: novo → respondeu → qualificado → demonstração → proposta → pago → configurado → realizado → indicação. Usar perdido e motivo quando necessário.

Etapas de parceiro: mapeado → respondeu → demonstração → piloto combinado → primeira venda → nova venda.

Adicionar ao registro financeiro: identificador da compra, data do pagamento, receita recebida, reembolso, comissão devida/paga, taxa, custo de mídia e custo variável estimado. Não armazenar dados de cartão nesse controle.

### Como atribuir resultados

- Links com identificação, por exemplo: `[SEU_SITE]/?utm_source=instagram&utm_medium=organic_social&utm_campaign=lancamento_30d&utm_content=qr01`.
- Usar `tiktok` para origem e `paid_social` para mídia paga quando aplicável.
- UTMs só ajudam se forem efetivamente registradas. Enquanto isso não estiver implementado, perguntar “como conheceu o Lume?” e registrar o vídeo/código informado.
- Identificar mensagens com DEMO e PARCERIA para separar intenções, sem tratar toda mensagem como lead qualificado.
- Deduplicar compradores por cliente e compra. Não contar confirmação de pagamento duas vezes.

### Revisão semanal de 20 minutos

1. Quantos contatos, respostas, conversas qualificadas, propostas e pagamentos?
2. Qual canal trouxe pagamentos e qual só trouxe visualizações?
3. Qual foi o motivo mais comum para não comprar?
4. Quanto custou atender e entregar cada evento?
5. Quantos compradores realmente configuraram e usaram?
6. Qual única hipótese vamos testar na próxima semana?

## 10. Anúncios: testar com limite de perda

**Recomendação inicial: começar sem anúncios.** O ticket atual deixa pouco espaço para aquisição cara. Ativar mídia depois de ao menos três vendas reais, checkout validado, mensagem compreensível e margem calculada. Três vendas são um sinal inicial, não comprovação estatística.

### Opções de orçamento

| Cenário | Uso sugerido |
|---|---|
| R$ 0 em mídia | Conteúdo próprio, rede pessoal e parceiros; custos de operação continuam existindo |
| Até R$ 300 em mídia | Um teste Meta de até dez dias, com teto de R$ 30/dia e interrupção antecipada conforme resultados |
| Até R$ 600 disponíveis | Liberar só os primeiros R$ 300; reservar o restante e usar apenas se o teste inicial justificar |

Não dividir uma verba pequena entre Meta, TikTok Ads, Google e influenciadores. Usar TikTok orgânico no primeiro ciclo. Não contratar planos anuais de ferramentas para executar este plano.

### Primeiro experimento pago

- Objetivo de negócio: vendas atribuídas com custo sustentável.
- Entrada: anúncio com demonstração levando a conversa no WhatsApp, se você consegue responder, ou ao checkout quando o fluxo estiver comprovado.
- A Meta oferece anúncios que iniciam conversas no WhatsApp; conferir as opções disponíveis na conta ao montar o teste. [Treinamento oficial Meta Blueprint](https://www.facebookblueprint.com/student/path/253067-smb-ads-click-whatsapp-course).
- Público inicial: adultos da região escolhida, com criativo explicitamente sobre casamento. Ajustar opções disponíveis da plataforma; não depender de um interesse ou filtro específico existir.
- Dois criativos: QR funcionando e tirinha pronta. Mesma oferta e destino para facilitar comparação.
- Não otimizar para curtidas como substituto de vendas. Clique para abrir o WhatsApp também não equivale a mensagem recebida.
- Registrar diariamente gasto, conversas recebidas, qualificadas, propostas e pagamentos.

### Conta que determina se vale anunciar

Margem antes da aquisição = receita líquida de reembolsos − impostos − taxa de pagamento − custo variável de armazenamento/tráfego − suporte variável − comissão aplicável.

**Exemplo apenas ilustrativo, sem representar seus custos atuais:**

- Receita por venda: R$ 49,90.
- Impostos, taxas, infraestrutura e suporte variáveis somados: R$ 10,00.
- Margem antes de aquisição numa venda direta: R$ 39,90.
- Meta de preservar R$ 20,00 por venda para despesas fixas e resultado.
- CAC máximo de teste: R$ 19,90.
- Se a mesma venda também gerar comissão de R$ 9,98, o teto cai para R$ 9,92. Não descontar comissão quando ela não se aplica.

CAC de mídia = gasto atribuído / novos clientes pagantes atribuídos. Apurar também o custo comercial de tempo e produção para avaliar o canal completo; venda orgânica não é trabalho gratuito.

### Regras de decisão

- Verificar links e mensagens no primeiro dia.
- Se o teste gastar duas vezes o CAC máximo definido sem nenhuma venda, pausar e revisar, mesmo sem consumir a verba total. É um limite conservador de caixa, não uma conclusão estatística sobre o canal.
- Considerar o prazo de decisão das conversas já abertas; não atribuir vendas tardias a novos anúncios por engano.
- Se houver mensagens, mas nenhuma qualificada, revisar promessa/público.
- Se houver propostas sem compras, revisar oferta, confiança e checkout.
- Com cinco ou mais vendas atribuídas e CAC abaixo do teto, considerar aumento gradual de até 20%, acompanhando qualidade e margem. A amostra ainda é pequena.
- Se não houver margem, continuar parceiros e orgânico e reavaliar preço/custo. Não assumir que compras futuras vão compensar uma primeira venda deficitária.

## 11. Fazer o evento funcionar também ajuda a vender

### Após o pagamento

1. Confirmar recebimento e condições contratadas.
2. Configurar nome, data, aparência e recursos do evento.
3. Testar o QR com o organizador em outro celular.
4. Entregar instrução de mesa e orientação de compartilhamento.
5. Combinar quem verifica internet e tela, se houver.
6. Enviar lembrete 48 horas antes, ou imediatamente se a contratação estiver muito próxima.

**Texto para a plaquinha:**

> Participe das fotos da nossa festa 📸  
> Aponte a câmera para o QR Code, abra o Lume e siga as instruções.  
> Use a internet do seu celular ou o Wi-Fi informado pelo evento.

Imprimir e testar o QR no tamanho real. Deixar link curto alternativo quando disponível. Posicionar em locais visíveis e combinar um anúncio breve do cerimonial. O produto precisa ser apresentado aos convidados para gerar participação.

### Depois do evento

- Conferir se o organizador consegue acessar e baixar as mídias no prazo contratado.
- Pedir feedback específico: facilidade de acesso, participação e dificuldades.
- Pedir autorização separada para relato e imagens de divulgação. Oferecer relato sem fotos quando preferirem.
- Pedir uma apresentação a outra pessoa organizando evento, se a experiência foi positiva.
- Atualizar o caso com dados reais: tipo de evento, uso observado, recursos usados e relato autorizado. Não publicar dados pessoais desnecessários.

## 12. Dias 31–90: ampliar o que tiver evidência

| Período | Foco | Critério para avançar |
|---|---|---|
| Dias 31–60 | Repetir o canal mais promissor e melhorar atendimento | Vendas atribuídas, margem positiva e entrega consistente |
| Dias 31–60 | Desenvolver até cinco parceiros ativos | Parceiros com vendas, não apenas interessados |
| Dias 31–60 | Publicar casos reais e páginas/conteúdo com dúvidas recorrentes | Material autorizado e problemas observados em clientes |
| Dias 61–90 | Testar oferta profissional por volume | Pelo menos três parceiros com vendas e necessidades repetidas |
| Dias 61–90 | Expandir para uma segunda cidade ou tipo de evento | Canal inicial reproduzível sem depender de suporte excessivo |
| Dias 61–90 | Automatizar atribuição e acompanhamento | Processo manual validado e volume que justifique desenvolvimento |

Se os primeiros 100 contatos gerarem poucas respostas, rever a lista e a abordagem. Se houver demonstrações sem vendas, entrevistar quem não comprou. Se houver vendas sem uso, melhorar ativação. Se houver uso sem margem, rever preços, limites e custo de atendimento antes de escalar.

## 13. Checklist para começar agora

- [ ] Escolher uma cidade/região e manter casamentos como foco inicial.
- [ ] Conferir a oferta Standard e resolver promessas comerciais ambíguas.
- [ ] Criar uma demonstração identificada, acessível em outro celular.
- [ ] Gravar um vídeo: QR → câmera → foto → galeria.
- [ ] Preencher bio, links e ficha comercial.
- [ ] Listar 25 cerimonialistas/fornecedores com contexto real de abordagem.
- [ ] Enviar as primeiras cinco mensagens personalizadas.
- [ ] Publicar o primeiro vídeo com convite para testar.
- [ ] Registrar respostas e agendar as primeiras demonstrações.
- [ ] Reservar 20 minutos na sexta-feira para revisar vendas e próximos passos.

**A tarefa de hoje:** tornar a oferta clara, mostrar o produto funcionando e iniciar cinco conversas. O objetivo inicial é obter evidência de compra e entrega; o conteúdo deve ajudar a produzir essa evidência.

## 14. Bases e limites deste plano

O diagnóstico de produto foi feito a partir dos arquivos locais citados, além de `HeroSection.tsx`, `StatsSection.tsx` e `TestimonialsSection.tsx`. Não foi validado o ambiente de produção, a carteira de clientes, a disponibilidade de perfis sociais, o histórico de receita ou o custo real por evento. O documento não modifica preços, site ou funcionalidades e não envia mensagens nem publica campanhas.

As orientações gerais de criação vertical e anúncios para conversa foram verificadas em fontes oficiais, consultadas em 26/09/2026:

- [TikTok for Business — guia de criação de anúncios](https://ads.tiktok.com/business/en/guides/what-is-ad-creative-guide).
- [Meta Blueprint — anúncios que levam ao WhatsApp](https://www.facebookblueprint.com/student/path/253067-smb-ads-click-whatsapp-course).

Metas, nicho inicial, cadência, orçamento, comissão e critérios de pausa são recomendações específicas para experimentar no Lume, não benchmarks publicados por essas plataformas.
