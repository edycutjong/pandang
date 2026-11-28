// MainButtonUI: the one button (Start -> End -> Rehearse again) on the authored `MainButton` object.
// Owns: the UIKit Button (with its InteractionKit Interactable + collider) on MainButton, the light plate
// (UIKit RoundedRectangle on the authored MainButtonPlate child, linen at 15 % with a 1 cm linen rim),
// the Lexend Bold label on MainButtonLabel, hover / press feedback and dimming by opacity (during a run the plate drops to
// BUTTON_DIMMED, the label and rim only to BUTTON_LABEL_RIM_DIMMED, so "End" stays legible without pulling the eyes).
// Public: setLabel(s), setDimmed(b), label(), onPress (event), confirmPress(), placeAt(pos, rot), buttonRect().
// The press flash is NOT fired by the trigger: the controller calls confirmPress() only when a press changed the phase,
// so an ignored press (double-click guard, refused Start) never gets a confirmation.
// Must not: decide phases (PandangController owns them).

import Event from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {ButtonRect} from "./AimResolver"
import {
  ANIM_DT_MAX_S,
  BUTTON_CORNER_CM,
  BUTTON_DIMMED,
  BUTTON_H_CM,
  BUTTON_LABEL_RIM_DIMMED,
  BUTTON_PLATE_AIMED_ALPHA,
  BUTTON_PLATE_ALPHA,
  BUTTON_PRESS_S,
  BUTTON_PRESS_SCALE,
  BUTTON_RIM_CM,
  BUTTON_W_CM,
  INK,
  LABELS,
  LABEL_BOX_H_CM,
  LABEL_BOX_W_CM,
  LABEL_EM_CM,
  LOG_TAG,
  TEXT_SIZE_PER_EM_CM,
  WARM_BODY,
  rgb
} from "./PandangConfig"

