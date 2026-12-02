#!/usr/bin/env sh
set -eu

REPO="kockers-development/codebase-memory-guard"
PLUGIN_NAME="codebase-memory-guard"
PLUGIN_DIR="${HOME}/.gemini/config/plugins/${PLUGIN_NAME}"
AGENTS_SKILLS_DIR="${HOME}/.agents/skills"
CONFIG_FILE="${HOME}/.gemini/config/config.json"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20+ не найден в PATH. Установи Node.js и повтори запуск." >&2
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Требуется Node.js 20 или новее (найдена $(node -v))." >&2
  exit 1
fi

mkdir -p "$(dirname "$PLUGIN_DIR")" "$AGENTS_SKILLS_DIR"

if command -v git >/dev/null 2>&1; then
  if [ -d "$PLUGIN_DIR/.git" ]; then
    echo "Обновляю ${PLUGIN_NAME}..."
    git -C "$PLUGIN_DIR" pull --ff-only
  else
    rm -rf "$PLUGIN_DIR"
    echo "Устанавливаю ${PLUGIN_NAME} из GitHub..."
    git clone --depth 1 "https://github.com/${REPO}.git" "$PLUGIN_DIR"
  fi
else
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "$TMP_DIR"' EXIT
  echo "Скачиваю архив ${PLUGIN_NAME}..."
  curl -fsSL "https://github.com/${REPO}/archive/refs/heads/main.tar.gz" | tar -xz -C "$TMP_DIR"
  rm -rf "$PLUGIN_DIR"
  mv "$TMP_DIR/${PLUGIN_NAME}-main" "$PLUGIN_DIR"
fi

rm -rf "${AGENTS_SKILLS_DIR}/codebase-memory"
cp -R "${PLUGIN_DIR}/skills/codebase-memory" "${AGENTS_SKILLS_DIR}/codebase-memory"

if [ -f "$CONFIG_FILE" ]; then
  node -e '
    const fs = require("node:fs");
    const [file, name] = process.argv.slice(1);
    const cfg = JSON.parse(fs.readFileSync(file, "utf8"));
    cfg.plugins = cfg.plugins || {};
    if (!cfg.plugins[name]) {
      cfg.plugins[name] = { enabled: true };
      fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + "\n", "utf8");
    }
  ' "$CONFIG_FILE" "$PLUGIN_NAME"
fi

echo "Готово: $PLUGIN_DIR"
echo "Скилл /codebase-memory скопирован в ${AGENTS_SKILLS_DIR}/codebase-memory"
if ! command -v codebase-memory-mcp >/dev/null 2>&1 && [ ! -x "${HOME}/.local/bin/codebase-memory-mcp" ]; then
  echo "Подсказка: сам MCP-сервер codebase-memory-mcp пока не найден. Поставь его по инструкции: https://github.com/DeusData/codebase-memory-mcp"
fi
echo "Перезапусти Antigravity — хук и скилл заработают автоматически."
