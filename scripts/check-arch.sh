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
# npm packages are excluded from the dependency-cruiser graph, so this rule is a
# grep: contexts schedule jobs through the JobQueue port
# (packages/api/src/jobs/registry.ts); only the pg-boss adapter, its tests and
# the server's composition root / worker import pg-boss.
echo "▸ pg-boss-behind-the-job-port"
offenders=$(grep -rlE "from ['\"]pg-boss['\"]|import\(['\"]pg-boss['\"]\)" packages apps --include='*.ts' --include='*.tsx' \
  --exclude-dir=node_modules --exclude-dir=dist \
  | grep -vE '^(packages/api/src/jobs/(pg-boss\.ts|__tests__/)|apps/server/src/(compose|worker)\.ts$)' || true)
if [ -n "$offenders" ]; then
  echo "$offenders" | sed 's/^/  error pg-boss-behind-the-job-port: /'
  echo "  Schedule jobs through the JobQueue port (packages/api/src/jobs/registry.ts)."
  status=1
else
  echo "✔ pg-boss is imported only behind the job port"
fi

# Native: cache invalidation lives in each feature's keys.ts. A mutation calls
# invalidate<Feature>(); it never builds query keys for invalidateQueries itself.
echo "▸ native: invalidateQueries only in features/*/keys.ts"
if grep -rn "invalidateQueries(" apps/native --include='*.ts' --include='*.tsx' \
  --exclude-dir=node_modules --exclude-dir=__tests__ --exclude-dir=jest-mocks |
  grep -vE '^apps/native/features/[^/]+/keys\.ts:'; then
  echo "✘ call a feature's invalidate helper (features/<feature>/keys.ts) instead"
  status=1
else
  echo "✔ ok"
fi

# Native: no type folders at the app root; code lives in features/ or shared/.
echo "▸ native: no horizontal folders"
if find apps/native/components apps/native/hooks apps/native/utils \
  apps/native/lib apps/native/contexts -type f 2>/dev/null | grep .; then
  echo "✘ move these files into a feature (features/<name>/) or shared/"
  status=1
else
  echo "✔ ok"
fi

# Web cache invalidation lives in each admin area's keys.ts, so every query a
# mutation touches is listed in one place. Tests may stub it.
web_invalidations=$(grep -rn --include='*.ts' --include='*.tsx' 'invalidateQueries(' apps/web/src \
  | grep -v -E '/keys\.ts:|\.test\.tsx?:' || true)
if [ -n "$web_invalidations" ]; then
  echo "▸ invalidateQueries( outside keys.ts in apps/web/src:"
  echo "$web_invalidations"
  status=1
fi
# The web app is vertical: no horizontal junk-drawer folders.
for dir in components hooks utils lib; do
  if [ -d "apps/web/src/$dir" ]; then
    echo "▸ apps/web/src/$dir/ is a horizontal folder. Move its code to a vertical or shared/."
    status=1
  fi
done
exit $status
