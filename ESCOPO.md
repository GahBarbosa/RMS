# Escopo do RMS

O RMS é um sistema de gestão para bares e restaurantes. Portaria, garçom, bar, cozinha e caixa trabalham sobre os mesmos clientes, comandas, atendimentos e pedidos, com interfaces e permissões adequadas a cada função.

Este é o documento central de escopo e acompanhamento do projeto. Consolida as funcionalidades do anexo de responsabilidades, as decisões posteriores e o andamento do desenvolvimento. Sempre que o escopo mudar, este arquivo deve ser atualizado. A presença de uma funcionalidade nas listas de requisitos não significa que ela já esteja pronta ou testada.

## Arquitetura vigente da demonstração — 01/12/2026

**Implementado:** a demonstração pública em hosts `*.vercel.app` funciona no frontend com dados fictícios em `localStorage`. O perfil selecionado fica em `sessionStorage`, independente por aba. A operação local continua com NestJS, Prisma e PostgreSQL do Docker, com login por senha. SQLite, geração de cliente demonstrativo e endpoints demonstrativos do backend foram removidos. Não há variável de ambiente selecionando modo demo nem fallback automático quando PostgreSQL falha. Para conferir a demo local explicitamente, abrir `/login?demo=1` em uma aba separada.

Somente o serviço `web` é publicado pelo `vercel.json`. Dados da demo são compartilhados entre abas da mesma origem, mas não entre navegadores/dispositivos; não constituem autenticação ou armazenamento operacional seguro. A faixa persistente sinaliza a demonstração e permite restaurar os fixtures sem alterar PostgreSQL nem preferências de layout/paleta. Limpar o armazenamento do navegador apaga as alterações. Domínios personalizados não são classificados automaticamente como demo.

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
| Estados completos das mesas | Parcial | Disponível, ocupada e aguardando limpeza implementadas (atualizado em 30/11/2026); faltam reservada e indisponível. |
| Fila de espera e fluxo de chegada / liberação de reservas não utilizadas | Planejado | Implementar fila, chegada do cliente e liberação das reservas. |
| Integração entre reserva e atendimento real | Planejado | Vincular chegada, comandas e atribuição das mesas ao registro da reserva. |
| Turnos, sangria e suprimento do caixa | Implementado | Abertura obrigatória com dupla conferência, persistência por operador, recebimentos vinculados, sangria/suprimento e fechamento com diferença justificada. Migration aplicada; 195 testes da suíte API e duas integrações PostgreSQL aprovadas; tipagem/lint web e API e testes web aprovados. Conferência visual dos campos de abertura executada, sem registrar turno fictício na operação real. |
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

### Clientes recorrentes e contas a receber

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


### Disponibilidade e redimensionamento da área de trabalho — 23/11/2026

Solicitado separar visualmente produtos e ingredientes ativos/inativos no caixa e corrigir a rigidez das janelas. Grupos usam o estado cadastral `active`; produto ativo bloqueado por ingrediente continua no grupo ativo, identificado explicitamente como “Bloqueado por insumo”. Cada grupo exibe título, contagem e resultado da busca.

Decisão anterior: cada janela tinha resizers percentuais dentro de uma célula fixa de 320 px, limitando seu crescimento. Nova decisão: arraste altera dimensões reais, sem teto artificial de altura; largura pode ocupar outras colunas até a área útil, reorganizando as janelas sem sobreposição. Preservar ordem, formatos, dimensões de outras janelas e preferências salvas; ler tamanhos percentuais antigos e salvar novos tamanhos em pixels. Manter formatos pelo ícone. No modo independente, manipular uma janela por vez; no uniforme, as bordas alteram o tamanho comum de todas, preservando os tamanhos independentes. Manipular bordas por ponteiro/toque ou setas do teclado. Em telas estreitas, adaptar a uma coluna sem sobrescrever a configuração de desktop. Estado: implementado. Foram acrescentados testes de geometria sem sobreposição/limite artificial de altura, compatibilidade com percentuais antigos, formatos, adaptação de tela, modo uniforme e armazenamento de dimensões reais. Validação executada: 14 arquivos de testes do frontend aprovados, tipagem web e lint dos arquivos afetados. No navegador: grupos ativos/inativos e produto ativo bloqueado por insumo conferidos com dados reais; arraste de altura de 320 para 661 px e restauração após reload; largura de 797 para 1164 px; reordenação de Produtos pelo cabeçalho; resize uniforme pelo teclado de 460 para 470 px em todas as janelas. Ordem, tamanhos visuais e modo uniforme usados antes da conferência foram restaurados. Não houve alteração de disponibilidade, pagamento, build ou reinício. As bordas agora ajustam a geometria externa da grade; os resizers percentuais internos que apenas comprimiam a janela foram removidos.


Decisão de 23/11/2026 — grupos recolhíveis de disponibilidade: transformar Ativos/Inativos de produtos e ingredientes em acordeões nativos, mantendo aparência e contagens. Ativos inicia aberto e Inativos fechado; abrir um grupo recolhe o outro apenas naquela lista, sem afetar outra janela/modal. A navegação funciona por teclado e toque, sem novas dependências. Estado: implementado. Validação executada: tipagem do frontend e lint do componente; no navegador, abrir Inativos de ingredientes recolheu Ativos e mostrou Alecrim/Bacon sem alterar a disponibilidade. Não houve nova execução da suíte de testes, build ou reinício para esta mudança de apresentação.


Decisão de 23/11/2026 — disponibilidade: substituir os textos Ativar/Desativar por ícones Power/PowerOff, com tooltip, rótulo acessível e área de toque de 44 px, mantendo ações e bloqueio durante atualização. Estado: implementado. Validação executada: tipagem do frontend e lint do componente, sem erros. Não houve teste de interação no navegador nesta mudança de ícones.


Decisão de 23/11/2026 — importância das falhas nos toasts: antes, toda falha permanecia até dispensa manual; agora, falhas normais desaparecem em 3 segundos e importantes permanecem com botão de fechar. Classificação por contexto da operação/HTTP, nunca por palavras na mensagem: falhas de gravação/pagamento/envio e draft, sessão expirada (401 fora do login) e falhas do servidor (5xx) são importantes. Falhas de consultas comuns e credenciais inválidas no login são normais. Permitir classificação explícita pelo chamador para exceções. Sucessos mantêm duração atual. Interpretação da solicitação: “3” significa três segundos para mensagens não importantes. Estado: implementado. Validação executada: testes da política e do adaptador Sonner (incluindo duração de 3 s, persistência dos importantes e ID estável para repetição), suíte frontend com 14 arquivos aprovados, tipagem web e lint dos arquivos afetados. O método HTTP/status passou a ser informado pelos clientes de API. Tempo real de exibição não foi conferido no navegador nesta tarefa.


### Etapa 1 do caixa — 24/11/2026

Implementar abertura antes de acessar `/operacao/caixa`. Um turno aberto por funcionário; login/logout não abre nem fecha o turno automaticamente. Informar dinheiro físico contado e repetir o valor, inclusive zero; confirmar apenas se ambos coincidirem. Não inventar saldo esperado de períodos sem histórico. Gerente pode acessar seu painel sem turno, mas precisa abrir um para receber pagamentos; demais áreas do gerente continuam disponíveis.

Completar turno com sangria, suprimento, saldo esperado e encerramento por contagem. Saldo esperado de dinheiro = abertura + recebimentos CASH vinculados (incluindo dívidas) + suprimentos − sangrias. Pix/cartões aparecem separados, sem compor dinheiro físico. Diferença no fechamento exige justificativa. Somente dono do turno movimenta/fecha; gerente opera o próprio turno nesta etapa, sem fechamento de turno alheio. Pagamentos anteriores permanecem sem vínculo retroativo. Garçom sem função de caixa mantém recebimento existente fora de turno; repasse físico desses valores ao caixa não é automático. Fechamentos sem débito/fiado da portaria continuam sem exigir turno, pois não recebem dinheiro.

Persistir valores em centavos, autoria e histórico. Prevenir duplicação por requestId e dois turnos abertos do mesmo operador com índice único parcial; validar alterações em transações serializáveis. Recebimento, movimento e encerramento devem detectar conflito com turno fechado/alterado. Interface mantém a área de trabalho e oferece ferramenta de turno no gerente e caixa. Estado: implementado. Migration `20261124000000_cash_shifts` aplicada no PostgreSQL local e Prisma regenerado. Endpoints: GET `/cash-shifts/current`, POST `/cash-shifts`, POST `/cash-shifts/:id/movements` e POST `/cash-shifts/:id/close`. Ferramenta “Turno do caixa” disponível na sidebar do caixa e gerente, em modal ou fixada; gate de abertura cobre `/operacao/caixa` e subrotas. O gerente permanece acessível sem turno, com gate nos widgets financeiros. A árvore da página permanece montada e oculta durante a conferência, para não impedir validação de navegação do Next; a API protege gravação de novos pagamentos e o modal financeiro fica fechado sem turno. Aviso de segmento não renderizado identificado durante validação e corrigido, sem desabilitar a validação instantânea.

