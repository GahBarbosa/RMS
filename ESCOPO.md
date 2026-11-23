# Escopo do RMS

O RMS é um sistema de gestão para bares e restaurantes. Portaria, garçom, bar, cozinha e caixa trabalham sobre os mesmos clientes, comandas, atendimentos e pedidos, com interfaces e permissões adequadas a cada função.

Este é o documento central de escopo e acompanhamento do projeto. Consolida as funcionalidades do anexo de responsabilidades, as decisões posteriores e o andamento do desenvolvimento. Sempre que o escopo mudar, este arquivo deve ser atualizado. A presença de uma funcionalidade nas listas de requisitos não significa que ela já esteja pronta ou testada.

## Como acompanhar o desenvolvimento

- **Planejado:** incluído no escopo, ainda não implementado.
- **Em andamento:** desenvolvimento iniciado, com trabalho restante descrito.
- **Implementado:** comportamento presente no código; registrar separadamente a validação executada.
- **Parcial:** apenas parte do requisito foi atendida; explicitar a lacuna.
- **Adiado:** permanece como intenção, mas foi retirado da etapa atual por decisão explícita.
- **Removido:** deixou de fazer parte do escopo por decisão explícita; preservar a decisão no histórico.
- **A conferir:** ainda não houve revisão suficiente para determinar o estado.

Cada atualização deve informar o requisito afetado, o estado atual, o trabalho restante e a validação disponível. Mudanças de direção devem registrar data, comportamento anterior, nova decisão e motivo, quando conhecido. A descrição dos requisitos deve refletir a decisão vigente; o histórico preserva o caminho percorrido.

### Acompanhamento inicial — 19/11/2026

Este quadro resume a revisão já realizada na conversa e as alterações recentes. Não substitui um inventário completo de todos os requisitos. A documentação foi atualizada nesta data sem executar novamente os testes da aplicação.

| Funcionalidade | Estado | Trabalho restante / evidência disponível |
| --- | --- | --- |
| Comandas da portaria e recebimento no caixa | Implementado | Revisão anterior identificou abertura com cliente, consulta, pagamento parcial, fechamento e reativação. Validação integral do fluxo não foi refeita nesta atualização. |
| Agenda unificada de reservas, eventos e compromissos operacionais | Implementado | Reservas por mesas ou quantidade por ambiente, eventos por setores e indicação de início e término. Nove testes da agenda e verificações de tipos/lint passaram durante a implementação; validação visual completa permanece pendente. |
| Cadastro independente de clientes e fiado | Implementado | Cadastro na portaria com busca por nome/telefone e seleção ao abrir comanda. Encerramento no fiado sem pagamento ou após pagamento parcial, visão gerencial de saldo negativo, consumo por data e recebimentos posteriores. Migration aplicada; sete testes unitários específicos e um teste de integração de API/PostgreSQL executados, além de tipos/lint. Formulário conferido no navegador; fluxo visual financeiro completo ainda não exercitado. |
| Transferência de mesas pela portaria | Parcial | A API permite a operação; falta disponibilizá-la na interface da portaria. |
| Estados completos das mesas | Parcial | Livre e ocupada existem; faltam reservada, indisponível e aguardando limpeza. |
| Fila de espera e fluxo de chegada / liberação de reservas não utilizadas | Planejado | Implementar fila, chegada do cliente e liberação das reservas. |
| Integração entre reserva e atendimento real | Planejado | Vincular chegada, comandas e atribuição das mesas ao registro da reserva. |
| Turnos, sangria e suprimento do caixa | Planejado | Implementar abertura/fechamento do turno e movimentações de dinheiro. |
| Correções após pagamento, estornos e autorização de ajustes | Planejado | Implementar as operações e identificar quem autorizou cada ajuste. |
| Consulta de autoria de alterações de disponibilidade, reservas e clientes | Planejado | Disponibilizar a consulta de histórico de alterações; identificação de operadores em registros existentes não equivale a essa funcionalidade completa. |
| Painel unificado do gerente e persistência de layout por área | Implementado | `/operacao/gerente` reúne ferramentas existentes de caixa, portaria, clientes/fiado, equipe, estoque e produção, e atalhos do garçom. Áreas individuais continuam acessíveis. Janelas ativas, ordem de encaixe, formatos, dimensões, colunas e sidebar são salvos por funcionário/área no navegador; layout antigo de clientes é reaproveitado. Testes de armazenamento/migração, tipos e lint passaram. No navegador, foi verificada a fixação e restauração de janela em formato 2:1 após recarregar; configuração usada no teste foi restaurada. Ações financeiras e de produção não foram executadas nessa validação visual. |
| Estoque com área de trabalho e contagem diária | Implementado | Cadastro, saldos, entradas/saídas/perdas, contagem diária transacional, reposição, histórico e função STOCK; ferramentas também no gerente. Validação: 44 testes unitários da API, 1 integração API/PostgreSQL com fixtures revertidas, tsc web/API e lint dos arquivos afetados. Tela e ferramentas conferidas no navegador; formulários não exercitados por UI. |
| Demais requisitos deste documento | A conferir | Inventariar implementação e validação antes de atribuir estado individual. |

