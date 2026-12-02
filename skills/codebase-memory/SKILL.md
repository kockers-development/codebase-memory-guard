---
name: codebase-memory
description: >-
  Работа с графом знаний кода через codebase-memory-mcp: обязательная
  индексация крупных проектов (от 20 исходных файлов), поиск символов,
  трассировка вызовов, анализ влияния изменений и аудит мёртвого кода вместо
  массового чтения файлов и grep.
---

# Codebase Memory — граф знаний кода

Графовые запросы возвращают точную структуру примерно за 500 токенов вместо десятков тысяч на `grep` и ручное чтение файлов.

## Обязательное правило индексации

Перед массовым поиском, чтением или правкой кода в проекте от 20 исходных файлов:
1. Проверь индекс (`list_projects` или `index_status`).
2. Если проекта нет в индексе, сначала вызови `index_repository`, коротко сообщи пользователю «Проиндексировал `<проект>` в `codebase-memory-mcp`» и только затем работай по графу.

## Быстрая шпаргалка

| Вопрос | Вызов инструмента |
| :--- | :--- |
| Кто вызывает `X`? | `trace_path(function_name="X", direction="inbound")` |
| Что вызывает `X`? | `trace_path(function_name="X", direction="outbound")` |
| Полный контекст вызовов | `trace_path(function_name="X", direction="both", depth=3)` |
| Найти функцию/класс по шаблону | `search_graph(name_pattern=".*Pattern.*")` |
| Архитектурный обзор проекта | `get_architecture()` |
| Прочитать конкретный символ | `get_code_snippet(qualified_name="project.path.FuncName")` |
| Оглавление файла | `get_file_outline(file_path="...")` |
| Влияние текущих правок (`git diff`) | `detect_changes()` |
| Мёртвый код | `search_graph(max_degree=0, exclude_entry_points=true)` |
| Произвольный Cypher-запрос | `query_graph(query="MATCH ...")` |
| Текстовый поиск по коду | `search_code` или `grep` (когда нужен regex) |

## Примеры Cypher для `query_graph`

```cypher
MATCH (a)-[r:HTTP_CALLS]->(b) RETURN a.name, b.name, r.url_path, r.confidence LIMIT 20
MATCH (f:Function) WHERE f.name =~ '.*Handler.*' RETURN f.name, f.file_path
MATCH (a)-[r:CALLS]->(b) WHERE a.name = 'main' RETURN b.name
```

## Частые грабли

1. `trace_path` требует точного имени символа — сначала найди его через `search_graph(name_pattern=...)`.
2. `direction="outbound"` пропускает кросс-сервисные вызовы — для анализа влияния бери `direction="both"`.
3. `query_graph` ограничен 200 строками; для подсчёта используй `search_graph` с фильтрами степени.
4. По умолчанию возвращается по 10 записей на страницу — проверяй `has_more` и `offset`.
