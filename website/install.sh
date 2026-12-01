#!/usr/bin/env bash
set -euo pipefail

REPO_URL="https://github.com/bxfzzti/WiFidoctor.git"
SKILL_NAME="home-network-troubleshooter"
TMP_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

echo "=== WiFidoctor Skill 安装器 ==="
echo "1/2 正在从 GitHub 拉取最新 $SKILL_NAME..."
git clone --depth 1 --quiet "$REPO_URL" "$TMP_DIR/repo"

SRC_DIR="$TMP_DIR/repo/skills/$SKILL_NAME"
if [ ! -d "$SRC_DIR" ]; then
  echo "❌ 安装失败：未在仓库中找到 skills/$SKILL_NAME" >&2
  exit 1
fi

echo "2/2 正在安装到本地 Skill 目录..."
INSTALLED_PATHS=()

install_to() {
  local target_root="$1"
  mkdir -p "$target_root"
  rm -rf "$target_root/$SKILL_NAME"
  cp -R "$SRC_DIR" "$target_root/$SKILL_NAME"
  INSTALLED_PATHS+=("$target_root/$SKILL_NAME")
}

# 默认安装到 Antigravity / Gemini Skill 目录
install_to "$HOME/.gemini/config/skills"

# 若已安装 Claude Code 或 Codex，同步安装到对应目录
[ -d "$HOME/.claude" ] && install_to "$HOME/.claude/skills"
[ -d "$HOME/.codex" ] && install_to "$HOME/.codex/skills"

echo
echo "✅ WiFidoctor Skill ($SKILL_NAME) 安装完成！"
echo "已安装到以下目录："
for p in "${INSTALLED_PATHS[@]}"; do
  echo "  - $p"
done

echo
echo "【接下来怎么使用？】"
echo "  1. 打开你的 AI 编程/对话工具（Antigravity / Claude Code / Codex），新开一个对话即可自动加载该 Skill。"
echo "  2. 直接对 AI 发一句话即可开始排查："
echo "     帮我优化一下网速"
echo "     （或直接把你在 https://speedtest.dayai.vip 复制的测速结果粘贴发给 AI）"
