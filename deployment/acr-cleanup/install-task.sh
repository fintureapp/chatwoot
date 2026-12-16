#!/usr/bin/env bash
# Cria (ou recria) a ACR Task semanal de limpeza de imagens num registro.
#
#   ./install-task.sh <registro> [dry-run|apagar]
#
# dry-run (padrão): a task só registra no log o que apagaria.
# apagar: a task apaga de verdade.
#
# Variáveis opcionais: KEEP, MIN_AGE_DAYS, MAX_DELETE e SCHEDULE (cron em UTC;
# padrão segunda 09:00 UTC = 06:00 em Brasília) e AZ.
set -euo pipefail
# No Git Bash do Windows, impede que /dev/null e /subscriptions/... virem caminhos C:...
export MSYS2_ARG_CONV_EXCL="/dev/null;/subscriptions"

REGISTRY=${1:?uso: $0 <registro> [dry-run|apagar]}
MODE=${2:-dry-run}
TASK=limpeza-imagens
# No Windows com o az instalado via pip, use AZ="python -m azure.cli": o
# launcher "az" quebra argumentos com espaço (como o cron).
AZ=${AZ:-az}
SCHEDULE=${SCHEDULE:-"0 9 * * 1"}

case "$MODE" in
  dry-run) DRY_RUN=1 ;;
  apagar) DRY_RUN=0 ;;
  *) echo "modo inválido: $MODE" >&2; exit 1 ;;
esac

HERE=$(cd "$(dirname "$0")" && pwd)
SUBSCRIPTION=$($AZ account show --query id -o tsv | tr -d '\r')
REGISTRY_ID=$($AZ acr show -n "$REGISTRY" --query id -o tsv | tr -d '\r')
SCRIPT_B64=$(base64 -w0 < "$HERE/acr_cleanup.py")

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cat > "$TMP/task.yaml" <<YAML
version: v1.1.0
stepTimeout: 3300
steps:
  - cmd: mcr.microsoft.com/azure-cli bash -c "set -e; az login --identity --only-show-errors > /dev/null; az account set -s $SUBSCRIPTION; az config set extension.use_dynamic_install=yes_without_prompt --only-show-errors; echo $SCRIPT_B64 | base64 -d > /tmp/acr_cleanup.py; python3 /tmp/acr_cleanup.py"
    env:
      - REGISTRY=$REGISTRY
      - SUBSCRIPTION=$SUBSCRIPTION
      - KEEP=${KEEP:-15}
      - MIN_AGE_DAYS=${MIN_AGE_DAYS:-60}
      - MAX_DELETE=${MAX_DELETE:-200}
      - DRY_RUN=$DRY_RUN
YAML

if $AZ acr task show -r "$REGISTRY" -n "$TASK" -o none 2>/dev/null; then
  $AZ acr task update -r "$REGISTRY" -n "$TASK" --file "$TMP/task.yaml" -o none
  # "t1" é o nome que o az dá ao timer criado com --schedule. Reaplicar o mesmo
  # cron falha com DuplicateTimerTriggersNotSupported, então só muda se diferir.
  CURRENT=$($AZ acr task show -r "$REGISTRY" -n "$TASK" --query "trigger.timerTriggers[0].schedule" -o tsv | tr -d '\r')
  if [ "$CURRENT" != "$SCHEDULE" ]; then
    $AZ acr task timer update -r "$REGISTRY" -n "$TASK" --timer-name t1 --schedule "$SCHEDULE" -o none
  fi
else
  $AZ acr task create -r "$REGISTRY" -n "$TASK" --context /dev/null --file "$TMP/task.yaml" \
    --schedule "$SCHEDULE" --assign-identity --timeout 3600 -o none
fi

# Permissões da identidade da task: ler o que está em uso na assinatura e
# listar/apagar imagens só neste registro.
PRINCIPAL=$($AZ acr task show -r "$REGISTRY" -n "$TASK" --query identity.principalId -o tsv | tr -d '\r')
for assignment in "Reader|/subscriptions/$SUBSCRIPTION" "AcrPull|$REGISTRY_ID" "AcrDelete|$REGISTRY_ID"; do
  role=${assignment%%|*}
  scope=${assignment#*|}
  $AZ role assignment create --assignee-object-id "$PRINCIPAL" --assignee-principal-type ServicePrincipal \
    --role "$role" --scope "$scope" -o none
done

echo "task $TASK em $REGISTRY: modo=$MODE agenda='$SCHEDULE' (UTC)"
echo "rodar agora: az acr task run -r $REGISTRY -n $TASK"
