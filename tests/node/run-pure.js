// Prints every row of the pure checks and exits non-zero on any failure.
const path = require("path")
const p = require(path.join(process.argv[2], "Tests", "PureChecks.js"))
let fails = 0
for (const [id, rows] of [["model_reference", p.modelReferenceRows()], ["aim_resolver_gaps", p.aimResolverRows()]]) {
  let ok = 0
  for (const r of rows) {
    if (r.ok) ok++
    else fails++
    console.log(`${id} ${r.ok ? "OK  " : "FAIL"} ${r.name} | ${r.detail}`)
  }
  console.log(`${id} summary ${ok}/${rows.length}`)
}
process.exit(fails ? 1 : 0)