### Histórico de decisões

| Registro | Antes | Decisão vigente | Motivo |
| --- | --- | --- | --- |
| Consolidado em 19/11/2026; decidido anteriormente na conversa | O anexo atribuía à portaria o início do atendimento com mesa. | A portaria abre a comanda; o garçom escolhe a mesa no final do primeiro pedido. | Preservar o fluxo solicitado para lançamento de pedidos. |
| Consolidado em 19/11/2026; decidido anteriormente na conversa | Havia uma etapa de confirmação de entrega pelo garçom. | Não exigir confirmação de entrega no sistema. | Solicitação explícita de remoção dessa etapa. |
| Consolidado em 19/11/2026; decidido anteriormente na conversa | Calendário, reservas, agendamentos e eventos eram ações separadas. | Uma única ação de agenda; agendamentos são apresentados como compromissos operacionais. | Simplificar a área de trabalho e explicitar a finalidade interna do compromisso. |
| Consolidado em 19/11/2026; decidido anteriormente na conversa | Reservas vinculavam uma mesa por registro. | Selecionar mesas específicas ou quantidade por ambiente; eventos reservam setores. Quantidade manual somente quando não houver mesas específicas. | Atender grupos e eventos sem exigir atribuição antecipada dos números das mesas. |
| 19/11/2026 | Comandas só eram encerradas com saldo zerado e clientes eram dados avulsos da comanda. | Adicionar cadastro recorrente e encerramento explícito no fiado, com dívida e histórico por cliente na gestão. | Permitir saída sem pagamento ou com pagamento parcial sem perder o saldo devedor. |
| 19/11/2026 | A gestão de clientes tinha uma área exclusiva em `/operacao/clientes`. | Transformar em `/operacao/gerente`, reunindo ferramentas das áreas e permitindo layouts independentes ou um painel unificado, salvos no navegador. | Personalizar a operação do gerente sem obrigá-lo a alternar de telas. |
| 19/11/2026 | A rota antiga de clientes redirecionava para o painel do gerente. | Remover `/operacao/clientes`, sem manter rota de compatibilidade. | O endereço antigo não será utilizado. |
| 19/11/2026 | Estoque era uma tela única de cadastro e movimentações acessível ao gerente. | Adotar área de trabalho com cadastro, saldos, movimentos e contagem diária; acesso também ao operador de estoque. | Organizar as rotinas do estoque no mesmo padrão de interface. |
| 19/11/2026 | Escopo distribuído entre anexo, conversa e uma lista inicial no repositório. | Manter requisitos, andamento, pendências e mudanças de direção neste arquivo. | Adotar um método contínuo de acompanhamento do desenvolvimento. |

## Portaria — Recepção e controle do salão

Responsável pela chegada dos clientes, abertura de comandas e organização da ocupação do salão. Não recebe pagamentos. O fechamento comum exige saldo zerado; pode encerrar explicitamente no fiado uma comanda vinculada a cliente cadastrado, preservando o débito na conta do cliente.

### Funcionalidades

- Cadastrar e consultar clientes.
- Abrir comandas individuais com número, nome e telefone do cliente.
- Impedir duas comandas abertas simultaneamente com o mesmo número.
- Consultar comandas abertas e encerradas, incluindo busca de fechadas por número, nome ou telefone e visualização dos últimos dez fechamentos.
- Consultar o saldo e fechar comandas sem débito; encaminhar clientes com saldo devedor ao caixa.
- Reativar comandas até uma hora após o fechamento. Durante esse prazo, o número fica reservado; depois, pode ser utilizado em uma nova abertura.
- Visualizar o mapa ou a lista do salão, com mesas vazias e ocupadas agrupadas por ambiente e indicação das comandas de cada mesa.
- Consultar atendimentos ativos e suas associações entre mesas e comandas.
- Transferir clientes e seu atendimento entre mesas, preservando comandas e pedidos vinculados.
- Controlar a fila de espera, organizar a chegada dos clientes e liberar reservas não utilizadas.
- Registrar, consultar, editar e cancelar reservas, eventos e compromissos operacionais em uma única ação de agenda.
- Consultar quem alterou a disponibilidade, as reservas ou os dados de clientes.

### Agenda

