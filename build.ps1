# Checks, tests and builds web/vis.wasm inside the Blood container.
$ErrorActionPreference = 'Stop'
docker build -q -t blood-vis $PSScriptRoot
if ($LASTEXITCODE) { exit $LASTEXITCODE }
docker run --rm -v "${PSScriptRoot}/blood:/work" -v "${PSScriptRoot}/web:/web" -v blood-vis-db:/db -e BLOOD_DB=/db blood-vis sh -c 'blood check && blood test && blood build vis --target wasm32-unknown-unknown --emit cdylib -o /web/vis.wasm'
exit $LASTEXITCODE
