# Checks, tests and builds web/vis.wasm and web/shapes.wasm inside the Blood container.
$ErrorActionPreference = 'Stop'
docker build -q -t blood-vis $PSScriptRoot
if ($LASTEXITCODE) { exit $LASTEXITCODE }
# The shapes need form.blood next to them, and have a package of their own so a new shape never changes vis.wasm.
# A file that came out the same keeps its date: the page files every split song under the date of vis.wasm.
$parts = [ordered]@{ vis = 'blood/*.blood'; shapes = 'blood/form.blood blood/shapes/*.blood' }
foreach ($part in $parts.Keys) {
  docker run --rm -v "${PSScriptRoot}:/work" -v "blood-vis-db-${part}:/db" -e BLOOD_DB=/db blood-vis sh -c "mkdir /tmp/$part && cp $($parts[$part]) /tmp/$part && cd /tmp/$part && blood check && blood test && blood build $part --target wasm32-unknown-unknown --emit cdylib -o /tmp/$part.wasm && (cmp -s /tmp/$part.wasm /work/web/$part.wasm || cp /tmp/$part.wasm /work/web/$part.wasm)"
  if ($LASTEXITCODE) { exit $LASTEXITCODE }
}