- **Reserva:** registra cliente, telefone, quantidade de pessoas e período. Permite escolher mesas específicas, calculando a quantidade pela seleção, ou escolher apenas um ambiente e informar a quantidade de mesas, sem definir seus números naquele momento.
- **Evento:** registra o período e quais setores serão reservados integralmente.
- **Compromisso operacional:** atividade interna, como reunião da equipe, manutenção ou visita de fornecedor. Não reserva mesas nem ambientes para clientes.
- Exibir início e término dos registros, com datas quando o período atravessar dias diferentes.
- Verificar conflitos entre mesas específicas, capacidade reservada por ambiente e setores destinados a eventos.

### Mesas e início do atendimento

Os estados previstos são: livre, ocupada, reservada, indisponível e aguardando limpeza. A informação de reserva é derivada da agenda; a reserva continua sendo uma entidade independente da mesa.

A portaria abre a comanda. Conforme a decisão posterior ao anexo, a escolha da mesa ocorre no final da montagem do primeiro pedido pelo garçom. Uma comanda já vinculada a uma mesa deve preservar essa associação nos pedidos seguintes. A abertura da comanda não exige criar antecipadamente um atendimento com mesa atribuída.

Cada comanda pode estar em apenas uma mesa por vez. Mesas ocupadas podem receber outras comandas do mesmo grupo; a ocupação não deve impedir novos clientes daquela mesa de pedir. Comandas fechadas deixam de aparecer na ocupação ativa.

### Clientes recorrentes e fiado

- Cadastrar e consultar clientes por nome ou telefone na portaria e reutilizar seus dados ao abrir comandas.
- Permitir encerrar explicitamente no fiado uma comanda vinculada a cliente cadastrado, sem pagamento ou após pagamento parcial, preservando os recebimentos já registrados.
- Transferir somente o saldo pendente para a conta do cliente, liberando a ocupação da comanda sem declarar quitação financeira.
- Disponibilizar na gestão do gerente clientes e seus saldos negativos, com histórico de consumo, datas, comandas e pagamentos.
- Permitir registrar recebimentos posteriores da dívida, parciais ou integrais, com identificação do operador e prevenção de duplicidade.
- O fechamento comum continua exigindo quitação; a portaria não recebe pagamentos de comanda. O encerramento no fiado é uma operação separada, disponível à portaria, ao caixa e ao gerente, com confirmação explícita. O recebimento posterior da dívida fica na gestão do gerente.
- A reativação dentro de uma hora inicia um novo ciclo de consumo e preserva a dívida anterior no cadastro, sem apagá-la nem cobrá-la novamente.
- Cadastros usam telefone normalizado e único; comandas avulsas continuam permitidas, mas não podem ser encerradas no fiado. O vínculo com o cliente precisa ser escolhido na abertura; não há associação retroativa automática de comandas antigas.

## Garçom — Atendimento e lançamento de pedidos

Responsável pelo atendimento direto aos clientes, registro de pedidos e acompanhamento da produção. A interface deve priorizar celular, com poucas etapas e controles adequados ao toque.

### Funcionalidades

- Acessar rapidamente iniciar atendimento, mesas e comandas, e produtos em preparo.
- Selecionar ou digitar uma comanda já aberta na portaria, com opções rápidas de comandas abertas.
- Consultar mesas, comandas, consumo e estado dos pedidos.
- Consultar o catálogo por categorias.
- Selecionar variações, recipientes e modificadores, com uma opção inicial selecionada nos grupos obrigatórios.
- Definir quantidade de produtos, remover ingredientes e adicionar ingredientes com quantidade por produto.
- Incluir observações para a produção.
- Dividir financeiramente produtos entre comandas sem duplicar sua quantidade física.
- Agrupar produtos com configurações idênticas, preservando solicitante e divisão financeira.
- Confirmar e enviar pedidos para as estações de bar e cozinha.
- Registrar o garçom responsável pelo lançamento.
- Acrescentar pedidos a atendimentos existentes, preservando a mesa já atribuída.
- Selecionar a mesa ao finalizar a montagem de um atendimento ainda sem mesa.
- Transferir o atendimento entre mesas, atualizando a referência para os pedidos em produção.
- Acompanhar o preparo e receber indicação de itens prontos.
- Cancelar itens ainda na fila (`PENDING`), informando motivo. Após iniciar o preparo, o garçom não pode cancelar; validação no backend, inclusive em concorrência com o KDS. Regras financeiras de pagamentos e divisão entre comandas continuam válidas.
- Consultar, receber pagamento e fechar comandas pela mesa ou por consulta avulsa, sem navegação desnecessária.

A entrega física faz parte do serviço do garçom, mas não haverá uma etapa obrigatória de confirmação de entrega no sistema, conforme a decisão posterior ao anexo.