Validação executada: 195 testes da suíte backend (unitários/HTTP em memória) aprovados, cobertura de funções 92,20% e linhas 94,38% sobre o código atual; integração real API/PostgreSQL de abertura, conferência, idempotência, índice único de turno aberto, pagamentos vinculados, separação de cartões/dinheiro, sangria/suprimento, posse do turno, saldo desatualizado, fechamento com diferença, retomada de resposta perdida e nova abertura; regressão de clientes/fiado confirmando vínculo dos recebimentos ao turno. Os dois testes de integração passaram e todos os fixtures foram revertidos. Testes frontend em 14 arquivos aprovados e teste de mensagens de turno executado após sua inclusão; tsc e lint web/API aprovados sem avisos nos arquivos afetados. No navegador: entrada no caixa bloqueada pela abertura, divergência dos valores bloqueia botão, valores iguais liberam botão; formulário limpo ao terminar, sem registrar abertura fictícia. Fluxo completo de pagamento/fechamento pela UI não foi executado. Não houve build, publicação ou reinício manual dos servidores.

Limites da etapa original (decisão de gavetas substituída em 24/11/2026, conforme seção abaixo): turno por funcionário, inicialmente sem cadastro de gavetas/terminais físicos. Aprovação de diferença por outro gerente e consolidação entre operadores permanecem pendentes. Não há repasse automático de dinheiro recebido pelo garçom sem função de caixa. Histórico inicial limita consulta aos cinco últimos fechamentos e vinte movimentos recentes, enquanto o saldo usa todos os registros do turno. Correções/estornos após pagamento e autorizações permanecem no escopo planejado.


### Gavetas físicas e ajustes gerenciais — 24/11/2026

Nova decisão substitui turno somente por funcionário: cada abertura escolhe uma gaveta física ativa e livre. Manter um turno aberto por operador e garantir também um turno aberto por gaveta, com índice único parcial no PostgreSQL. A gaveta permanece ocupada após logout e é liberada no fechamento. O saldo contado/confirmado na abertura deve corresponder ao saldo registrado da gaveta; divergências são tratadas pelo gerente antes de abrir.

O gerente cadastra gavetas e saldo inicial, consulta ocupação, ajusta saldo e corrige sangrias de turnos abertos de qualquer operador. Alterações exigem motivo, autoria, requestId e conferência dos valores anteriores; correções são registros compensatórios imutáveis, preservando a sangria original e o histórico. Não reescrever fechamentos anteriores nem transferir operadores de gaveta durante um turno. Ao fechar, o dinheiro contado passa a ser o saldo disponível da gaveta para a próxima abertura. Em gaveta ocupada, mostrar saldo calculado do turno (recebimentos/movimentos/ajustes); em gaveta livre, saldo armazenado.

Migração preserva turnos antigos com gaveta nula; oferecer vínculo explícito do turno legado a uma gaveta livre com saldo compatível antes de novos pagamentos, sem inventar gavetas físicas ou descartar recebimentos. Ferramenta “Gavetas de caixa” no gerente, sem exigir turno do gerente para supervisionar. Estado: implementado. Migration `20261124010000_cash_drawers` aplicada no PostgreSQL local; Prisma regenerado. Endpoints gerenciais GET/POST `/cash-drawers`, POST `/cash-drawers/:id/balance` e POST `/cash-drawers/:id/withdrawals/:movementId/correct`; vínculo legado POST `/cash-shifts/:id/drawer`. Abertura exige `drawerId`. Cadastro manual de gavetas, sem criar automaticamente equipamentos físicos fictícios. Correções de sangria têm revisão sequencial e preservam o valor original. A interface mostra as vinte movimentações recentes e vinte ajustes recentes, enquanto o cálculo considera todo o histórico. Ajustes de saldo e correções ficam disponíveis exclusivamente para MANAGER; recebimentos do caixa/gerente exigem turno vinculado a gaveta.

Validação executada nesta alteração: 207 testes backend em 23 arquivos aprovados; integração real API/PostgreSQL de bloqueio de gaveta ocupada, índices únicos por funcionário/gaveta, turnos simultaneamente abertos em gavetas distintas, cadastro gerencial idempotente, consulta de ocupação, correção de sangria duas vezes com preservação do original, ajuste de saldo em turno alheio, rejeição de saldo desatualizado, proteção de acesso, pagamentos, fechamento/liberação e nova abertura com saldo contado. Regressão de fiado aprovada; os dois testes de integração reverteram todos os fixtures. Testes unitários incluem vínculo de turno legado, saldo compensatório, idempotência, negativa de correção após fechamento e insuficiência de saldo. Os 14 arquivos de testes frontend passaram; TypeScript API/web, ESLint dos componentes envolvidos, Oxlint com tipos dos arquivos de gaveta/turno e integração e `git diff --check` passaram. A execução inicial da suíte HTTP no sandbox encontrou EPERM ao abrir porta local; repetida com permissão, passou. O fluxo novo de gavetas não foi validado no navegador; não houve teste de disputa HTTP verdadeiramente paralela, embora o índice único físico tenha sido exercitado diretamente no PostgreSQL. Sem build ou reinício manual dos servidores.


### Conferência cega e fonte do saldo na abertura — 24/11/2026

Decisão anterior: vínculo legado exigia simultaneamente o esperado calculado do turno e o saldo registrado da gaveta, mostrando ambos ao operador. Nova decisão: abertura e vínculo usam exclusivamente o saldo cadastrado da gaveta livre, validado pelo backend, sem informar o valor esperado ao operador antes da conferência. Motivo: foi constatado um turno legado com abertura de R$ 164 + suprimento de R$ 100 (R$ 264), enquanto a gaveta Caixa 1 tinha R$ 100 registrados; a dupla exigência impedia o vínculo.

Estado: implementado. Operador escolhe gaveta, conta e confirma o dinheiro; frontend valida apenas entrada e repetição, sem comparar com saldo esperado. API compara a contagem com a gaveta na transação e não revela o valor na mensagem de divergência. GET `/cash-shifts/current` retorna somente identificação/ocupação das gavetas, sem seus saldos; antes da abertura/vínculo não retorna resumo financeiro nem últimos fechamentos. O ID do turno legado vem em `pendingShiftId`. O vínculo legado recebe `openingInCents` e `confirmationInCents`; registra conciliação automática BALANCE com saldo anterior, saldo da gaveta, diferença, motivo e operador, incluindo registro de delta zero para idempotência. Não altera abertura, suprimentos ou recebimentos antigos; o esperado calculado após vínculo coincide com a gaveta e evolui pelos movimentos do turno. Gerente mantém acesso aos saldos em sua ferramenta. A consulta de diagnóstico foi somente leitura: nenhum saldo operacional foi alterado nesta tarefa. A conciliação ocorre apenas quando o operador confirma uma contagem válida e vincula a gaveta.

Validação executada: 209 testes backend em 23 arquivos aprovados; após os ajustes finais do serviço, 33 testes específicos de gavetas/turnos novamente aprovados. Duas integrações API/PostgreSQL passaram com rollback dos fixtures, incluindo R$ 264 versus R$ 100, ocultação de valores na resposta de abertura, idempotência, rejeição de reenvio com valor diferente e preservação da abertura antiga. TypeScript API/web, ESLint dos três componentes de turno, Oxlint com tipos dos arquivos envolvidos e git diff --check aprovados. O teste de integração precisou alinhar a expectativa dos últimos fechamentos à nova ocultação antes da abertura. Interface ainda não validada no navegador nesta alteração. Sem nova migration, build ou reinício dos servidores.


### Sangria gerencial direta — 24/11/2026

Decisão: gerente registra sangria em qualquer gaveta diretamente em Gavetas de caixa, livre ou ocupada, sem abrir turno próprio e sem contar ou repetir saldo. Informar apenas valor retirado e motivo. O backend consulta saldo/ocupação em transação, rejeita saldo insuficiente e concorrência, registra autoria e idempotência. Em gaveta ocupada, a retirada compõe as sangrias do turno; em gaveta livre, reduz o saldo disponível para abertura. Estado: em andamento.

