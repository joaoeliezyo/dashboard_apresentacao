# Dashboard de Apresentação JUCEPI

Este projeto consiste em um dashboard interativo desenvolvido para a Junta Comercial do Estado do Piauí (JUCEPI). O objetivo principal é a visualização e análise de dados operacionais e estatísticos relacionados ao registro de empresas no estado.

## Propósito

O sistema foi concebido para transformar dados brutos, extraídos em formato CSV, em informações visuais compreensíveis. Ele permite o acompanhamento de indicadores de desempenho (KPIs), volumes de atendimento e tempos de resposta, facilitando a tomada de decisão e a transparência dos processos da junta comercial.

## Principais Funcionalidades

- Visualização de Índices de Atendimento: Monitoramento da eficiência global e por tipo de documento.
- Análise de Tempos: Categorização de processos por faixas de tempo de análise (ex: 0 a 24h, 24 a 48h).
- Distribuição Geográfica: Filtros por região e município para análise localizada dos dados.
- Histórico Temporal: Filtragem por Mês/Ano para acompanhamento de evolução.
- Gestão de Empresas: Módulos específicos para visualização de empresas ativas e constituídas.
- Gráficos e Tabelas: Representação visual dinâmica e detalhamento tabular dos registros.

## Estrutura do Projeto

- index.html: Dashboard principal com indicadores gerais de pontuação e atendimento.
- ativas.html: Painel focado em dados de empresas ativas.
- constituidas.html: Painel focado em dados de empresas constituídas.
- graficos.html: Visualização gráfica consolidada dos indicadores.
- app.js / ativas.js / constituidas.js / graficos.js: Lógica de processamento de dados e interatividade.
- style.css: Definições visuais e layout responsivo.

## Tecnologias Utilizadas

- HTML5 e CSS3 (Vanilla)
- JavaScript (Vanilla)
- PapaParse: Biblioteca para processamento de arquivos CSV no navegador.
- Choices.js: Customização de elementos de seleção e filtros.
- Phosphor Icons: Biblioteca de ícones.

## Como Utilizar

1. Certifique-se de que os arquivos CSV necessários estão presentes no diretório raiz conforme as nomenclaturas esperadas pelo sistema.
2. Abra o arquivo index.html em um navegador moderno.
3. Utilize os filtros superiores para refinar os dados por Região, Município ou Período.
4. Navegue entre as diferentes visões utilizando o menu lateral ou links de navegação.
