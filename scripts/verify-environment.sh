#!/usr/bin/env bash
# Verifies the studio works in THIS session. Prints PASS/WARN/FAIL per capability.
#   bash scripts/verify-environment.sh          # full (includes a template build + playtest, ~1 min)
#   bash scripts/verify-environment.sh --quick  # tools + skills only (~5 s)
set -uo pipefail
cd "$(dirname "$0")/.."
QUICK=0; [[ "${1:-}" == "--quick" ]] && QUICK=1
fail=0
pass() { printf '  \033[32mPASS\033[0m %s\n' "$1"; }
warn() { printf '  \033[33mWARN\033[0m %s\n' "$1"; }
bad()  { printf '  \033[31mFAIL\033[0m %s\n' "$1"; fail=1; }
have() { command -v "$1" >/dev/null 2>&1; }

echo "Toolchain"
have node && [[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ]] && pass "node $(node -v)" || bad "node >= 20 missing"
have npm && pass "npm $(npm -v)" || bad "npm missing"
have python3 && pass "$(python3 --version)" || warn "python3 missing"
have git && pass "$(git --version)" || bad "git missing"
have ffmpeg && pass "ffmpeg (audio/video pipeline)" || warn "ffmpeg missing: audio optimization unavailable"
python3 -c "import PIL" 2>/dev/null && pass "Pillow" || warn "Pillow missing"
have blender && pass "blender (headless)" || warn "blender not installed here (expected in cloud; local machine handles Blender work)"

echo "Browser automation"
PW_NODE=$(npm root -g)/playwright
if node -e "require('$PW_NODE')" 2>/dev/null || node -e "require('playwright')" 2>/dev/null; then
  pass "playwright $(node -p "require('$PW_NODE/package.json').version" 2>/dev/null || echo '?') (global)"
  NODE_PATH=$(npm root -g) node -e "
    const { chromium } = require('playwright');
    (async () => { const b = await chromium.launch(); const p = await b.newPage();
      const gl = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
      const gpu = await p.evaluate(() => !!navigator.gpu); await b.close();
      console.log(JSON.stringify({ gl, gpu })); })().catch(e => { console.log(JSON.stringify({ err: e.message })); });
  " > /tmp/studio-gl.json 2>/dev/null
  grep -q '"gl":true' /tmp/studio-gl.json && pass "Chromium launches; WebGL2 available (software rendering in cloud)" || bad "Chromium/WebGL2 check failed: $(cat /tmp/studio-gl.json)"
  grep -q '"gpu":true' /tmp/studio-gl.json && pass "WebGPU available" || warn "WebGPU unavailable in headless Chromium (WebGL2 only)"
else
  bad "playwright not found (cloud image ships it at /opt/pw-browsers)"
fi

echo "Claude Code configuration"
[[ -f CLAUDE.md ]] && pass "CLAUDE.md" || bad "CLAUDE.md missing"
n_skills=$(find .claude/skills -mindepth 2 -maxdepth 2 -name SKILL.md | wc -l)
[[ $n_skills -ge 130 ]] && pass "$n_skills skills in .claude/skills" || bad "only $n_skills skills (expected >= 130)"
for s in studio-router gamedev-router threejs-game-director web-game-playtest playtest-game rollback-netcode; do
  [[ -f .claude/skills/$s/SKILL.md ]] || bad "skill $s missing"
done
node scripts/install-skills.mjs --check >/dev/null 2>&1 && pass "vendored skills match skills-lock.json" || warn "vendored skills differ from lock (run: node scripts/install-skills.mjs --check)"
n_agents=$(ls .claude/agents/*.md 2>/dev/null | wc -l)
[[ $n_agents -ge 11 ]] && pass "$n_agents agents in .claude/agents" || bad "agents missing ($n_agents)"
node scripts/sync-shared.mjs --check >/dev/null && pass "playtest harness copies in sync" || bad "harness copies out of sync (node scripts/sync-shared.mjs)"

echo "Secrets hygiene"
if git ls-files | grep -E '(^|/)\.env($|\.)|\.dev\.vars$|\.pem$|id_rsa' | grep -v '\.env\.example$' >/dev/null; then bad "secret-like files are tracked by git"; else pass "no secret-like files tracked"; fi

if [[ $QUICK -eq 0 ]]; then
  echo "Template smoke test (2d-phaser: unit + build + playtest)"
  if node scripts/run-playtest.mjs templates/2d-phaser >/tmp/studio-playtest.log 2>&1; then
    pass "2d-phaser template: typecheck, unit tests, build, playtest (report in studio/reports/2d-phaser/)"
  else
    bad "2d-phaser template verification failed (see /tmp/studio-playtest.log)"
  fi
fi

echo
[[ $fail -eq 0 ]] && echo "Studio environment: OK" || echo "Studio environment: PROBLEMS FOUND"
exit $fail
