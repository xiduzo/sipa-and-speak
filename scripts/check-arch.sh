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
# The db root entry must not re-export tables: a barrel there would let any
# context reach every table through "@sip-and-speak/db" and bypass the
# table-ownership rules above. dependency-cruiser cannot tell a re-export from
# an import, so check the source.
echo "▸ db-root-exports-no-tables"
# Catches `export * from "./schema"`, `export { t } from "./schema/x"` (also
# multi-line) and re-exporting the `schema` namespace object itself.
if grep -nE "^(export|\}).*from ['\"]\./schema|^export \{[^}]*\bschema\b|^export (default |const [a-zA-Z]+ = )?schema\b" packages/db/src/index.ts; then
  echo "  error db-root-exports-no-tables: packages/db/src/index.ts re-exports the schema. Import tables from @sip-and-speak/db/schema/<context>."
  status=1
else
  echo "✔ packages/db/src/index.ts exports no tables"
fi
exit $status
