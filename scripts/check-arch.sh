#!/usr/bin/env bash
# Runs the dependency-cruiser architecture rules once per workspace, because
# native and web both use an "@/" path alias with a different root.
set -euo pipefail
cd "$(dirname "$0")/.."
cfg=.dependency-cruiser.cjs
status=0
run() {
  echo "▸ $*"
  bunx depcruise "$@" --config "$cfg" --output-type err || status=1
}
# Clients: stop at the package edge. Only the edge into packages/ matters here.
run apps/native --ts-config apps/native/tsconfig.json --do-not-follow "node_modules|^packages/"
run apps/web/src --ts-config apps/web/tsconfig.json --do-not-follow "node_modules|^packages/"
# Server side: every package plus the server app.
run packages apps/server --ts-config tsconfig.json
exit $status