Implementado: ação de sangria em cada gaveta no painel gerencial e POST `/cash-drawers/:id/withdrawals`, exclusivo MANAGER, sem exigir turno do gerente. Valor e motivo são os únicos campos preenchidos; saldo/ocupação anteriores são enviados automaticamente para controle de concorrência, sem contagem física. Registro imutável WITHDRAWAL na gaveta; se ocupada, ligado ao turno atual e incluído em seu total de sangrias. Reenvio não duplica; excesso de retirada e valores desatualizados são recusados. Migration `20261124020000_manager_drawer_withdrawals` aplicada localmente e Prisma regenerado. Estado: implementado.

Validação executada: 212 testes backend em 23 arquivos aprovados; duas integrações API/PostgreSQL aprovadas com fixtures revertidos, incluindo gerente sem qualquer turno retirando de gaveta livre e de turno alheio, atualização do saldo/total de sangrias, idempotência, acesso negado ao caixa e recusa de saldo insuficiente/desatualizado. TypeScript API/web, ESLint dos componentes alterados e Oxlint com tipos aprovados. Ajustada união discriminada de ações após erro do TypeScript. Fluxo novo não testado no navegador; sem build ou reinício manual.

### Ordenação das ferramentas do gerente — 24/11/2026

Decisão: menu lateral direito do gerente começa pelas ferramentas de Gestão (gavetas, clientes/fiado e equipe), seguidas pelas ferramentas das áreas dos funcionários. Estado: implementado. Alterada somente a composição da navegação, preservando IDs das ferramentas e disposição já salva da área de trabalho. Validação: TypeScript e ESLint da composição do painel, sem teste visual de navegador.


### Cadastro de cardápio — 24/11/2026

Decisão: ferramenta Cardápio no grupo Gestão do gerente, em modal ou fixada. Cadastrar e editar categorias, ingredientes, recipientes, grupos/opções de modificadores e produtos (nome, descrição, imagem por URL/caminho, categoria, preço, ativo, destino bar/cozinha, variações e acréscimos, composição padrão/removível, adicionais por porção e grupos vinculados). Reutilizar schema e catálogo dos pedidos, sem novo catálogo paralelo e sem integrar estoque quantitativo. Valores em centavos, validação aninhada e transações; preservar snapshots e impedir remoção de opções/variações já utilizadas. Grupos compartilhados afetam todos os produtos associados. Sem exclusão física de produtos, upload de imagens, sincronização cloud ou novas bibliotecas. Estado: em andamento.


Entrega do cadastro de cardápio — estado: implementado. Ferramenta “Cardápio” no grupo Gestão, com abas Produtos, Categorias, Ingredientes, Recipientes e Modificadores. Busca por nome, cadastro/edição e formulário de produto com preço base, destino da produção, imagem, composição/removíveis/adicionais, variações e grupos compartilhados. Ingrediente padrão inativo continua bloqueando venda pela regra existente; disponibilidade cadastral é gerida na ferramenta já existente. Acréscimos de opções/variações são não negativos nesta interface. Grupos obrigatórios usam mínimo maior que zero. Preços do pedido continuam calculados no backend a partir do catálogo e snapshots existentes não são reescritos. PUT com ID estável evita duplicação no reenvio; alterações são transacionais/serializáveis. Não há exclusão de produtos; remoções de variações/opções referenciadas por pedidos são recusadas. Sem nova migration, dependência, upload de imagem ou vínculo automático com estoque. Endpoints gerenciais: GET `/menu`, PUT `/menu/products/:id`, `/menu/categories/:id`, `/menu/ingredients/:id`, `/menu/containers/:id` e `/menu/modifier-groups/:id`.

Validação executada: 216 testes da API em 24 arquivos aprovados, incluindo quatro testes novos de DTOs, composição/adicionais, duplicidade, limites de grupos e proteção de variações usadas. Integração real API/PostgreSQL do cardápio aprovada: criação dos cadastros de apoio/produto, reenvio, composição de preço (base+variação+duas porções de adicional+modificador), alteração de preço/ativação, rejeição de categoria inexistente sem alterar cadastro e permissão negada ao caixa; fixtures integralmente revertidos. TypeScript API/web, ESLint dos componentes/menu, Oxlint com tipos e git diff --check aprovados; 14 arquivos de testes frontend aprovados. Inicialmente foi corrigido o uso de set em relações no create do Prisma (create agora usa connect); teste unitário passou após incluir reflect-metadata; aviso de spread em DTO corrigido com mapeamento explícito. Integração emitiu aviso de depreciação de query concorrente no driver pg durante o harness de transação, sem falha. Sem teste de interação no navegador ou teste visual desta ferramenta, sem build/reinício. Não foi medida cobertura percentual nova.


### Produtos demonstrativos — 30/11/2026

Solicitação: cadastrar alguns produtos para uso no ambiente local. Estado: implementado. Inseridos seis produtos ativos, preservando os cinco existentes e decisões de disponibilidade: Cheeseburger artesanal (R$ 32), Sanduíche de frango crocante (R$ 29), Mandioca frita (meia R$ 22 / inteira R$ 36), Suco natural de laranja (300 ml R$ 10 / 500 ml R$ 14), Limonada natural (300 ml R$ 9 / 500 ml R$ 12) e Mousse de maracujá (R$ 14). Preços demonstrativos. Cozinha recebe os alimentos; bar recebe os sucos. Incluídos composição/removíveis, adicionais de muçarela (R$ 4) e ovo (R$ 3) nos sanduíches, ponto obrigatório da carne no cheeseburger e recipiente dos sucos. Ingredientes e categorias existentes reutilizados por nome; novos cadastros de apoio criados somente quando necessários. Não foram adicionadas fotos.

Script incremental `apps/api/prisma/seed-menu-examples.ts` executado com Prisma em transação serializável; não executado o seed geral, que também cria comandas. Persistência e vínculos conferidos por consulta após commit. Nenhum pedido, comanda, turno ou saldo financeiro criado/alterado. Sem testes de UI, build, migration ou reinício.


### Componente de imagens — 30/11/2026

Decisão: usar Image de next/image nas imagens do frontend. Estado: implementado. Substituídos os dois elementos img do catálogo/personalização do pedido, com dimensões explícitas e imagem local neutra para produtos sem foto. O KDS já usa Image. Mantido unoptimized, conforme o uso existente do KDS, para aceitar URLs livres cadastradas pelo gerente sem liberar hosts genéricos no otimizador do servidor; portanto esta mudança não habilita redimensionamento/conversão automática das imagens remotas. Preservado CSS de tamanho/recorte. Validação executada: TypeScript web e ESLint do OrdersFlow aprovados; busca confirmou ausência de elementos img nos TSX de src; git diff --check aprovado. Não houve teste visual em navegador, build ou reinício.


### Demonstração pública com SQLite — 30/11/2026 (substituída em 01/12/2026)

Decisão: adicionar modo explícito RMS_DEMO_MODE=true, inclusive em NODE_ENV=production, com SQLite local isolado de PostgreSQL, dados fictícios e seleção de perfil sem senha. Não ativar por falha do PostgreSQL nem somente por ambiente de produção. Preparar gerente, caixa, portaria, garçom, bar, cozinha e estoque, produtos/personalizações, mesas, clientes, comandas e gaveta demonstrativos. Aviso destacado de demonstração/dados fictícios na entrada e dentro da aplicação. Autenticação sem senha exclusivamente quando o backend realmente usa o banco SQLite demonstrativo; modo normal preserva senha e permissões. SQLite usa arrays JSON nos dois campos incompatíveis com arrays PostgreSQL; gerar schema demonstrativo a partir do principal para evitar divergência manual.

Vercel: arquivo em /tmp é temporário e isolado por instância. Não prometer persistência ou compartilhamento entre instâncias; dados de pedidos podem reiniciar ou divergir. Sessão de demonstração deve suportar inicialização de outra instância sem liberar acesso a contas reais. Seed automático e idempotente somente no banco de demonstração. Para uso consistente entre vários dispositivos é necessário backend com disco persistente ou banco compartilhado, fora desta implementação local. Estado: implementado para demonstração local/temporária; persistência compartilhada em Vercel Functions não contemplada.


