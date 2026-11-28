// DebriefUI: the one big coverage number (CoverageNumber), hidden until End.
// Owns: show(result) / hide(), the floored whole-percent text, its colour (amber on a pass, linen otherwise),
// and the glows it displayed (displayedGlow(i)) for tests.
// Inputs: coverageText (the Text on CoverageNumber; found on this object if empty), numberFont.
// Must not: compute coverage (AttentionModel owns it) or touch the listeners.

import {DebriefResult, formatCoverage} from "./AttentionModel"
import {AFTER, ARC_RADIUS_CM, DIGIT_CM, FIGURE_CM, INK, LOG_TAG, NUMBER_GAP_CM, NUMBER_TEXT_SIZE, TEXT_SIZE_PER_CAP_CM, rgb, seatTopBelowEyeCm} from "./PandangConfig"

@component
export class DebriefUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">DebriefUI – the coverage number</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @allowUndefined
  @hint("Text component of CoverageNumber (found on this object if empty)")
  coverageText: Text
  @input
  @allowUndefined
  @hint("Font for the number")
  numberFont: Font
  @ui.group_end

  private glows: number[] = []
  private shown = false

  onAwake(): void {
    if (!this.coverageText) this.coverageText = this.sceneObject.getComponent("Component.Text") as Text
    if (!this.coverageText) {
      print(LOG_TAG + " DebriefUI: CoverageNumber has no Text")
      return
    }
    const t = this.coverageText
    if (this.numberFont) t.font = this.numberFont
    // draw at a moderate font size and scale the object so the digits are DIGIT_CM tall
    t.size = NUMBER_TEXT_SIZE
    const k = (DIGIT_CM * TEXT_SIZE_PER_CAP_CM) / NUMBER_TEXT_SIZE
    this.sceneObject.getTransform().setLocalScale(new vec3(k, k, k))
    // above the centre of the arc (brief): on the centre line, NUMBER_GAP_CM over the head tops (digits centred vertically).
    // CoverageNumber is a child of SeatArc, so this is arc-local (the arc follows the start pose).
    this.sceneObject.getTransform().setLocalPosition(new vec3(0, seatTopBelowEyeCm() + FIGURE_CM + NUMBER_GAP_CM + DIGIT_CM / 2, -ARC_RADIUS_CM))
    t.horizontalAlignment = HorizontalAlignment.Center
    t.verticalAlignment = VerticalAlignment.Center
    t.horizontalOverflow = HorizontalOverflow.Overflow
    t.verticalOverflow = VerticalOverflow.Overflow
    t.depthTest = true
    this.hide()
  }

  /** Format a coverage ratio as a floored whole percent ("69%" for 0.6999). */
  static format(coverage: number): string {
    return formatCoverage(coverage)
  }

  show(result: DebriefResult): void {
    this.glows = result.glow.slice()
    this.shown = true
    if (!this.coverageText) return
    this.coverageText.text = DebriefUI.format(result.coverage)
    const c = rgb(result.pass ? AFTER : INK)
    this.coverageText.textFill.color = new vec4(c[0], c[1], c[2], 1)
    this.coverageText.enabled = true
  }

  hide(): void {
    this.shown = false
    this.glows = []
    if (this.coverageText) this.coverageText.enabled = false
  }

  isShown(): boolean {
    return this.shown
  }

  displayedGlow(i: number): number {
    return this.glows[i] !== undefined ? this.glows[i] : 0
  }

  /** The Text component that draws the number (null if CoverageNumber has none). */
  numberTextComponent(): Text | null {
    return this.coverageText || null
  }

  /** The text currently on the number ("" while hidden). */
  numberText(): string {
    return this.shown && this.coverageText ? this.coverageText.text : ""
  }
}
