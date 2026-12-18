#!/usr/bin/env python3
"""Limpeza de imagens antigas de um Azure Container Registry.

Apaga, por repositório, os manifests com tag que atendem a TODAS as condições:
  - não estão entre os KEEP mais recentes do repositório;
  - foram atualizados há mais de MIN_AGE_DAYS dias;
  - não são usados por nenhum Container App (template e revisões ativas),
    Container Apps Job, Container Instance, Web App ou Function App da
    assinatura;
  - não estão travados contra exclusão (deleteEnabled=false).

Manifests sem tag nunca são apagados: podem ser filhos de imagens
multi-arquitetura, atestações ou um push em andamento.

Variáveis de ambiente:
  REGISTRY       nome do registro (obrigatório)
  KEEP           quantas imagens mais recentes manter por repositório (padrão 15)
  MIN_AGE_DAYS   idade mínima para apagar, em dias (padrão 60)
  MAX_DELETE     teto de exclusões por execução; acima disso aborta (padrão 200)
  DRY_RUN        "1" só lista o que seria apagado (padrão); "0" apaga de verdade
  SUBSCRIPTION   assinatura onde procurar o que está em uso (padrão: a atual)
"""

import json
import os
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

REGISTRY = os.environ.get("REGISTRY", "").strip()
KEEP = int(os.environ.get("KEEP", "15"))
MIN_AGE_DAYS = int(os.environ.get("MIN_AGE_DAYS", "60"))
MAX_DELETE = int(os.environ.get("MAX_DELETE", "200"))
DRY_RUN = os.environ.get("DRY_RUN", "1") != "0"
SUBSCRIPTION = os.environ.get("SUBSCRIPTION", "").strip()

AZ = shutil.which("az") or "az"


def az(*args):
    cmd = [AZ, *args, "-o", "json"]
    if SUBSCRIPTION and args[0] not in ("acr",):
        cmd += ["--subscription", SUBSCRIPTION]
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        raise RuntimeError(f"falhou: az {' '.join(args)}\n{result.stderr.strip()}")
    return json.loads(result.stdout) if result.stdout.strip() else None


def images_of(template):
    template = template or {}
    containers = (template.get("containers") or []) + (template.get("initContainers") or [])
    return [c.get("image") for c in containers if c.get("image")]


def images_in_use():
    """Todas as referências de imagem usadas hoje na assinatura."""
    refs = []
    apps = az("containerapp", "list")
    for app in apps:
        refs += images_of(app["properties"].get("template"))

    def active_revision_images(app):
        revisions = az("containerapp", "revision", "list", "-n", app["name"], "-g", app["resourceGroup"])
        out = []
        for rev in revisions:
            if rev["properties"].get("active"):
                out += images_of(rev["properties"].get("template"))
        return out

    with ThreadPoolExecutor(max_workers=8) as pool:
        for found in pool.map(active_revision_images, apps):
            refs += found

    for job in az("containerapp", "job", "list"):
        refs += images_of(job["properties"].get("template"))

    for group in az("container", "list"):
        refs += [c.get("image") for c in group.get("containers") or [] if c.get("image")]

    for site in az("webapp", "list") + az("functionapp", "list"):
        fx = ((site.get("siteConfig") or {}).get("linuxFxVersion") or "")
        if fx.upper().startswith("DOCKER|"):
            refs.append(fx.split("|", 1)[1])
    return refs, len(apps)


def parse_ref(ref, login_server):
    """'registro.azurecr.io/repo:tag' ou '...@sha256:..' -> (repo, tag, digest)."""
    if not ref.lower().startswith(login_server + "/"):
        return None
    rest = ref[len(login_server) + 1:]
    if "@" in rest:
        repo, digest = rest.split("@", 1)
        return repo, None, digest
    if ":" in rest:
        repo, tag = rest.rsplit(":", 1)
        return repo, tag, None
    return rest, "latest", None


def parse_time(value):
    # A ACR devolve até 7 casas de fração ("...56.1234567Z"); os segundos bastam.
    return datetime.fromisoformat(value[:19]).replace(tzinfo=timezone.utc)


def main():
    if not REGISTRY:
        sys.exit("defina REGISTRY")

    login_server = az("acr", "show", "-n", REGISTRY)["loginServer"].lower()
    refs, app_count = images_in_use()

    in_use_tags, in_use_digests = {}, {}
    for ref in refs:
        parsed = parse_ref(ref.strip(), login_server)
        if not parsed:
            continue
        repo, tag, digest = parsed
        if tag:
            in_use_tags.setdefault(repo, set()).add(tag)
        if digest:
            in_use_digests.setdefault(repo, set()).add(digest)

    # Trava de segurança: se não enxergamos nenhum uso do registro, algo está
    # errado (permissão, assinatura) e apagar seria às cegas.
    if not in_use_tags and not in_use_digests:
        sys.exit(f"nenhuma imagem de {login_server} em uso encontrada "
                 f"({app_count} container apps vistos); abortando por segurança")

    cutoff = datetime.now(timezone.utc) - timedelta(days=MIN_AGE_DAYS)
    to_delete = []

    print(f"registro={login_server} keep={KEEP} min_age_days={MIN_AGE_DAYS} "
          f"dry_run={DRY_RUN} container_apps={app_count}")

    for repo in az("acr", "repository", "list", "-n", REGISTRY):
        manifests = az("acr", "manifest", "list-metadata", "-r", REGISTRY, "-n", repo) or []
        tagged = [m for m in manifests if m.get("tags")]
        tagged.sort(key=lambda m: m.get("lastUpdateTime") or m["createdTime"], reverse=True)

        used_tags = in_use_tags.get(repo, set())
        used_digests = in_use_digests.get(repo, set())
        kept_in_use = 0
        candidates = []

        for index, m in enumerate(tagged):
            in_use = m["digest"] in used_digests or bool(used_tags & set(m["tags"]))
            locked = (m.get("changeableAttributes") or {}).get("deleteEnabled") is False
            updated = parse_time(m.get("lastUpdateTime") or m["createdTime"])
            if in_use:
                kept_in_use += 1
            if index < KEEP or in_use or locked or updated > cutoff:
                continue
            candidates.append(m)

        missing = [t for t in used_tags if not any(t in m["tags"] for m in tagged)]
        print(f"  {repo}: {len(manifests)} manifests, {len(tagged)} com tag, "
              f"{kept_in_use} em uso, {len(candidates)} para apagar")
        for t in missing:
            print(f"    AVISO: tag em uso {repo}:{t} não existe no registro")

        for m in candidates:
            when = (m.get("lastUpdateTime") or m["createdTime"])[:10]
            print(f"    - {repo}@{m['digest'][:19]} tags={','.join(m['tags'])} atualizado={when}")
            to_delete.append(f"{repo}@{m['digest']}")

    print(f"total para apagar: {len(to_delete)}")
    if len(to_delete) > MAX_DELETE:
        sys.exit(f"{len(to_delete)} exclusões passam do teto MAX_DELETE={MAX_DELETE}; abortando")
    if DRY_RUN:
        print("DRY_RUN=1: nada foi apagado")
        return

    failures = 0
    for image in to_delete:
        try:
            az("acr", "repository", "delete", "-n", REGISTRY, "--image", image, "--yes")
            print(f"apagado {image}")
        except RuntimeError as error:
            failures += 1
            print(f"ERRO ao apagar {image}: {error}", file=sys.stderr)
    if failures:
        sys.exit(f"{failures} exclusões falharam")


if __name__ == "__main__":
    main()