Entrega da demonstração — 30/11/2026: instalado @prisma/adapter-better-sqlite3 7.10.1 e autorizado somente seu build nativo no pnpm. Runtime Node 24+. Cliente e schema SQLite derivados do PostgreSQL (sem alterar seu provider), com UUID/datas adaptados e roles/sectors em JSON. Inicialização automática transacional, metadados de versão, recusa de arquivo desconhecido/desatualizado e seed executado somente em banco vazio. Banco de teste isolado; flag não causa conexão ao PostgreSQL. Comandos de seed/bootstrap PostgreSQL bloqueados em demo e configuração de migrations apontada para URL inerte nesse modo. `db:generate`/build geram os dois clientes. Dados: sete funcionários/perfis públicos fixos, cinco produtos com personalizações, mesas, três clientes, comandas 101–103 abertas, lote na mesa 01 para bar/cozinha, estoque, duas gavetas, turno fictício do caixa, históricos 104–105 (um no fiado) e compromisso operacional. Alterações no arquivo sobrevivem à reabertura na mesma máquina, sem novo seed; não se promete permanência na Vercel.

GET `/identity/demo` (no-store) informa modo e somente perfis fictícios; POST `/identity/demo-login` disponível apenas para Prisma conectado à demo SQLite. Login normal com senha preservado fora da demo. Sessões demonstrativas assinadas, limitadas aos IDs fixos, com expiração de oito horas, compatíveis com uma nova instância contendo os mesmos fixtures; nunca aceitas como sessão PostgreSQL. Logout apaga cookie, sem revogar cópias do token público demonstrativo até a expiração. Contas novas criadas pela gestão da demo não são incluídas automaticamente no acesso sem senha. Frontend consulta modo autoritativo do backend, apresenta seleção por função e aviso destacado na entrada e faixa persistente na navegação (altura considerada nas áreas de trabalho). Erro ao consultar modo não libera entrada alternativa. Mantidos cookies HttpOnly/Secure em produção/SameSite Strict. Adicionado proxy opcional `/api` por RMS_API_PROXY_URL e CORS por RMS_WEB_ORIGINS para implantação frontend/API; variáveis e limites descritos no README da API e arquivos .env.example. Não foi alterado o .env operacional nem ativado SQLite no servidor de desenvolvimento já em uso.

Validação executada: 221 testes backend em 25 arquivos aprovados; cinco testes novos de flag explícita, não exposição de usuários reais, bloqueio do login demonstrativo no modo normal, expiração/adulteração/limite de perfis dos tokens e adaptação de consultas. Integração HTTP/Nest/SQLite real com arquivo temporário aprovada: seed, sete seleções de usuário e respectivas funções, catálogo, consultas de cozinha/bar/clientes, sangria idempotente, pedido idempotente e persistência, pagamento/fechamento, negação ao caixa em ferramenta gerencial, agenda e setores JSON, índice único de gaveta, rollback e reabertura sem re-seed, sessão reconhecida em banco de outra instância. Usada DATABASE_URL deliberadamente inválida no teste SQLite, sem PostgreSQL. Três integrações PostgreSQL de caixa/fiado/cardápio também aprovadas com rollback dos fixtures (aviso de depreciação de query concorrente do driver pg no harness de cardápio, já existente). 14 arquivos de testes frontend aprovados. TypeScript web e API (incluindo configuração de compilação), ESLint/Oxlint dos arquivos envolvidos, geração do cliente/schema demo e git diff --check aprovados. Falhas iniciais de fixture (status de mesa fora do modelo, nome de rota/tipo de agenda no teste, campo closed de recibo) foram corrigidas e integrações repetidas com sucesso. Instalação inicial exigiu autorizar a compilação de better-sqlite3; geração de schema exigiu permissão para subprocessos. Sem build, publicação, reinício do sistema existente ou validação de navegador/Vercel nesta tarefa. Não medida nova cobertura percentual.


### Página pública e paleta clara padrão — 30/11/2026

Decisão: substituir redirecionamento da raiz / por apresentação pública do projeto RMS. Explicar proposta autoral de construir um ecossistema para restaurantes, problemas operacionais reais que motivam as regras e possibilidade de explorar o funcionamento na aplicação, sem alegar uso comercial comprovado ou funcionalidades futuras concluídas. Mostrar integração entre papéis, exemplo de divisão de consumo e próximos objetivos, com CTA para /login. A home não exige API/login para apresentar o projeto. Logo da navbar leva à apresentação. Nova paleta padrão Linho clara; Terra permanece disponível entre as escuras, e personalizações salvas são preservadas. Antes: raiz redirecionava para /operacao e padrão Terra escura. Motivo: apresentação de portfólio e preferência explícita por padrão claro. Estado: implementado.


Entrega: página / com apresentação autoral, exemplo ilustrativo de pedido (identificado como exemplo, sem simular métricas ao vivo), explicação de divisão financeira sem duplicar quantidade física, resumo das áreas, objetivos futuros explicitamente separados do que já existe e links para /login. Sem redirecionamento automático ou dependência de consulta de dados para o conteúdo público. Metadados da home e idioma pt-BR. Logo e breadcrumb permitem voltar à apresentação. Padrão Linho claro aplicado nas cores TypeScript e fallback CSS, com identificação no menu de paletas (claras primeiro); cores Terra anteriores preservadas como opção escura e valores salvos não reescritos.

Validação: TypeScript web e ESLint dos arquivos afetados aprovados; teste existente de paletas atualizado para verificar padrão claro e preservação das opções claras/escuras, aprovado. No navegador desktop, conferidos acesso pela logo à raiz sem redirect, título, conteúdo e visual claro. CSS Modules inicialmente não foi aplicado pelo pipeline CSS/Turbopack existente; corrigido para CSS global com classes prefixadas rms-home, no padrão das demais telas, e resultado visual conferido após HMR. CTA aponta para /login; não foi feito login nem executada operação financeira. Responsividade implementada em CSS, sem teste de viewport mobile nesta tarefa. Sem build, publicação, novas dependências ou reinício.

Verificação final desta entrega: os 14 arquivos de testes frontend passaram; TypeScript, ESLint e git diff --check novamente aprovados após a correção de estilos e idioma.


### Abertura compacta de comanda na portaria — 30/11/2026

Decisão: exibir nesta ordem número da comanda, dados do cliente (nome/telefone) e acesso ao cadastro existente, simultaneamente na ferramenta, sem lista de clientes ocupando seu espaço. Buscar/selecionar cliente em modal próprio reutilizando CustomerPicker; seleção preenche os campos e preserva customerId/fiado. Nome e telefone ficam lado a lado e somente leitura quando vinculados; desvincular permite voltar a dados avulsos. Não apagar número ou digitação ao abrir/cancelar busca. A lista rola somente no modal de clientes. Erros da API preservam preenchimento. Componente compartilhado aplica-se também ao gerente. Estado: implementado. Validação executada: TypeScript web, ESLint do componente e git diff --check aprovados. No navegador desktop, conferidos nova ordem e acesso às três informações na janela fixada, abertura do modal de busca e retorno de cliente selecionado preenchendo nome/telefone. Não foi enviada abertura de comanda, nem reexecutados testes de API ou suíte frontend para esta alteração de apresentação. Responsividade via colunas compactas, sem conferência específica de viewport mobile. Layout salvo da área de trabalho não foi sobrescrito pelo código; janelas deliberadamente menores que o conteúdo ainda podem exigir rolagem. Sem build, publicação ou reinício.


### Terminologia financeira formal — 30/11/2026

Decisão: substituir “fiado” por “saldo devedor” nos textos operacionais. Botão “Encerrar com saldo devedor”, confirmação “Confirmar encerramento”, título gerencial “Clientes e contas a receber” e ação de encerramento do gerente “Encerrar comanda”. Histórico e mensagens da API usam a mesma terminologia. Regra vigente: saldo restante é transferido para a conta do cliente cadastrado, sem declarar quitação e preservando pagamentos anteriores. Estado: implementado. Apenas textos; endpoint close-credit, IDs das ferramentas, persistência e regras financeiras preservados. Referências anteriores a fiado neste documento permanecem como histórico da terminologia utilizada. Validação executada: TypeScript API/web, ESLint dos componentes alterados e git diff --check aprovados; busca confirmou ausência do termo nas interfaces TS/TSX do frontend. Sem novos testes financeiros, build ou reinício por se tratar somente de texto.


### Formatos de janela sempre acessíveis — 30/11/2026

