// GazeSource: head direction = the real camera's view direction, read every frame.
// Owns: viewOrigin()/viewDir() from the Camera under ViewRig; setTestAim(dir|null) override for tests only.
// Inputs: camera (optional; found under this object if not wired).
// Must not: smooth, predict or fake the gaze; the test aim is used only while set and is logged.

import {LOG_TAG} from "./PandangConfig"

@component
export class GazeSource extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">GazeSource – head direction from the camera</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @allowUndefined
  @hint("Camera whose view direction is the head direction (found under this object if empty)")
  camera: Camera
  @ui.group_end

  private testAim: vec3 | null = null

  onAwake(): void {
    if (!this.camera) this.camera = this.findCamera(this.sceneObject)
    if (!this.camera) print(LOG_TAG + " GazeSource: no Camera found under " + this.sceneObject.name)
  }

  private findCamera(o: SceneObject): Camera | null {
    const c = o.getComponent("Component.Camera") as Camera
    if (c) return c
    for (let i = 0; i < o.getChildrenCount(); i++) {
      const r = this.findCamera(o.getChild(i))
      if (r) return r
    }
    return null
  }

  viewOrigin(): vec3 {
    if (!this.camera) return vec3.zero()
    return this.camera.getTransform().getWorldPosition()
  }

  viewDir(): vec3 {
    if (this.testAim) return this.testAim
    if (!this.camera) return new vec3(0, 0, -1)
    return this.camera.getTransform().getWorldRotation().multiplyVec3(new vec3(0, 0, -1)).normalize()
  }

  /** Test-only override of the view direction; null returns to the real camera. */
  setTestAim(dir: vec3 | null): void {
    const was = this.testAim !== null
    this.testAim = dir ? dir.normalize() : null
    const now = this.testAim !== null
    if (was !== now) print(LOG_TAG + " GAZE_TEST_AIM " + (now ? "on" : "off"))
  }

  isTestAim(): boolean {
    return this.testAim !== null
  }
}
