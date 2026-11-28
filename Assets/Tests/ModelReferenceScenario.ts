// LEAF scenario model_reference: the TS AttentionModel matches the reference model on every timeline (coverage within 0.001, nods and chimes exact) and the number floors.
// Pure: no scene, camera or clock; the rows come from PureChecks.ts (the same code runs under Node).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {modelReferenceRows} from "./PureChecks"

const TAG = "PANDANG_TEST model_reference"

@component
export class ModelReferenceScenario extends Scenario {
  async run(): Promise<void> {
    const rows = modelReferenceRows()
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