Problema: controle de formatos era omitido quando a preferência estava em tamanhos uniformes; menu também limitava opções ao número atual de colunas. Decisão: mostrar controle em todas as janelas fixadas, com ícone e indicação do formato salvo. Disponibilizar 1:1 até 4:4, incluindo 2:1, 3:1 e 2:2; selecionar formato individual ativa modo independente e amplia colunas se necessário. Arraste prolongado mantém prévia, inclusive partindo de modo uniforme. Preservar ordem, tamanhos e formatos de outras janelas, layout uniforme salvo e redução responsiva em telas estreitas. Estado: implementado. Validação executada: TypeScript web e ESLint dos componentes/armazenamento aprovados; suíte frontend de 14 arquivos aprovada e teste adicional de formatos executado após inclusão. Regressão cobre 2:1, 3:1 e 2:2 substituindo dimensões manuais somente da janela escolhida, preservação de medidas/formato das demais, ordem e tamanho uniforme, e dimensões resultantes na geometria. No navegador, conferidos botão no cabeçalho e menu portallizado com os dezesseis formatos; não aplicada outra configuração ao layout do usuário nessa validação. Escolha de formato e arraste prolongado não foram exercitados no navegador nesta tarefa. Sem build, reinício ou publicação.


### Encaixe por células e colunas fixas — 30/11/2026

Decisão anterior: encaixe por altura individual (masonry), com ampliação automática do número de colunas ao escolher formato maior. Nova decisão: manter o número e os limites das colunas configuradas e encaixar janelas em células lógicas, respeitando spans e ordem. Em três colunas: 2:1 + 1:1 preenchem a primeira linha; três 1:1 preenchem a seguinte; 3:1 ocupa uma linha inteira. Alturas distintas não fazem a próxima janela saltar para outra coluna para preencher espaços verticais. Formatos maiores que a grade ficam desabilitados no menu, com indicação de configurar mais colunas; não há ampliação automática. Preservar armazenamento, medidas manuais, ausência de teto de altura, reordenação e adaptação responsiva. Estado: implementado. A grade usa células lógicas para posição/spans e limites de linhas compartilhados; alturas individuais podem deixar espaço livre sob uma janela mais curta, mas não mudam as colunas das próximas janelas. Mantidas trilhas físicas de 8 px para alturas livres e margens. A seleção de formato continua ativando modo independente quando necessário, sem aumentar o número de colunas. Validação executada: 14 arquivos de testes frontend aprovados, incluindo regressões específicas de 2:1 + 1:1 e depois três 1:1, 3:1 com três 1:1 na linha seguinte e 2:2 reservando duas linhas. Teste precisou considerar tolerância de 1 px decorrente do arredondamento de larguras; posições/spans exatos são verificados. TypeScript web, ESLint e git diff --check aprovados. No navegador, medição da grade antes/depois confirmou as mesmas três colunas de 352 px, a janela 2:1 de 720 px na primeira linha com a 1:1 na terceira coluna, e as janelas seguintes alinhadas nas colunas 1 e 2 da mesma próxima linha, sem editar o layout salvo durante a validação. Sem build, reinício ou publicação.


### Mesas: transferência, ocupação e limpeza — 30/11/2026

Decisão: corrigir filtro da transferência (id da origem era comparado consigo mesmo). Mesa não fica livre ao quitar/encerrar a última comanda: aguarda limpeza por cinco minutos; ao transferir atendimento, origem aguarda dois minutos (prazo menor adotado nesta tarefa). Garçom pode marcar ocupada ou liberar antecipadamente após limpeza, sem liberar uma mesa com comandas ativas. Estados FREE/OCCUPIED/CLEANING, prazo persistido; expiração calculada no backend em cada consulta/operação, sem depender de cron ou instância persistente. Interfaces atualizam periodicamente; nenhuma expiração pode liberar mesa com atendimento ativo. Mesa livre passa a permitir acesso aos controles de ocupação, substituindo a decisão anterior de deixá-la sem clique. Reservas/indisponível continuam fora desta etapa. Estado: implementado.


Entrega do ciclo das mesas: corrigido filtro de destinos para comparar target.id com o ID da origem. GET /tables retorna estado efetivo (sem divulgar occupancy bruto contraditório), com Cache-Control no-store. PATCH /tables/:id/status permite FREE/OCCUPIED ao garçom e gerente, recusando liberar com atendimento ativo. Ocupação/prorrogação ao lançar pedido e reativar comanda remove prazo anterior; último encerramento (inclusive sem débito ou saldo devedor) marca CLEANING por cinco minutos na mesma transação. Transferência atualiza a mesa do atendimento e dos pedidos em andamento por seu vínculo, destino fica ocupado e origem aguarda dois minutos. Não é necessário cron: status e elegibilidade são calculados pelo prazo persistido e atendimento ativo; a listagem do garçom atualiza a cada dez segundos, detalhes a cada cinco, seleção de mesa no pedido a cada dez, além da atualização já existente na portaria. Mesas livres/limpeza passam a abrir detalhes para ação manual. Novos pedidos e transferências são recusados durante limpeza.

Migration PostgreSQL `20261130000000_table_cleaning` aplicada localmente com flag demo desativada somente no comando; a primeira tentativa foi bloqueada corretamente pelo modo demonstrativo. Clientes Prisma PostgreSQL/SQLite e schema demo regenerados. Migração aditiva da versão SQLite anterior adiciona occupancy/availableAt e atualiza metadados, preservando arquivo e dados, sem re-seed; para o caminho padrão, reconhece o arquivo anterior conhecido. Nenhum atendimento operacional foi transferido/pago durante a validação de navegador.

Validação executada: 224 testes backend em 26 arquivos aprovados, incluindo três testes novos de prazos, expiração e proteção de mesa ativa; mocks existentes atualizados para a gravação de estado da mesa. Integração HTTP/SQLite passou por transferência, atualização do KDS, recusa de novo pedido em limpeza, bloqueio de liberação de mesa ativa, liberação manual/automática, ocupação manual, último fechamento e reenvio sem prolongar prazo. Integração de atualização do SQLite anterior preservando dados e regressão da demonstração passaram (três arquivos). Duas integrações PostgreSQL de caixa/contas a receber passaram com rollback, incluindo limpeza após último encerramento com saldo devedor. No navegador, conferidos controles da mesa ocupada e opções 02–06 disponíveis na transferência; sem executar transferência, pagamento ou liberação manual reais na UI. Catorze arquivos de testes frontend aprovados, TypeScript API/web, ESLint/Oxlint e git diff --check aprovados. Regra temporal foi verificada avançando o prazo nos fixtures e nos testes da regra, sem aguardar cinco minutos reais no navegador. Sem build, publicação ou reinício manual.


### Transferência próxima da ação e sinal de liberação — 30/11/2026

Decisão: seleção de mesa de destino abre em modal pelo ícone de transferência, sem exigir rolagem até o fim do consumo. Título/número da mesa e estado na mesma linha. Nas listas do garçom e portaria, mesa sem comandas ativas que ainda não está livre recebe borda laranja (limpeza ou ocupação manual pendente), preservando os números e evitando preenchimento colorido. Garçom tem legenda textual e rótulo acessível. Regras/timers existentes preservados. Estado: implementado. Validação: TypeScript web e ESLint dos três componentes alterados aprovados. No navegador, modal abriu com opções 02–06 e título/estado ficaram na mesma linha; nenhuma transferência operacional executada. Borda laranja implementada pela condição sem comandas e estado não livre, sem simular limpeza na base para esta verificação visual. Sem build ou reinício do sistema.

### Mesas disponíveis agrupadas no modal — 30/11/2026

Decisão anterior: destino escolhido por select no modal. Nova decisão: quadrados selecionáveis com número da mesa, agrupados por área, apenas com mesas disponíveis e excluindo a origem. Motivo: acesso visual mais rápido solicitado pelo usuário. Mantida confirmação explícita de transferência e seleção única acessível por teclado. Estado: implementado. Validação executada: TypeScript web e ESLint da página aprovados; sem build ou reinício. Visual no navegador não conferido nesta alteração.

### Ação de liberação da mesa — 30/11/2026

Estado: implementado. Botão de liberar mesa fica oculto enquanto há comandas abertas, em vez de aparecer desabilitado. A ação permanece acessível para mesas sem comandas aguardando limpeza/liberação; durante consulta do atendimento não é exibida. Validação executada: TypeScript web e ESLint da página aprovados. Sem build ou reinício.

### Correção da consulta de mesa sem atendimento — 30/11/2026

Estado: implementado. Identificado retorno nulo do controller de atendimento, que pode ser enviado pelo Nest como HTTP 200 sem corpo; cliente usava response.json() incondicionalmente e falhava antes de exibir a mesa vazia. Leitura compartilhada agora converte corpo vazio de sucesso em null, mantém 204/205 sem valor e continua rejeitando JSON inválido não vazio. Validação executada: arquivo de regressão response-body.test.mts aprovado (mesa vazia, atendimento existente, 204 e JSON inválido), TypeScript web e ESLint dos arquivos alterados aprovados. Fluxo visual no navegador não executado nesta correção. Sem build ou reinício.


