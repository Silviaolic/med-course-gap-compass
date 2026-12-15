# Med Course Gap Compass

"Crie uma plataforma web de análise pedagógica para coordenadores de cursos de Medicina chamada MedAnalytics. A interface deve ser limpa, objetiva e dividida em 4 módulos principais:

Central de Upload e Tratamento de Arquivos:

Upload de Prova / Simulado (JSON no formato 2026.json): Ler as chaves year, areas, areaQuestions (mapa de área para índices de questões), gabarito (array de letras corretas), students (contendo id, name, period, attended e answers — descartar cpf e email por privacidade/LGPD) e stats. Calcular automaticamente a taxa de erro por número de questão, a distribuição das alternativas marcadas (distratores mais escolhidos) e filtrar por period (período do aluno).

Upload de Histórico Curricular (JSON enamed.json ou CSV DATAPUC em Latin-1): Cruzar a matrícula (id/matricula) do aluno com historico.disciplinas (codigo, nome, area, anoSem, nota).

Upload de Caderno de Prova e Ementas (PDF, TXT ou CSV): Permitir anexar o texto das questões numeradas e as ementas das disciplinas da matriz curricular.

Dashboard Executivo do Coordenador:

Cards de resumo (Total de inscritos, Presentes, Média geral e Aproveitamento percentual).

Gráfico de desempenho por grande área (Clínica Médica, Pediatria, Cirurgia, Ginecologia e Obstetrícia, Saúde Coletiva, MFC) com filtro por período do curso (period).

Ranking de Questões Críticas: Tabela ordenada das questões com maior percentual de erro, mostrando o número da questão, a área, o gabarito oficial e qual alternativa errada (distrator) atraiu mais alunos.

Cruzamento Matriz Curricular x Desempenho:

Ao clicar em uma questão crítica, mostrar o desempenho comparativo entre alunos de diferentes períodos (period) e cruzar com as notas obtidas nas disciplinas relacionadas no histórico curricular.

Análise Crítica Assistida por IA:

Painel lateral onde, ao selecionar uma questão crítica (e tendo o enunciado e as ementas carregados), o sistema gera um parecer pedagógico estruturado em 3 tópicos: (1) O que a questão realmente exige e por que o distrator mais marcado confundiu os alunos; (2) Quais disciplinas e períodos da ementa abordam esse conteúdo; e (3) Recomendações práticas de intervenção docente."

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://med-course-gap-compass.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b09eb6d3-1e33-57db-8d44-5f548d5c8271).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