Decisão de 2026-11-20 — fila do garçom: substituir os cards por lista de itens pendentes ou em preparo, sem concluídos ou cancelados. Permitir cancelamento apenas em `PENDING`, com motivo e confirmação em AlertDialog, reaproveitando as regras financeiras do cancelamento do caixa. Caixa e gerente preservam suas permissões de cancelamento existentes. Estado: implementado. Validação executada: 48 testes unitários da API, integração API/PostgreSQL com cancelamento de item pendente, bloqueio de itens em preparo/prontos, exclusão de concluídos/cancelados da fila e registro do operador/motivo; tipagem web/API e lint dos arquivos alterados. Os fixtures foram revertidos. A lista e o diálogo não foram exercitados no navegador nesta tarefa. Sem migration, build ou reinício.

Decisão de 2026-11-20 — detalhes da mesa: adotar estética de nota/cupom no resumo de consumo, com fonte monoespaçada, separadores tracejados, comandas e dados dos clientes, valor da participação por item à direita e total de cada comanda. Manter as cores da paleta e ações de pagamento, fechamento e transferência; aplicar somente à página de detalhes da mesa. A apresentação é um resumo operacional, sem emissão fiscal. Estado: implementado. Validação executada: tipagem do frontend e lint da página; conferido no navegador com dados reais, fonte monoespaçada, separadores, valores por participação e totais alinhados. Não foram executadas ações financeiras ou transferência nesta validação. Sem build ou reinício.

Decisão de 2026-11-20 — painel inicial do garçom: alinhar `/operacao/garcom` à linguagem visual das áreas administrativas, sem sidebar. Usar paleta vigente, tipografia leve, ícones finos e cantos retos, com título na navbar e foco mobile: iniciar atendimento em destaque, mesas/comandas e fila de preparo como acessos rápidos e fechamento de comanda independente. Reutilizar a criação de draft existente, sem novas consultas ou indicadores artificiais. Estado: implementado. Validação executada: tipagem do frontend e lint da página; conferido no navegador o título na navbar, destaque de iniciar atendimento, atalhos e fechamento, sem sidebar. Regras responsivas para celular implementadas; não houve conferência em viewport mobile nesta tarefa. Não foram criados drafts ou executados pagamentos na validação. Sem build ou reinício.

Decisão de 2026-11-20 — cadastro da equipe: centralizar consulta/cadastro de funcionários e funções em `/operacao/gerente`, na ferramenta “Cadastro de equipe”, abrindo em modal ou fixada na área de trabalho. Reutilizar `ManageTeamPanel`/`TeamPanel` e o ID `team` para preservar layouts salvos. Remover o formulário e atalhos locais de cadastro duplicados em `/operacao`; manter a métrica de equipe e acesso ao painel do gerente na visão geral. Antes, o formulário também ficava na visão geral; mudança solicitada para concentrar a função na gestão. Estado: implementado. Validação executada: tipagem do frontend e lint dos dois arquivos alterados. Cadastro real não executado nesta tarefa; componentes, API e permissões existentes foram reutilizados. Sem build ou reinício.

## Produção — Apresentação dos KDS (cozinha e bar)

Decisão de 2026-11-19: substituir a grade de cards individuais por cards de lote (`Order`), identificados pela mesa. Comandas diferentes no mesmo envio pertencem ao mesmo card; um novo envio da mesma mesa gera outro card. Não agrupar apenas por mesa ou horário. Preservar comanda, quantidades e personalizações de cada item, sem alterar a divisão financeira.

Cozinha e bar usam um único layout responsivo e interativo, sem seletor KDS/tablet ou visual/interativo e sem leitura/gravação dessas preferências no navegador. Filtros de pedidos em produção, prontos e todos; tempo de espera por lote. O card inteiro controla o lote da estação: primeiro toque inicia os itens na fila, segundo toque conclui os itens. O visual do card distingue fila, preparando, parcialmente pronto e pronto. Segurar por 600 ms um card em preparo ou pronto abre seleção dos itens prontos, permitindo completar parte e devolver os demais ao preparo. F2 ou Shift+Enter abrem a mesma seleção pelo teclado. Itens mantêm suas quantidades agrupadas; esta etapa não divide unidades de um mesmo item. Atualizações do lote são atômicas e verificam os estados anteriores para detectar concorrência. Atualização automática a cada quatro segundos; falhas de consulta preservam a última fila carregada.

Estado: implementado. Validação executada: testes de agrupamento (mesmo lote, comandas diferentes, novo lote da mesma mesa e ausência de identidade), 44 testes unitários da API, tipagem web/API e lint dos arquivos alterados. Conferido no navegador o card real da cozinha com mesa, lote, comanda, personalização e ações individuais. Os modos e filtros estão implementados; alternância, persistência após recarregar e ações de produção não foram exercitadas no navegador nesta tarefa. Sem build ou reinício de servidor.