### Vercel Services — 30/11/2026

Estado: parcial, configuração implementada aguardando confirmação dos nomes, exposição e binding solicitada pelo usuário. Anterior: publicação independente web/API com rewrite definido no build. Proposta vigente: um projeto na raiz com serviços api (NestJS, não Vite) e web (Next); web público em / e /api/* por Route Handler, api interna via binding web → api RMS_API_INTERNAL_URL. Nenhuma publicação executada. Mudança motivada pelo pedido de um único projeto Services e bindings em runtime.

Criado vercel.json, proxy runtime Node que remove prefixo /api, encaminha corpo/query/cookies e preserva status/Set-Cookie; frontend usa /api por padrão. Removido rewrite de next.config dependente de URL no build; variável antiga continua alternativa runtime para hospedagem independente. Sem alterar credenciais reais, banco ou servidores locais. README e env.example atualizados. Validação executada: teste automatizado do proxy aprovado com login/cookies, caminho/query/corpo, status 403/204 e proteção de host; TypeScript web e ESLint dos arquivos alterados aprovados. A conferir: vercel dev e build/deploy na plataforma. CLI Vercel não disponível localmente, nenhuma alegação de deploy validado. Services é Beta conforme documentação consultada.

### Consolidação em commits — 30/11/2026

Solicitado versionamento das alterações pendentes, incluindo configuração Vercel preparada. Validação repetida antes dos commits: 224 testes da API em 26 arquivos aprovados; 16 arquivos de testes frontend aprovados; git diff --check aprovado. Primeira execução HTTP da API encontrou EPERM ao abrir porta no sandbox; repetida com permissão para portas locais, aprovada integralmente. Sem build, publicação ou reinício dos servidores. Confirmação de exposição/nomenclatura dos serviços Vercel permanece pendente; commit não significa publicação nem validação na plataforma.

### Investigação da instalação Vercel — 30/11/2026

Estado: parcial. Log fornecido confirma build da API concluído e falha genérica em pnpm install, sem erro causal. Consulta via conexão Vercel bloqueada por autorização da equipe; link de consentimento solicitado, aguardando usuário. Aplicada padronização verificável: packageManager pnpm@12.18.0 na raiz (mesma versão local/web), metadados do gerenciador regenerados no lockfile e installCommand explícito por serviço usando npx --yes pnpm@12.18.0 install --frozen-lockfile para evitar seleção implícita de outra versão. Não afirmada causa remota nem resolução do deploy. Validação executada: instalação somente de lockfile, offline, frozen e sem scripts passou após atualização dos metadados. Nenhuma reinstalação de node_modules, build, deploy ou reinício. Aviso existente: pnpm-workspace.yaml dentro de apps/web ignorado pelo workspace raiz; não alterado nesta tarefa.

### Reprodução limpa da instalação e build — 01/12/2026

Estado: implementado e validado localmente; deploy remoto a conferir. Reproduzido comando npx pnpm@12.18.0 install --frozen-lockfile a partir de apps/web em snapshot Git sem node_modules/.env. Erro real: ERR_PNPM_OUTDATED_LOCKFILE, lockfile local de apps/web ainda incluía next-themes removido do package.json. Corrigido removendo pnpm-workspace.yaml/pnpm-lock.yaml redundantes de apps/web; políticas sharp:false e unrs-resolver:false migradas para workspace raiz. Decisão anterior (fixar somente versão) era insuficiente: validação lockfile-only na raiz não exercitava a instalação pelo diretório de cada serviço.

Instalação completa limpa aprovou dependências e builds nativos. Build API passou com geração dos dois clientes Prisma. Build web revelou configuração runtime=nodejs adicionada ao proxy incompatível com cacheComponents; removida conforme documentação bundled Next (Node já é padrão). Build web repetido passou com tipagem e geração das 18 páginas.

Criado scripts/check-vercel.mjs e comando pnpm check:vercel: snapshot do checkout atual em /tmp, comandos de instalação de ambos os serviços e builds com logs completos; alternativa --install-only. Executado integralmente e aprovado em /tmp/rms-vercel-check-3Fm3me; Node local 26.13.0, pnpm12.18.0, CI=1/VERCEL=1, preparação demo. ESLint da rota e regressão do proxy aprovados; node --check do script e git diff --check aprovados. Não é emulação exata da Vercel: não executado vercel build vinculado, nem validado ambiente remoto/Node da plataforma/bindings. Não houve deploy, alteração em bancos reais ou reinício dos servidores originais. Logs completos em /tmp/rms-vercel-install.log (falha), /tmp/rms-vercel-install-fixed.log e /tmp/rms-vercel-check.log (sucesso).


### Auditoria de obsolescência — 01/12/2026

Estado: auditoria implementada; limpeza planejada, sem remoções novas de código/dependências nesta tarefa. Abrangência: scripts da raiz, manifests/lockfile central, configuração Next/Nest/Prisma/Vercel, rotas, grafo estático de imports da aplicação, dependências, assets públicos, seletores CSS, documentação, compatibilidade persistida e testes de template. Preservadas alterações pendentes da reprodução Vercel, incluindo exclusão dos arquivos pnpm redundantes. Auditoria estática não prova ausência de consumidores externos, URLs salvas ou classes construídas em runtime.

**Confirmados como sobras ou documentação desatualizada:**

| Item | Evidência e encaminhamento | Estado |
| --- | --- | --- |
| `setup.sh` | Script de scaffolding que recria Next/Nest, adiciona Swagger por sed com padrões antigos, usa instalação/configuração anterior, anuncia /docs não configurado e pnpm dev com DB automático que já não corresponde ao script atual. Substituir por onboarding do repositório; não executar para reparar o projeto atual. | Obsoleto; remoção/substituição planejada |
| `apps/web/README.md` | Template create-next-app, referência a app/page.tsx sem src e orientação de publicação isolada sem Services. | Obsoleto; reescrita planejada |
| Abertura de `apps/api/README.md` | Template Nest, badges/doações e orientações Mau coexistem com instruções reais RMS ao final. Consolidar o guia real e separar alternativa de hospedagem. | Parcialmente obsoleto |
| `apps/web/src/components/ui/resizable.tsx` e dependência `react-resizable-panels` | Único import da biblioteca está no wrapper; nenhum consumidor do wrapper no grafo da aplicação. Workspace vigente usa grid e PanelResizeHandle. Dependência pode sair junto com wrapper, se o componente antigo não for retomado. | Sem uso atual; remoção planejada |
| `apps/web/public/{next,vercel,globe,file,window}.svg` | Cinco assets do template sem referências em src/documentação examinados; product-placeholder.svg e favicon são usados. | Sem uso interno; remoção planejada |
| CSS antigo | Seletores workspace-rows, workspace-uniform-row, workspace-size-width/height, ri-grid, ri-profile, checkout-cancel-item e checkout-customer-meta sem referências de classe nos fontes TS/TSX examinados. Há outros candidatos de ops/waiter. Regras mistas com seletores ainda ativos exigem edição seletiva, não exclusão de blocos inteiros. | Limpeza planejada; demais seletores a conferir |
| Swagger | @nestjs/swagger consta nas dependencies, mas não há SwaggerModule/DocumentBuilder nem decorators Swagger no código atual. setup.sh ainda anuncia /docs. Definir se documentação OpenAPI será implementada ou remover dependência/instruções. | Cadastro instalado sem funcionalidade ativa; decisão a conferir |
| Hello World | AppController/AppService e testes root unitário/e2e mantêm retorno literal do template. Ainda são registrados e executados, portanto não são código morto; substituir por identificação/health real quando definido. | Template ativo; substituição planejada |

**Legado ainda alcançável e divergências funcionais:**

- `manager-actions.tsx:32` aponta Iniciar atendimento para `/pedidos/novo` sem draftId. `pedidos/novo/page.tsx:12` recusa essa ausência. StartAttendanceButton já cria/salva draft e é o caminho atual reutilizável. Correção prioritária identificada por leitura; não reproduzida no navegador nem alterada nesta auditoria.
- `/pedidos` é a antiga tela intermediária, ainda consumida por OperationPanel e OrdersFlow; não pode ser simplesmente excluída antes de migrar esses destinos. `/pedidos/novo` é fluxo ativo, não obsoleto.
- `/operacao/caixa/disponibilidade` mantém página independente e sidebar manual, sem links atuais em src; AvailabilityPanel já está integrado ao workspace. Rota pode ter bookmarks/consumidores externos: consolidar ou retirar só após decidir compatibilidade, preservando CSS compartilhado importado pelo caixa.
- `@nestjs/mau` e script api deploy=nest deploy correspondem à alternativa de publicação antiga, enquanto o caminho atual é Vercel Services. Não são dependência de negócio; verificar uso operacional antes de retirar. `source-map-support` não tem referência direta no código RMS, mas integra ferramentas/debug Nest: não classificado como remoção segura apenas por grep.
- `@types/node` usa major20 no web, major24 na API e a validação local recente usou Node26. Alinhar tipos ao runtime escolhido em tarefa própria; divergência não prova erro nem depreciação.

**Itens que não devem ser removidos como obsoletos:** ThemeChoice.tsx/useTheme traduz a paleta para data-theme e continua usado por páginas/toasts; lib/utils.ts não tem consumidor runtime, mas é alias utils do components.json do shadcn; compatibilidade de layout/storage preserva configurações dos operadores; tratamento de extratos antigos e upgrade SQLite preserva dados; DELIVERED não é mais uma ação de entrega, mas enum/filtros continuam lendo dados históricos (API não expõe ação de confirmar entrega); migrations históricas são necessárias para reconstruir/atualizar bancos; PrismaPg, cliente PostgreSQL e SQLite são alternativas ativas; @nestjs/platform-express, rxjs, @prisma/client, ferramentas de tipos/build e tw-animate-css não são lixo por ausência de import TS literal (há uso indireto/framework/CSS). StockPanels/CashShiftOpening e constantes geométricas têm uso dentro do próprio módulo, descartados os falsos positivos do scanner de exports.

**Validação executada nesta auditoria:** TypeScript web com --noUnusedLocals --noUnusedParameters aprovado; API com mesmas flags e tsconfig.build.json aprovado. Grafo de imports e buscas de referências/candidatos CSS executados; candidatos revisados manualmente. pnpm outdated --recursive --format json consultou registry sem instalar nada, retornando exit1 por atualizações disponíveis (não falha de instalação). Foram 29 entradas, nenhuma delas marcada isDeprecated=true; isso não equivale a certificação de todos os pacotes/transitivos. Nenhum teste unitário/e2e, build, migração, verificação visual ou deploy novo executado nesta auditoria. git diff --check aprovado. Não foi feita auditoria de segurança/vulnerabilidades.

**Versões novas encontradas (a conferir, não atualizadas):** Não atualizar automaticamente para dist-tag latest: há major upgrades e Prisma8 RC. Relatório por versão instalada em /tmp/rms-outdated.json; resultado em 01/12/2026:

| Pacote/entrada | Instalada | Latest informado pelo registry |
| --- | --- | --- |
| `@nestjs/cli` | 12.0.12 | 12.0.15 |
| `@nestjs/observe` | 0.3.25 | 0.3.29 |
| `@nestjs/schematics` | 12.0.13 | 12.0.17 |
| `@nestjs/swagger` | 12.1.1 | 12.1.3 |
| `@tailwindcss/turbopack` | 4.3.3 | 4.3.5 |
| `@types/react` | 19.3.0 | 19.3.3 |
| `oxlint-tsgolint` | 7.0.2006 | 7.0.2009 |
| `react` | 19.3.0 | 19.3.1 |
| `react-dom` | 19.3.0 | 19.3.1 |
| `shadcn` | 4.23.0 | 4.23.1 |
| `tailwindcss` | 4.3.3 | 4.3.5 |
| `@nestjs/common` | 12.4.2 | 12.6.3 |
| `@nestjs/core` | 12.4.2 | 12.6.3 |
| `@nestjs/platform-express` | 12.4.2 | 12.6.3 |
| `@nestjs/testing` | 12.4.2 | 12.6.3 |
| `lucide-react` | 1.73.0 | 1.84.0 |
| `oxlint` | 1.93.0 | 1.96.0 |
| `pnpm` | 12.18.0 | 12.25.1 |
| `prettier` | 3.9.10 | 3.10.1 |
| `react-resizable-panels` | 4.24.0 | 4.27.0 |
| `vite` | 8.3.7 | 8.4.0 |
| `@types/node@20.19.43 (dev)` | 20.19.43 | 26.6.11 |
| `@types/node@24.19.2 (dev)` | 24.19.2 | 26.6.11 |
| `@vitest/coverage-v8` | 4.1.12 | 5.1.2 |
| `eslint` | 9.39.5 | 10.16.0 |
| `prisma` | 7.10.1 | 8.0.0-rc.36 |
| `typescript@5.9.3 (dev)` | 5.9.3 | 7.0.2 |
| `typescript@6.0.3 (dev)` | 6.0.3 | 7.0.2 |
| `vitest` | 4.1.12 | 5.1.2 |

### Limpeza aprovada e consolidação do atendimento — 01/12/2026

Estado: implementado. Decisão anterior: /pedidos como tela inicial e /pedidos/novo com draftId. Nova decisão do usuário: remover /pedidos das rotas e adequar acessos. Rota vigente é /operacao/garcom/atendimento?draftId=UUID, sob layout com acesso de garçom/gerente, sem redirects da árvore antiga. StartAttendanceButton cria/salva draft e gera URL compartilhada; gerente e fila de preparo usam o mesmo botão. Estados de draft ausente e atendimento concluído iniciam novo draft diretamente; retorno de atendimento já confirmado vai ao painel do garçom. OrdersFlow recebe key=draftId para reiniciar estado corretamente ao iniciar outro atendimento na mesma página. Breadcrumb atualizado; busca não encontrou /pedidos nos fontes runtime.

Removidos setup.sh de scaffolding, wrapper resizable sem consumidores, dependência react-resizable-panels, cinco SVGs de template, dependência @nestjs/swagger não configurada e AppService de Hello World. Endpoint raiz da API preservado como identificação RMS/api (não é healthcheck de banco); testes ajustados. READMEs reescritos/consolidados para instalação/demo/PostgreSQL atuais e Vercel Services; onboarding antigo de encerramento/portaria/equipe corrigido. CSS morto removido seletivamente, preservando regras compartilhadas e dados/configurações antigos. Mau, source-map-support e página independente de disponibilidade permanecem por terem sido classificados a conferir, não como remoções confirmadas.

Correção da auditoria: workspace-size-width/height eram falso positivo de busca literal, pois PanelResizeHandle monta esses nomes dinamicamente. Mantidos os controles e CSS; não são obsoletos. lib/utils alias shadcn, migrações, DELIVERED histórico e adapters de paleta/storage preservados.

Validação executada: lockfile central atualizado sem reinstalar node_modules original; instalação frozen limpa dos dois serviços passou. pnpm check:vercel completo aprovou build API e frontend com 17 páginas em cópia /tmp/rms-vercel-check-QG3O4q. Última limpeza CSS foi copiada para a mesma cópia e build web repetido, aprovado. TypeScript API e tipagem do web no build limpo aprovados; no checkout original, tsc encontrou somente artefatos antigos de .next apontando a rotas removidas, não alterados para não interferir no ambiente local. ESLint dos componentes TS/TSX alterados e Oxlint API aprovados. Suíte API 224 testes/26 arquivos, frontend 16 arquivos e integração HTTP do endpoint raiz com SQLite temporário aprovados. Servidor Next temporário na porta3300 confirmou /pedidos e /pedidos/novo retornando404 e nova rota com draftId retornando200; encerrado após teste. Não foi possível teste visual pela aba existente: localhost3000 recusou conexão. Clique de gerente/garçom foi revisado no código compartilhado, não declarado como interação visual testada. Sem deploy, reinício de servidores do checkout original ou alterações no banco real. git diff --check aprovado.

### Investigação de acesso ao banco na Vercel — 01/12/2026

Estado: parcial; URL recebida e falha remota reproduzida, diagnóstico da causa aguardando autorização de consulta aos logs. Usuário relatou ausência de acesso ao banco no deploy. Conexão Vercel retornou403 para a equipe, gerado novo link de consentimento; nenhuma configuração de produção foi alterada e nenhuma causa remota foi declarada.

Validação executada: iniciado backend compilado da cópia limpa /tmp/rms-vercel-check-QG3O4q em porta3301 temporária, com NODE_ENV=production, VERCEL=1, RMS_DEMO_MODE=true e SQLite novo exclusivo em /tmp/rms-db-runtime-oweLNO. GET identity/demo retornou SQLite/perfis, login demo aprovou204, consultas autenticadas retornaram cinco produtos e seis mesas. Processo encerrado após teste. Isso verifica runtime compilado local, não empacotamento/permissões/bindings da Vercel. Confirmado no código: modo SQLite exige flag literal true; ausência mantém PostgreSQL. .env local não faz parte do Git/deploy. Sem mudanças de código, migração, banco real, commit/push ou novo deploy nesta investigação.


Evidência remota recebida na mesma investigação: URL pública https://rms-dun-nine.vercel.app/. Consultas HTTP executadas: /login retornou200 HTML; /api/identity/demo e /api/ retornaram500 text/plain com FUNCTION_INVOCATION_FAILED. IDs para correlação: rwtg4-1796177204611-b5f33069a2b8 e n2lsf-1796177205172-5894b6296a0a. Isso confirma falha de execução no caminho da API, sem identificar ainda se origem é startup da API, proxy, configuração de ambiente, banco ou empacotamento. Não classificar como falha de credenciais sem stack trace. Nenhuma alteração especulativa aplicada ao código ou às variáveis remotas.

### Falha ESM da função API identificada pelos logs — 01/12/2026

Estado: implementado e validado em artefato local; publicação em andamento. Após autorização do usuário, logs do deploy dpl_DTZD9Pao45wbuKX5VECY68anABhX (commit70959d1, serviçoapi, Node26) mostraram /var/task/main.js com SyntaxError Cannot use import statement outside a module. Falha anterior à inicialização do Nest/banco; não era evidência de credenciais inválidas. Consulta de variáveis confirmou presença das chaves de configuração de demonstração em Production/Preview sem imprimir valores.

Identificado mecanismo do builder @vercel/backends: reaproveita dist e muda main.js para raiz da função sem contexto ESM. Referência primária issue17651 no repositório vercel/vercel. Correção: outputDirectory='.' somente no serviçoapi, mantendo src/main.ts e build de geração/checagem atual. Não foi necessário alterar type da raiz, credenciais ou provider do banco.

Validação executada: instalado builder oficial @vercel/backends10.0.0 e build-utils apenas em /tmp/rms-vercel-builder. Comparação na mesma cópia compilada: sem ajuste handler main.js com2124 arquivos; com ajuste handler apps/api/src/main.mjs com1802 arquivos. Materializado pacote corrigido em /tmp/rms-vercel-function-fixed e executado em processo isolado NODE_ENV=production/VERCEL=1: inicialização SQLite novo, sete perfis, login204, catálogo com5 produtos e mesas com6 registros aprovados. Processo encerrado após teste. Nenhum banco operacional alterado. O build anterior não cobria esse empacotamento; não confundir pnpm build com validação da função Vercel. git diff --check aprovado. Push e verificação remota prosseguem no mesmo fluxo de publicação autorizado pelo usuário.

Resultado remoto da correção ESM: commit cbf0ffc enviado a origin/main; deploy dpl_FLv5eMnBWXGNJj7UAGL6G4jqVeyM atingiu READY. Consultas públicas passaram a expirar e consulta pela conexão Vercel retornou500 INTERNAL_FUNCTION_INVOCATION_FAILED, ID6wdbm-1796177633217-628b70146379. Repetida uma publicação da mesma versão sem mudanças de código/variáveis (dpl_5Wfiir5KCxoYCLy9wMTX3CDpvjzK), também READY, mas curl /api/identity/demo expirou em20s sem bytes. /login segue200. Consultas de runtime logs por deploy e por projeto em janelas recentes não retornaram registros novos; portanto não há stack trace novo para atribuir o segundo problema ao banco. Painel público de status consultado indicava operação normal/nenhum incidente, sem afirmar indisponibilidade geral da Vercel. Estado final desta rodada: parcial; erro ESM corrigido e pacote local validado, acesso remoto ainda não resolvido por falha de invocação/timeout sem logs. Não promover este estado para implementado/validado em produção. Próximo diagnóstico deve usar IDs de invocação/deploy e configuração da função no painel/suporte da plataforma; nenhuma mensagem a terceiros foi enviada.


### Demonstração migrada de SQLite para localStorage — 01/12/2026

Decisão anterior: backend demonstrativo com SQLite temporário na Vercel. Nova decisão confirmada pelo usuário: demonstração exclusivamente no navegador, preservando NestJS/PostgreSQL para operação local. Motivo: simplificar a demonstração e eliminar dependência da função API com falha de invocação, aceitando persistência por navegador. O histórico das investigações acima descreve a arquitetura anterior; SQLite não é mais uma alternativa ativa.

Estado: implementado; publicação desta mudança ainda não executada. Camada de transporte compartilhada encaminha as chamadas das telas ao domínio demonstrativo local ou à API normal. Novos módulos `apps/web/src/features/demo/local-*`, `demo-mode.ts`, `seed-catalog.ts` e `identity/api-transport.ts`; fixtures com sete perfis, produtos, mesas, clientes, comandas, produção, estoque, agenda e gavetas. Implementadas na demo as operações utilizadas pelas telas existentes: identidade/equipe, catálogo/cardápio/disponibilidade, abertura e consulta de comandas, pedidos com personalizações/rateio/preço em centavos, transferência/limpeza de mesas, produção, pagamentos parciais, encerramento/reativação, saldo devedor e recebimentos, gavetas/turnos, estoque e agenda. Regras de autorização demonstrativas são apenas comportamento da interface, pois os dados e o código ficam no navegador.

Uma gravação JSON por operação bem-sucedida, idempotência por requestId com assinatura da operação/perfil, serialização por Web Locks quando disponível e fila na mesma aba como alternativa. Falhas de validação ou de espaço não gravam alterações parciais; dados incompatíveis/corrompidos são sinalizados e podem ser restaurados. Sem Web Locks não se garante exclusão entre abas concorrentes. Não há sincronização entre dispositivos, servidor de demonstração, migração dos dados SQLite antigos ou garantia de retenção do navegador. Imagens remotas continuam dependendo de rede. Arquivos históricos SQLite existentes não foram apagados. Removidos testes específicos da infraestrutura SQLite; mantidos testes das regras PostgreSQL e adicionados cenários da demonstração no frontend. A dependência opcional transitiva `better-sqlite3` da ferramenta Prisma ainda pode constar no lockfile, com script nativo explicitamente desativado no pnpm; não é usada pela aplicação.

Validação executada: instalação frozen em cópia limpa aprovada após desativar o script nativo transitivo; build web e build API com geração apenas do cliente PostgreSQL aprovados em cópia temporária. Suíte API: 219 testes em 25 arquivos aprovados. Frontend: 17 arquivos aprovados, incluindo 23 cenários novos de domínio/armazenamento demonstrativo (o runner contabiliza arquivos). Cobertos preços/adicionais, agrupamento/rateio, rollback, idempotência, pagamento parcial, histórico/reativação, mesas/KDS, disponibilidade, gavetas, cardápio, saldo devedor, estoque, agenda e isolamento de perfis por aba. ESLint dos arquivos web envolvidos e TypeScript/build aprovados; backend tipagem e Oxlint aprovados. No navegador, servidor frontend temporário sem API: seleção do caixa, consulta da comanda101, pagamento parcial fictício de R$10 via Pix e recarga preservando saldo de R$25 e histórico. Não exercitados visualmente todos os formulários nem repetidas integrações PostgreSQL nesta tarefa; não medida cobertura percentual nova. Servidor temporário encerrado; nenhum dado PostgreSQL ou servidor dev original alterado. Demonstração nova ainda não validada na Vercel.


### Acesso direto à demonstração pela home — 02/12/2026

Implementado: o botão “Explorar o sistema” abre `/login?demo=1` em outra aba, com seleção dos perfis e dados fictícios no navegador. Antes apontava ao login normal. A aba separada inicializa o modo demonstrativo sem substituir a sessão operacional da aba atual. Validação: conferido o destino no código e executado ESLint da página; sem build ou novo deploy nesta tarefa.


### Publicação da demonstração no navegador — 02/12/2026

Estado: publicado. Commit `02c47b2` enviado a `origin/main`; deploy de produção `dpl_AJeJoz4U7e2T54oF7QSnU4b8LUM2` atingiu READY, com alias `https://rms-dun-nine.vercel.app`. No navegador público, `/login` exibiu aviso de dados locais e sete perfis demonstrativos; seleção de Lucas Demo entrou em `/operacao/caixa` e exibiu suas ferramentas. Não repetidos pagamentos ou todos os fluxos em produção nesta publicação. Nenhum banco operacional alterado. Esta evidência substitui a pendência de publicação registrada na migração para localStorage; as falhas de invocação do backend descritas acima pertencem à arquitetura anterior, removida da demo.
