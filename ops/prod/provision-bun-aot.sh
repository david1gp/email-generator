#!/usr/bin/env bash
# One-time host provisioning (as root on contentoren-server): shared Bun for the app user + bun-aot-run.
set -euo pipefail
cd /servers/contentoren-server
shared/install-bun.sh email-generator
shared/install-bun-aot-run.sh