Decisão de 2026-11-20: antes, início e conclusão por botões individuais; agora, toque no card inteiro e seleção parcial por clique prolongado, conforme solicitação para agilizar operação em tablet. Implementado. Validação executada: regras de estado agregado, primeiro/segundo toque e seleção parcial no frontend; 48 testes unitários da API; integração API/PostgreSQL com início, conclusão, reabertura parcial, isolamento entre estações/lotes, conflito e rollback após falha na segunda atualização. Tipagem web/API e lint dos arquivos afetados passaram. No navegador, foi conferido o card com papel de controle e sem botões internos; a sessão expirou durante a conferência, impedindo validar a pressão prolongada e o salvamento por UI. Não houve build, migration ou reinício nesta alteração.

Decisão de 2026-11-20: removidos os modos visual/interativo e KDS/tablet, seus seletores, estilos específicos, assinaturas de eventos e armazenamento de preferências. Antes eram selecionáveis por estação; agora o layout é único, responsivo e interativo, por solicitação do usuário. Implementado: seletores, estados, eventos e persistência de modos removidos, assim como os estilos exclusivos de cada modo e controles individuais obsoletos. Validação executada: tipagem do frontend, lint dos componentes afetados e testes das regras de produção. Interface não exercitada novamente no navegador nesta simplificação.

Decisão de 2026-11-20 — avisos e informações do KDS: implementar sons distintos de pedido novo e cancelamento, com botão de silenciar e preferência por estação no navegador. O primeiro carregamento é silencioso; consultas repetidas e mudanças de preparo não repetem alertas. O navegador exige interação para liberar áudio; o botão indica quando precisa ser ativado. Cancelados ficam visíveis por uma hora, em faixa vermelha com texto, horário e motivo, e não participam de ações ou contagem de produção. Exibir última consulta bem-sucedida junto ao refresh, foto atual do catálogo à direita do produto e horário de conclusão de cada item. Manter horário de envio no cabeçalho do lote; remover nome da estação e horário de envio repetidos em cada item. Estado: implementado. Validação executada: testes de detecção de pedido/cancelamento sem repetição e de exclusão dos cancelados das ações; integração API/PostgreSQL com imagem, horário de conclusão, cancelamento recente, expiração após uma hora e proteção contra alteração de cancelados; tipagem web/API e lint dos arquivos afetados. No navegador, conferidos horário atualizado junto ao refresh e botão de som ativando, silenciando e reativando; a fila estava vazia, portanto faixa/imagem/horário dos itens não foram conferidos visualmente e os sons de eventos não foram ouvidos nesta validação. Sem migration, build ou reinício de servidor.

## Bar — Produção de bebidas (KDS)

Responsável por preparar bebidas e os demais produtos destinados à estação do bar. O painel deve destacar o que produzir e suas instruções, com leitura à distância e interação por toque em tablet.

### Funcionalidades

- Receber automaticamente os itens destinados à estação.
- Exibir pedidos pendentes com mesa, comanda e identificação do pedido.
- Mostrar quantidades, variações, recipientes, ingredientes adicionados ou removidos e observações.
- Exibir o tempo de espera e indicar prioridades.
- Controlar os estados pendente, preparando e pronto.
- Iniciar/concluir o lote da estação pelo card, sem alterar outros pedidos ou estações; permitir conclusão parcial por seleção de itens.
- Segurar o card em preparo ou concluído para selecionar/corrigir os itens prontos.
- Avisar o garçom quando um item estiver pronto.
- Consultar o histórico de itens produzidos.

## Cozinha — Produção de alimentos (KDS)

Responsável por organizar e executar a preparação de alimentos. Utiliza o mesmo conceito de produção do bar, com interface para tablet e possibilidade de estações como chapa, fritadeira, forno e montagem.

### Funcionalidades

- Receber automaticamente os itens destinados à cozinha.
- Exibir pedidos pendentes, produtos, quantidades, personalizações e observações.
- Identificar mesa, comanda, pedido e itens pertencentes ao mesmo atendimento.
- Controlar tempos de espera e preparo, destacando itens atrasados.
- Ordenar itens por horário e prioridade.
- Organizar a produção por estação.
- Controlar os estados pendente, preparando e pronto.
- Iniciar/concluir o lote pelo card e permitir selecionar itens parcialmente prontos por clique prolongado.
- Comunicar indisponibilidade ou problemas de produção.
- Avisar o garçom quando um item estiver pronto.
- Consultar histórico e indicadores de produção.

## Caixa — Recebimentos e controle financeiro

Responsável por conferir o consumo, registrar recebimentos e encerrar comandas quitadas ou transferir explicitamente o saldo restante para o fiado de um cliente cadastrado. O controle de turno complementa o recebimento por comanda com a conferência da movimentação financeira do operador.

