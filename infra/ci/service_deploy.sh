#!/usr/bin/env bash
set -euo pipefail
set +x
[[ "$JOB_NAME" == peachtalk-ec2-ci && "$DEPLOY_USER" == ubuntu ]]
python3.11 - <<'PY'
import json,os,sys
sys.path.insert(0,'infra/ci')
from service_images import validate
validate(json.load(open('.ci-state/service-manifest.json')),os.environ['ADMIN_CHECKOUT_SHA'],os.environ['ADMIN_SOURCE_BUILD'])
PY
# Credentials and rendered Compose never enter Jenkins archives.
private_dir="$(mktemp -d)"
trap 'rm -rf -- "$private_dir"' EXIT
chmod 700 "$private_dir"
cp infra/ci/{deploy_services.py,deploy_backend.py,service_images.py} "$private_dir/"
cp .ci-state/service-manifest.json "$private_dir/"
printf '%s' "$ADMIN_GIT_USER" > "$private_dir/git-user"
printf '%s' "$ADMIN_GIT_PASSWORD" > "$private_dir/git-password"
chmod 600 "$private_dir"/*
tar -C "$private_dir" -cf - . | ssh -o BatchMode=yes -o IdentitiesOnly=yes \
  -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$DEPLOY_KNOWN_HOSTS" \
  -i "$DEPLOY_KEY" "$DEPLOY_USER@k15c109.p.ssafy.io" \
  'set -eu; umask 077; task_dir=$(mktemp -d /var/tmp/peachtalk-service-deploy.XXXXXX); trap '\''rm -rf -- "$task_dir"'\'' EXIT; tar -xf - -C "$task_dir"; cd "$task_dir"; printf '\''#!/bin/sh\ncase "$1" in *Username*) cat "$(dirname "$0")/git-user";; *) cat "$(dirname "$0")/git-password";; esac\n'\'' > askpass; chmod 700 askpass; export GIT_ASKPASS="$task_dir/askpass" GIT_TERMINAL_PROMPT=0; python3 deploy_services.py service-manifest.json --mode deploy' \
  > .ci-state/service-result.json
cat .ci-state/service-result.json
