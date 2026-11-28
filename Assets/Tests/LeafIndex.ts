// LEAF scenario index for Pandang. Scenarios are instantiated by the LEAF scenario manager when run.

import {scenariosIndex, ScenarioIndexEntry} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {AimResolverGapsScenario} from "./AimResolverGapsScenario"
import {AudioCuesQueueScenario} from "./AudioCuesQueueScenario"
import {BrollCaptureScenario} from "./BrollCaptureScenario"
import {DemoTake1Scenario} from "./DemoTake1Scenario"
import {DemoTake2Scenario} from "./DemoTake2Scenario"
import {DwellLandsScenario} from "./DwellLandsScenario"
import {IgnoredSeatCoolsScenario} from "./IgnoredSeatCoolsScenario"
import {IKHeadProbeScenario} from "./IKHeadProbeScenario"
import {ModelReferenceScenario} from "./ModelReferenceScenario"
import {NumberOnArcCentreScenario} from "./NumberOnArcCentreScenario"
import {NumberSizeProbeScenario} from "./NumberSizeProbeScenario"
import {SeatCoverageFailResetScenario} from "./SeatCoverageFailResetScenario"
import {SeatCoveragePassScenario} from "./SeatCoveragePassScenario"
import {StartSpawnsArcScenario} from "./StartSpawnsArcScenario"
import {ViewRigGazeProbeScenario} from "./ViewRigGazeProbeScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioIndexEntry[] = [
    {id: "start_spawns_arc", typename: StartSpawnsArcScenario.getTypeName()},
    {id: "model_reference", typename: ModelReferenceScenario.getTypeName()},
    {id: "aim_resolver_gaps", typename: AimResolverGapsScenario.getTypeName()},
    {id: "dwell_lands", typename: DwellLandsScenario.getTypeName()},
    {id: "ignored_seat_cools", typename: IgnoredSeatCoolsScenario.getTypeName()},
    {id: "audio_cues_queue", typename: AudioCuesQueueScenario.getTypeName()},
    {id: "seat_coverage_pass", typename: SeatCoveragePassScenario.getTypeName()},
    {id: "seat_coverage_fail_reset", typename: SeatCoverageFailResetScenario.getTypeName()},
    {id: "probe_viewrig_gaze", typename: ViewRigGazeProbeScenario.getTypeName()},
    {id: "probe_ik_head", typename: IKHeadProbeScenario.getTypeName()},
    {id: "number_on_arc_centre", typename: NumberOnArcCentreScenario.getTypeName()},
    {id: "probe_number_size", typename: NumberSizeProbeScenario.getTypeName()},
    {id: "capture_broll", typename: BrollCaptureScenario.getTypeName()}, // records docs/broll.gif; not a check
    {id: "capture_take1", typename: DemoTake1Scenario.getTypeName()}, // demo video uncut take; not a check
    {id: "capture_take2", typename: DemoTake2Scenario.getTypeName()} // demo video pass take; not a check
  ]
}
