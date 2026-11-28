// LEAF scenario index for Pandang. Scenarios are instantiated by the LEAF scenario manager when run.

import {scenariosIndex, ScenarioIndexEntry} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {IKHeadProbeScenario} from "./IKHeadProbeScenario"
import {StartSpawnsArcScenario} from "./StartSpawnsArcScenario"
import {ViewRigGazeProbeScenario} from "./ViewRigGazeProbeScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioIndexEntry[] = [
    {id: "start_spawns_arc", typename: StartSpawnsArcScenario.getTypeName()},
    {id: "probe_viewrig_gaze", typename: ViewRigGazeProbeScenario.getTypeName()},
    {id: "probe_ik_head", typename: IKHeadProbeScenario.getTypeName()}
  ]
}