@component
export class MainButtonUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">MainButtonUI – Start / End / Rehearse again</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @allowUndefined
  @hint("Text on the MainButtonLabel child (found by name if empty)")
  labelText: Text
  @input
  @allowUndefined
  @hint("Host for the plate (MainButtonPlate child; found by name if empty)")
  plateHost: SceneObject
  @input
  @allowUndefined
  @hint("Label font (Lexend Bold)")
  labelFont: Font
  @ui.group_end

  /** Fires once per completed press (pinch release / mouse click on the button). */
  readonly onPress = new Event<void>()

  private button: Button | null = null
  private plate: RoundedRectangle | null = null
  private dimmed = false
  private hovered = false
  private pressT = -1
  private current = LABELS.start

  onAwake(): void {
    if (!this.labelText) {
      const o = this.findChild(this.sceneObject, "MainButtonLabel")
      if (o) this.labelText = o.getComponent("Component.Text") as Text
    }
    if (!this.plateHost) this.plateHost = this.findChild(this.sceneObject, "MainButtonPlate")

    // UIKit Button: interaction (Interactable + collider sized to the element), hover and trigger events.
    // Its own Ghost visual is kept invisible; the face below follows the Pandang palette.
    const button = this.sceneObject.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Ghost"})
    button.size = new vec3(BUTTON_W_CM, BUTTON_H_CM, 1)
    button.playAudio = false
    button.initialize()
    button.opacity = 0
    button.onHoverEnter.add(() => {
      this.hovered = true
      this.applyLook()
    })
    button.onHoverExit.add(() => {
      this.hovered = false
      this.applyLook()
    })
    button.onTriggerUp.add(() => this.onPress.invoke())
    this.button = button

    if (this.plateHost) {
      const plate = this.plateHost.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
      plate.size = new vec2(BUTTON_W_CM, BUTTON_H_CM)
      plate.cornerRadius = BUTTON_CORNER_CM
      plate.blendMode = 1 // Normal (alpha-blended)
      plate.border = true
      plate.borderSize = BUTTON_RIM_CM
      this.plate = plate
    } else {
      print(LOG_TAG + " MainButtonUI: MainButtonPlate missing, button has no face")
    }

    if (this.labelText) {
      const t = this.labelText
      if (this.labelFont) t.font = this.labelFont
      t.size = Math.round(LABEL_EM_CM * TEXT_SIZE_PER_EM_CM)
      t.horizontalAlignment = HorizontalAlignment.Center
      t.verticalAlignment = VerticalAlignment.Center
      t.horizontalOverflow = HorizontalOverflow.Wrap
      t.verticalOverflow = VerticalOverflow.Shrink
      t.depthTest = true
      t.layoutRect = Rect.create(-LABEL_BOX_W_CM / 2, LABEL_BOX_W_CM / 2, -LABEL_BOX_H_CM / 2, LABEL_BOX_H_CM / 2)
    } else {
      print(LOG_TAG + " MainButtonUI: MainButtonLabel Text missing")
    }
    this.setLabel(LABELS.start)
    this.applyLook()
    this.createEvent("UpdateEvent").bind(() => this.tick(Math.min(ANIM_DT_MAX_S, Math.max(0, getDeltaTime()))))
  }

  setLabel(s: string): void {
    this.current = s
    if (this.labelText) this.labelText.text = s
  }

  label(): string {
    return this.labelText ? this.labelText.text : this.current
  }

  /** Dimmed during a run (opacity only, never a darker colour: plate x BUTTON_DIMMED, label + rim x BUTTON_LABEL_RIM_DIMMED); still pressable. */
  setDimmed(b: boolean): void {
    this.dimmed = b
    this.applyLook()
  }

  isDimmed(): boolean {
    return this.dimmed
  }

  /** Press flash (warm-body label, slight shrink for BUTTON_PRESS_S): called by the controller after an accepted press. */
  confirmPress(): void {
    this.pressT = 0
    this.applyLook()
  }

  isConfirming(): boolean {
    return this.pressT >= 0
  }

  /** World-lock the button at a pose (called once at the start pose). */
  placeAt(pos: vec3, rot: quat): void {
    const tr = this.sceneObject.getTransform()
    tr.setWorldPosition(pos)
    tr.setWorldRotation(rot)
  }

  /** The face rectangle in world space, so the aim ray can be blocked by the button. */
  buttonRect(): ButtonRect {
    const tr = this.sceneObject.getTransform()
    const r = tr.getWorldRotation()
    return {
      center: tr.getWorldPosition(),
      normal: r.multiplyVec3(new vec3(0, 0, 1)),
      right: r.multiplyVec3(new vec3(1, 0, 0)),
      up: r.multiplyVec3(new vec3(0, 1, 0)),
      halfW: BUTTON_W_CM / 2,
      halfH: BUTTON_H_CM / 2
    }
  }

  private tick(dt: number): void {
    if (this.pressT < 0) return
    this.pressT += dt
    if (this.pressT >= BUTTON_PRESS_S) this.pressT = -1
    this.applyLook()
  }

  private applyLook(): void {
    const plateK = this.dimmed ? BUTTON_DIMMED : 1 // the plate dims fully during a run
    const lineK = this.dimmed ? BUTTON_LABEL_RIM_DIMMED : 1 // label + rim dim less, so the word and the edge still read
    const ink = rgb(INK)
    const pressing = this.pressT >= 0
    if (this.plate) {
      const plateA = (this.hovered ? BUTTON_PLATE_AIMED_ALPHA : BUTTON_PLATE_ALPHA) * plateK
      this.plate.backgroundColor = new vec4(ink[0], ink[1], ink[2], plateA)
      this.plate.borderColor = new vec4(ink[0], ink[1], ink[2], lineK)
    }
    if (this.labelText) {
      const c = pressing ? rgb(WARM_BODY) : ink // WARM_BODY reads on the plate; amber was hard to read (P4)
      this.labelText.textFill.color = new vec4(c[0], c[1], c[2], lineK)
    }
    const s = pressing ? BUTTON_PRESS_SCALE : 1
    if (this.plateHost) this.plateHost.getTransform().setLocalScale(new vec3(s, s, 1))
    if (this.labelText) this.labelText.getSceneObject().getTransform().setLocalScale(new vec3(s, s, 1))
  }

  private findChild(o: SceneObject, name: string): SceneObject | null {
    for (let i = 0; i < o.getChildrenCount(); i++) {
      const c = o.getChild(i)
      if (c.name === name) return c
      const r = this.findChild(c, name)
      if (r) return r
    }
    return null
  }
}
