// LEAF scenario aim_resolver_gaps: cones, the 4 deg gaps, the level-view tolerance and the button block, on a synthetic start pose.
// Pure: no scene, camera or clock; the rows come from PureChecks.ts (the same code runs under Node).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {aimResolverRows} from "./PureChecks"

const TAG = "PANDANG_TEST aim_resolver_gaps"

@component
export class AimResolverGapsScenario extends Scenario {
  async run(): Promise<void> {
    const rows = aimResolverRows()
    let passed = 0
    for (const r of rows) {
      print(TAG + " " + (r.ok ? "OK " : "FAIL ") + r.name + " | " + r.detail)
      if (r.ok) passed++
    }
    print(TAG + " summary " + passed + "/" + rows.length)
    expect(rows.length > 0, "rows produced").toBe(true)
    for (const r of rows) expect(r.ok, r.name + ": " + r.detail).toBe(true)
  }
}