### Funcionalidades

- Consultar comandas abertas, cliente, mesa, produtos, valores e saldo devedor.
- Registrar pagamentos em dinheiro, Pix, débito e crédito.
- Permitir pagamentos parciais e combinação de métodos; fechar a comanda somente após a quitação integral.
- Consultar comandas fechadas por número, nome ou telefone e exibir os últimos dez fechamentos sem exigir busca.
- Consultar detalhes de fechamentos e reativar comandas dentro do prazo de uma hora.
- Consultar o garçom responsável pelo lançamento de um produto.
- Cancelar itens com motivo e confirmação, respeitando os pagamentos e as comandas participantes.
- Ativar e desativar produtos e ingredientes; a indisponibilidade de um insumo deve bloquear a venda dos produtos vinculados.
- Abrir e fechar turnos do caixa.
- Registrar retiradas e entradas de dinheiro (sangria e suprimento).
- Corrigir cobranças e tratar cancelamentos após pagamento, incluindo estornos.
- Controlar ajustes e identificar quem autorizou cada alteração.

O registro de um método de pagamento não implica integração com banco ou maquininha. O controle de disponibilidade de ingredientes não substitui o controle quantitativo de estoque.

## Estoque — Saldos e movimentações

Responsável por cadastrar os itens armazenados (insumos e produtos físicos), conferir quantidades e registrar entradas e saídas. O cadastro de um item de estoque é separado do produto vendido no cardápio; o vínculo automático entre os dois ainda não faz parte desta etapa.

### Etapa atual

- Usar a mesma área de trabalho personalizável das demais áreas, com ferramentas em modal ou fixadas e configuração salva no navegador.
- Cadastrar produtos/insumos de estoque com nome, unidade de controle e estoque mínimo.
- Consultar saldos e destacar itens zerados ou no mínimo/abaixo dele.
- Registrar entradas e saídas com quantidade, motivo, data e operador; saídas podem identificar perdas e desperdícios no motivo.
- Lançar a contagem diária como saldo físico atual: comparar com o saldo do sistema e registrar a diferença como ajuste, sem somar a contagem ao saldo anterior.
- Guardar saldo anterior, saldo contado, diferença, data e responsável; impedir lançamentos duplicados do mesmo item no mesmo dia e alterações com saldo desatualizado.
- Consultar o histórico recente de movimentações e contagens.
- Permitir acesso ao operador de estoque e ao gerente. Disponibilizar as mesmas ferramentas no painel unificado do gerente.
- Trabalhar com quantidades inteiras na unidade cadastrada: usar g/ml quando for necessário registrar frações de kg/l.

A contagem aceita apenas a data atual de São Paulo e um lançamento por item/dia. Correções posteriores usam movimentações justificadas. A consulta carrega as 10 movimentações e 10 contagens mais recentes de cada item; não substitui um relatório completo. A migration `20261119030000_stock_daily_count` foi aplicada e conferida sem migrations pendentes. Não houve build nem reinício do servidor nesta tarefa.

### Sugestões para avaliar — ainda não aprovadas como funcionalidades

Compras e recebimento com fornecedores; lotes e validade; transferências entre depósitos; ficha técnica e baixa automática por venda; custo de estoque e valorização; pedidos internos de reposição. Estas sugestões não devem ser implementadas automaticamente sem uma definição posterior de escopo.

## Integração entre as áreas

1. A portaria identifica o cliente e abre sua comanda.
2. O garçom registra produtos e personalizações, associa a mesa no primeiro atendimento e confirma o pedido.
3. O sistema encaminha os itens às estações responsáveis do bar e da cozinha.
4. A produção atualiza o estado dos itens e sinaliza quando estiverem prontos.
5. O garçom acompanha e realiza a entrega, sem confirmação obrigatória no sistema.
6. O caixa ou o garçom registra os pagamentos e fecha a comanda quitada. A portaria pode encerrar comandas sem débito. Portaria, caixa e gerente também podem encerrar explicitamente no fiado as comandas vinculadas a cliente cadastrado; o saldo continua devedor na gestão do cliente.

As áreas compartilham os mesmos dados. Transferências, cancelamentos, pagamentos e fechamentos devem preservar os vínculos e evitar duplicações de pedidos, quantidades e cobranças.

## Conceitos do domínio

| Conceito | Responsabilidade |
| --- | --- |
| Mesa (`Table`) | Espaço físico, vinculado a um ambiente ou setor. |
| Atendimento (`ServiceSession`) | Atendimento de uma mesa, que pode reunir várias comandas. |
| Comanda (`Tab`) | Identificação individual do cliente e de sua participação no consumo. |
| Pedido (`Order`) | Lote confirmado e encaminhado para produção. |
| Item (`OrderItem`) | Grupo de produtos com a mesma configuração e quantidade física. |
| Participação financeira | Parcela de um item atribuída a cada comanda, sem duplicar o produto. |
| Reserva | Planejamento de ocupação por período, separado da ocupação atual da mesa. |

