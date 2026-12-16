# Limpeza de imagens dos registros (ACR)

Os dois registros Basic (`acrfinturechat` e `acrfaturdqhuctyuncymo`) passaram dos 10 GB incluídos
no plano. No Basic não existe política de retenção automática (é recurso do Premium), então a
limpeza roda como uma ACR Task semanal chamada `limpeza-imagens`, que executa o `acr_cleanup.py`
dentro da imagem `mcr.microsoft.com/azure-cli` com a identidade gerenciada da própria task.

## Regra

Em cada repositório, uma imagem com tag só é apagada se atender a **todas** as condições:

- não está entre as `KEEP` (15) mais recentes;
- foi atualizada há mais de `MIN_AGE_DAYS` (60) dias;
- não é usada por nenhum Container App (template e revisões ativas), Container Apps Job, Container
  Instance, Web App ou Function App da assinatura, seja por tag ou por digest;
- não está travada (`az acr repository update --delete-enabled false`).

O que está em uso é lido da assinatura a cada execução, sem lista fixa para manter. Imagens sem
tag nunca são apagadas: podem ser parte de uma imagem multi-arquitetura ou um push em andamento.
Se nenhuma imagem do registro aparecer em uso (por exemplo, por falta de permissão), ou se a
execução for apagar mais de `MAX_DELETE` (200), o script aborta sem apagar nada.

Para guardar uma imagem específica para sempre, trave-a:

```bash
az acr repository update -n <registro> --image <repo>:<tag> --delete-enabled false
```

## Rodar o modo de teste local

```bash
REGISTRY=acrfinturechat DRY_RUN=1 python acr_cleanup.py
```

## Instalar ou atualizar a task

```bash
./install-task.sh <registro> dry-run   # a task só lista o que apagaria
./install-task.sh <registro> apagar    # a task apaga de verdade
az acr task run -r <registro> -n limpeza-imagens   # executar agora
az acr task logs -r <registro>                     # ver a última execução
```

A agenda padrão é segunda às 09:00 UTC (06:00 em Brasília). O instalador dá à identidade da task
`Reader` na assinatura (para ver o que está em uso) e `AcrPull` + `AcrDelete` só no registro.

No Windows com o `az` instalado via pip, rode com `AZ="python -m azure.cli"`: o launcher `az`
quebra argumentos com espaço, como o cron.

Os resource groups dos dois registros têm lock `CanNotDelete`. Ele protege os recursos do Azure,
mas não impede apagar imagens, que é operação de plano de dados.
