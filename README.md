<div align="center">
  <img src="assets/logo.svg" width="84" height="84" alt="Codebase Memory Guard" />
  <h1>Codebase Memory Guard</h1>
  <p>Хук и скилл <code>/codebase-memory</code> для Antigravity не дают агенту читать крупный проект без индекса в <strong>codebase-memory-mcp</strong>. Агент сначала индексирует граф, коротко сообщает об этом и только потом работает по коду.</p>

  <p>
    <a href="https://github.com/kockers-development/codebase-memory-guard/releases"><img src="https://img.shields.io/github/v/release/kockers-development/codebase-memory-guard?style=flat-square&color=3d8bff" alt="Release" /></a>
    <img src="https://img.shields.io/badge/Node.js-20%2B-5fc98a?style=flat-square" alt="Node.js 20+" />
    <img src="https://img.shields.io/badge/license-MIT-a8a8af?style=flat-square" alt="MIT License" />
  </p>
</div>

---

Работает на стандартном Node.js 20+ без `node_modules` на Windows, macOS и Linux и не срабатывает, когда проект уже проиндексирован или в нём меньше 20 исходных файлов.

## Как это работает

Перед каждым ходом агента (`PreInvocation`) хук за пару миллисекунд проверяет:
1. Открыт ли реальный проект (git-репозиторий или папка с маркером вроде `package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod` — общие папки-агрегаторы вроде `~/Projects` игнорируются).
2. Есть ли готовый индекс `<проект>.db` в кэше `codebase-memory-mcp` (`~/.cache/codebase-memory-mcp`, `~/Library/Caches/codebase-memory-mcp`, `XDG_CACHE_HOME` или `CBM_CACHE_DIR`).
3. Набралось ли в проекте хотя бы **20 исходных файлов** (без учёта `node_modules`, `.git`, `dist`, `build`, `target` и т. п.).

Если проект крупный и индекса ещё нет, хук добавляет системное требование: сначала вызвать `index_repository`, коротко написать пользователю «Проиндексировал `<проект>` в `codebase-memory-mcp`» и только затем искать и читать код по графу.

## Требования

- **Antigravity** и **Node.js 20+**
- Установленный MCP-сервер **[codebase-memory-mcp](https://github.com/DeusData/codebase-memory-mcp)**:
  ```bash
  # macOS / Linux
  curl -fsSL https://raw.githubusercontent.com/DeusData/codebase-memory-mcp/main/install.sh | bash

  # или через Python (Windows / macOS / Linux)
  pip install codebase-memory-mcp
  ```

## Установка в одну команду

### Windows (PowerShell)

```powershell
irm https://raw.githubusercontent.com/kockers-development/codebase-memory-guard/main/scripts/install.ps1 | iex
```

### macOS и Linux

```sh
curl -fsSL https://raw.githubusercontent.com/kockers-development/codebase-memory-guard/main/scripts/install.sh | sh
```

### Через Antigravity CLI или Kockers Updater

```bash
agy plugin install https://github.com/kockers-development/codebase-memory-guard
```

Если у тебя уже установлен [kockers-updater](https://github.com/kockers-development/kockers-updater), плагин сам подключится и будет обновляться.

После установки перезапусти Antigravity — хук включится автоматически, а скилл `/codebase-memory` появится в списке скиллов и в `~/.agents/skills/codebase-memory`.

## Настройка (необязательно)

Плагин работает с настройками по умолчанию. Чтобы изменить порог или исключить проекты, создай `~/.gemini/config/codebase-memory-guard.json`:

```json
{
  "enabled": true,
  "minSourceFiles": 20,
  "ignore": ["sandbox-repo"]
}
```

Также поддерживаются переменные окружения:
- `CBM_GUARD_MIN_FILES` — порог исходных файлов (по умолчанию `20`).
- `CBM_CACHE_DIR` — нестандартная папка кэша `codebase-memory-mcp`.

## Ручная проверка и разработка

```bash
# Проверить текущий проект из терминала
node dist/hook.mjs --check .

# Сборка и тесты
npm run check
```

## Безопасность

Подробности — в [SECURITY.md](./SECURITY.md).

## Лицензия

[MIT](LICENSE)