## Painel do gerente e áreas de trabalho

- Disponibilizar `/operacao/gerente` como painel unificado do gerente, substituindo a antiga tela exclusiva `/operacao/clientes`. A rota antiga foi removida, sem redirecionamento, por decisão posterior do usuário.
- Reunir ferramentas de caixa, portaria, clientes/fiado, estoque, produção e equipe no menu do gerente, com uso rápido em modal ou fixação na área de trabalho.
- Permitir acessar as áreas individuais e configurar cada uma separadamente, ou concentrar as ferramentas no painel do gerente.
- Salvar no navegador, por funcionário e por área, quais janelas estão ativas, sua ordem/posição na grade, formatos, dimensões e preferências de colunas, tamanhos e sidebar.
- Preservar as dimensões das outras janelas ao adicionar, remover, reordenar ou alterar o formato de uma delas. A posição corresponde à ordem de encaixe na grade, sem posicionamento livre por coordenadas.

## Organização e acesso

Os módulos abaixo representam responsabilidades do domínio, sem exigir a criação imediata de novas pastas ou serviços.

| Módulo | Responsabilidade |
| --- | --- |
| `reception` | Recepção, fila, reservas, eventos e compromissos operacionais. |
| `tables` | Mesas, ambientes e ocupação. |
| `service-sessions` | Atendimentos ativos e vínculos com mesas. |
| `tabs` | Abertura, consulta, encerramento e reativação de comandas. |
| `orders` | Pedidos, itens, personalizações e divisão financeira. |
| `catalog` | Produtos, ingredientes, variações, recipientes e modificadores. |
| `production` | Estações, itens de produção, estados e histórico do KDS. |
| `checkout` | Pagamentos, turnos, movimentações, ajustes e estornos. |
| `identity` | Cadastro de funcionários, login, funções e permissões. |

Bar e cozinha são estações de um mesmo domínio de produção. Cada produto possui uma estação de destino configurável; a confirmação do pedido direciona seus itens para as estações correspondentes. Isso permite ampliar as estações sem criar microsserviços para cada uma.

Funções operacionais e permissões são conceitos distintos. Um funcionário pode exercer mais de uma função; o gerente pode acessar todas as áreas. Funcionários com apenas uma função devem entrar diretamente em sua área, sem exibir opções de outras operações.

Portaria e caixa utilizam uma área de trabalho personalizável: ações na sidebar, acesso rápido em modal ou fixação de janelas, ordenação por arraste e formatos ajustáveis. O layout do garçom e dos KDS prioriza as necessidades específicas da operação. As cores seguem a paleta escolhida pelo usuário.


## Auditoria dos testes — 20/11/2026

- API: executados 48 testes unitários em 11 arquivos, todos aprovados. Cobertura V8 medida sobre `src/**/*.ts`, excluindo cliente Prisma gerado e arquivos de testes, sem incluir a execução das integrações: funções 37,56% (77/205), linhas 48,52% (312/643), instruções 48,26% e ramificações 50,53%. Relatório local em `apps/api/coverage/coverage-summary.json`. Não interpretar percentual como garantia de todos os cenários de negócio.
- Frontend: 13 arquivos aprovados pelo comando `pnpm --filter web test`, contendo 38 casos declarados de regras de pedidos, configuração de produtos, draft, pagamentos, produção, feedback, paletas e layout. O runner reporta aprovação por arquivo. Não há percentual de cobertura do frontend configurado nesta auditoria.
- Integrações HTTP/PostgreSQL: sete arquivos `*.e2e-spec.ts`, nove casos declarados no total, incluindo o smoke test `/`. Domínios: atendimentos, disponibilidade, histórico do caixa, clientes/fiado, estoque e produção/cancelamento do garçom. Seis arquivos dependem de `TEST_DATABASE_URL` ou flags `RMS_*_DB_TEST=1`; sem isso são ignorados. Não foram reexecutados todos nesta auditoria; execuções anteriores estão documentadas nas respectivas entregas.
- Não existe suíte E2E automatizada de navegador (Playwright/Cypress) no repositório. Conferências manuais no navegador não equivalem a testes automatizados. Os testes de toque/teclado/sons atuais verificam regras e detecção de eventos, não gestos reais, áudio audível ou renderização dos componentes.
- Lacunas principais: login/senhas/sessões e cadastro de funcionários, transferência de mesas, cobertura unitária do serviço de atendimentos e de todos os caminhos de preços, formulários e fluxos completos pela UI. Não há limites mínimos de cobertura configurados no Vitest. Lacunas registradas para acompanhamento, sem nova implementação aprovada nesta auditoria.


