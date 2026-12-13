#!/usr/bin/env bash
set -euo pipefail

REPO_TAR_URL="https://github.com/bxfzzti/WiFidoctor/archive/refs/heads/main.tar.gz"
REPO_GIT_URL="https://github.com/bxfzzti/WiFidoctor.git"
SKILL_NAME="home-network-troubleshooter"
TARGET_MODE="auto"

usage() {
  cat <<'EOF'
WiFidoctor Skill 安装器 (macOS / Linux)

用法:
  install.sh [--target auto|gemini|claude|codex|all|project]

选项:
  --target auto     默认：安装到 ~/.gemini/config/skills，并自动同步已存在的 ~/.claude / ~/.codex 目录
  --target gemini   仅安装到 ~/.gemini/config/skills
  --target claude   仅安装到 ~/.claude/skills
  --target codex    仅安装到 ~/.codex/skills
  --target all      安装到以上全部 3 个全局 Skill 目录
  --target project  仅安装到当前项目的 ./.agents/skills
  -h, --help        显示帮助
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --target)
      if [ $# -lt 2 ]; then
        echo "❌ 缺少 --target 参数值" >&2
        exit 1
      fi
      TARGET_MODE="$2"
      shift 2
      ;;
    --target=*)
      TARGET_MODE="${1#--target=}"
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "❌ 未知参数：$1（用 --help 查看用法）" >&2
      exit 1
      ;;
  esac
done

case "$TARGET_MODE" in
  auto|gemini|claude|codex|all|project) ;;
  *)
    echo "❌ 不支持的 --target 值：$TARGET_MODE（可选：auto|gemini|claude|codex|all|project）" >&2
    exit 1
    ;;
esac

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

echo "=== WiFidoctor Skill 安装器 ==="
echo "1/2 正在从 GitHub 下载最新 $SKILL_NAME..."

SRC_DIR=""
if command -v curl >/dev/null 2>&1 && command -v tar >/dev/null 2>&1; then
  if curl -fsSL --connect-timeout 10 --max-time 45 "$REPO_TAR_URL" | tar -xz -C "$TMP_DIR" 2>/dev/null; then
    SRC_DIR="$(find "$TMP_DIR" -maxdepth 3 -type d -path "*/skills/$SKILL_NAME" | head -n 1 || true)"
  fi
fi

if [ -z "$SRC_DIR" ] || [ ! -d "$SRC_DIR" ]; then
  if command -v git >/dev/null 2>&1; then
    echo "   (tarball 拉取不可用，回退到 git clone...)"
    git clone --depth 1 --quiet "$REPO_GIT_URL" "$TMP_DIR/repo"
    SRC_DIR="$TMP_DIR/repo/skills/$SKILL_NAME"
  fi
fi

if [ -z "$SRC_DIR" ] || [ ! -d "$SRC_DIR" ]; then
  echo "❌ 安装失败：无法从 GitHub 拉取 skills/$SKILL_NAME（请检查网络或手动克隆 $REPO_GIT_URL）" >&2
  exit 1
fi

echo "2/2 正在安装到本地 Skill 目录 (target=$TARGET_MODE)..."
INSTALLED_PATHS=()

install_to() {
  local target_root="$1"
  mkdir -p "$target_root"
  rm -rf "$target_root/$SKILL_NAME"
  cp -R "$SRC_DIR" "$target_root/$SKILL_NAME"
  INSTALLED_PATHS+=("$target_root/$SKILL_NAME")
}

case "$TARGET_MODE" in
  auto)
    install_to "$HOME/.gemini/config/skills"
    [ -d "$HOME/.claude" ] && install_to "$HOME/.claude/skills"
    [ -d "$HOME/.codex" ] && install_to "$HOME/.codex/skills"
    ;;
  gemini)
    install_to "$HOME/.gemini/config/skills"
    ;;
  claude)
    install_to "$HOME/.claude/skills"
    ;;
  codex)
    install_to "$HOME/.codex/skills"
    ;;
  all)
    install_to "$HOME/.gemini/config/skills"
    install_to "$HOME/.claude/skills"
    install_to "$HOME/.codex/skills"
    ;;
  project)
    install_to "$(pwd)/.agents/skills"
    ;;
esac

echo
echo "✅ WiFidoctor Skill ($SKILL_NAME) 安装完成！"
echo "已安装到以下目录："
for p in "${INSTALLED_PATHS[@]}"; do
  echo "  - $p"
done

echo
echo "【接下来怎么使用？】"
echo "  1. 打开你的 AI 工具（Antigravity / Claude Code / Codex），新开一个对话即可自动加载该 Skill。"
echo "  2. 直接发送一句话，或粘贴任意测速网站/本地诊断输出即可开始定界与路由器调优："
echo "     帮我优化一下网速并调优路由器参数"
