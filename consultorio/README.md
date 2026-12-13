# Consultório

App próprio de consultório de nutrição, no estilo Windows 98.

**Abrir:** use o endereço do GitHub Pages no **Google Chrome** ou no **Microsoft Edge**.

## Onde ficam os dados

Os dados dos pacientes **não ficam aqui no GitHub**. Na primeira vez, o app pede uma pasta do computador e grava nela:

- `dados.json`: todos os dados;
- `backups/dados-AAAA-MM-DD.json`: uma cópia por dia (ficam as últimas 30).

Coloque essa pasta dentro do Google Drive ou do OneDrive para ter backup na nuvem de graça.

## Telas

- **Pacientes**: ativos, próxima consulta, pagamento, feedback semanal (WhatsApp + colar resposta) e resgate.
- **Novo paciente**: dados, ponto de partida (1ª pesagem) e pacote com datas automáticas.
- **Consulta**: cola da consulta passada, os 3 indicadores e bloco de notas com organizador (★ e olho).
- **Pesagens**: peso, bioimpedância, circunferências, dobras e histórico.
- **Prescrição**: refeições, opções, medidas caseiras + gramas, trocas e cálculo do dia.
- **Planos e pagamentos**: recebido, a receber, pendentes e preços dos planos.
- **PDF do paciente**: missões, destaques, evolução, plano alimentar e checklist, com a marca Shark Squad. Imprimir → Salvar como PDF.

## Base de alimentos

TACO 4ª ed. (NEPA/UNICAMP), via [marcelosanto/tabela_taco](https://github.com/marcelosanto/tabela_taco) (MIT). As medidas caseiras que vêm com o app são aproximadas: dá para corrigir e criar as suas dentro do app.

## Para quem for mexer no código

HTML, CSS e JavaScript puro (módulos ES), sem instalação nem build. Para testar localmente: `npx http-server` na pasta e abrir `http://localhost:8080`.
