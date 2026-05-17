#!/bin/bash
# ============================================================================
# MITRA - Geração automática de types do banco de dados (TD-004/TD-019)
# ============================================================================
# Gera types TypeScript a partir do schema real do Supabase.
# Substitui a manutenção manual do types/database.ts.
#
# Requisitos:
#   - supabase CLI instalado (npm i -g supabase)
#   - SUPABASE_PROJECT_REF definido (ou usar --project-id)
#   - SUPABASE_ACCESS_TOKEN definido (ou estar logado via supabase login)
#
# Uso:
#   ./scripts/gen-types.sh
#   ./scripts/gen-types.sh --local  (gera a partir do DB local)
# ============================================================================

set -euo pipefail

OUTPUT_FILE="supabase/functions/_shared/types/database.ts"
HEADER="// ============================================================================
// MITRA - Auto-generated Database Types
// ============================================================================
// GERADO AUTOMATICAMENTE por scripts/gen-types.sh
// NÃO EDITAR MANUALMENTE — rode o script para atualizar.
// Última geração: $(date -u +"%Y-%m-%dT%H:%M:%SZ")
// ============================================================================
"

# Criar diretório se não existir
mkdir -p "$(dirname "$OUTPUT_FILE")"

echo "Gerando types do banco de dados..."

if [[ "${1:-}" == "--local" ]]; then
  echo "Modo: banco de dados local"
  npx supabase gen types typescript --local > "$OUTPUT_FILE.tmp"
else
  echo "Modo: projeto remoto"
  if [[ -z "${SUPABASE_PROJECT_REF:-}" ]]; then
    echo "Erro: SUPABASE_PROJECT_REF não definido."
    echo "Defina a variável ou use --local para gerar a partir do DB local."
    exit 1
  fi
  npx supabase gen types typescript --project-id "$SUPABASE_PROJECT_REF" > "$OUTPUT_FILE.tmp"
fi

# Adicionar header e mover para destino final
echo "$HEADER" > "$OUTPUT_FILE"
cat "$OUTPUT_FILE.tmp" >> "$OUTPUT_FILE"
rm "$OUTPUT_FILE.tmp"

echo "Types gerados em: $OUTPUT_FILE"
echo "Linhas: $(wc -l < "$OUTPUT_FILE")"