### Ampliação dos testes do backend — 20/11/2026

Solicitado aumentar a cobertura. Priorizar autenticação, senhas, cadastro da equipe, preços e rateio, confirmação/idempotência de atendimentos, transferência de mesas e operações de produção/estoque. Testar comportamentos e falhas de negócio com mocks de persistência nos unitários, sem substituir os testes reais de banco já existentes. Padronizar a configuração de cobertura para incluir todo o código próprio de `src`, excluindo Prisma gerado e os testes; gerar resumo e relatório HTML com `pnpm --filter api test:cov`. Estado: implementado. Foram adicionados 76 testes em seis arquivos (identidade, senhas, preços, serviço de atendimentos, catálogo/transferência e operações), mais fixture de catálogo reutilizada pelos testes. A suíte passou de 48 testes/11 arquivos para 124 testes/17 arquivos, todos aprovados. Cobertura V8 com o mesmo universo de 205 funções e 643 linhas: funções 69,75% (143/205), linhas 80,71% (519/643), instruções 77,66% e ramificações 76,24%. Antes: funções 37,56%, linhas 48,52%, instruções 48,26% e ramificações 50,53%.

Validação executada: `pnpm --filter api test:cov`, `tsc --noEmit` da API e oxlint com análise de tipos dos arquivos adicionados/configuração, sem erros ou avisos. Relatório HTML em `apps/api/coverage/index.html`; resumo JSON em `apps/api/coverage/coverage-summary.json`. Nenhuma alteração em código de produção, banco, migration, servidor ou frontend. Integrações/E2E não foram reexecutadas, pois esta tarefa acrescentou testes unitários e configuração de cobertura.

Cobertura de funções dos arquivos priorizados após a ampliação: IdentityService, passwords, pricing e ServiceSessionsService 100%; CatalogController 90%; OperationsController 60%. São percentuais de funções exercitadas, sem garantia de todos os cenários possíveis. Permanecem lacunas nos controllers de autenticação/agenda, em parte das operações e clientes e em testes HTTP reais de login; a suíte de navegador continua ausente. A auditoria anterior acima permanece como registro histórico.

### Segunda ampliação dos testes do backend — 20/11/2026

Solicitado ampliar novamente a cobertura. Adicionar testes de consulta/cadastro e histórico financeiro de clientes, disponibilidade de produtos/ingredientes, lotes por estação e abertura de comandas com cliente recorrente. Incluir testes HTTP em `apps/api/test/http`, com aplicação Nest, validação e guards reais, IdentityService/scrypt reais e persistência em memória: login, cookies, expiração/logout, cadastro de equipe, autorização de lançamentos e agenda. Esses testes HTTP não são integração PostgreSQL nem E2E de navegador. Estado: implementado. Foram acrescentados 52 testes em quatro arquivos. Total: 176 testes aprovados em 21 arquivos, sendo 156 unitários e 20 HTTP com persistência em memória. Com a mesma base de 205 funções/643 linhas usada na rodada anterior, a cobertura passou de funções 69,75% para 93,65% (192/205), linhas 80,71% para 94,71% (609/643), instruções 77,66% para 92,68% e ramificações 76,24% para 86,52%.

Validação executada: `pnpm --filter api test:cov`, tipagem da API e oxlint com análise de tipos nos quatro arquivos novos, sem erros/avisos. Relatórios atualizados em `apps/api/coverage/index.html` e `coverage-summary.json`. Os testes HTTP abrem portas locais temporárias e precisam de permissão de rede local no ambiente restrito do agente, mas não dependem de PostgreSQL ou flags para rodar. Integrações PostgreSQL e navegador não foram executadas nesta rodada. Nenhum código de produção, schema, banco ou servidor de desenvolvimento foi alterado.

Lacunas remanescentes incluem alguns caminhos do caixa, conflitos/alternativas da agenda, catálogo/operações e inicialização/conexão real do Prisma. Cobertura alta não substitui testes de fluxos completos em navegador nem garante todas as condições de concorrência em PostgreSQL.


### Organização dos commits — 23/11/2026

Consolidar o trabalho acumulado desde o primeiro commit em alterações de configuração/dependências, backend, frontend e documentação. Retirar o cache incremental `tsconfig.build.tsbuildinfo` do versionamento e ignorar caches TypeScript, mantendo código gerado do Prisma, ambientes locais e relatórios de cobertura fora do Git. Validação desta organização: revisão de status/diff, `git diff --check` e inspeção dos arquivos a adicionar; não houve nova execução de testes, build ou reinício nesta tarefa. Os resultados de testes executados nas etapas anteriores permanecem registrados acima. Commits locais, sem publicação/push.
