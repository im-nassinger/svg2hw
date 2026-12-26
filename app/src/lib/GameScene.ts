/**
 * Draws level art with the same renderer and the same draw calls as the game,
 * so curve smoothness, fills (libtess, even-odd: call installGameTriangulation
 * first), 1px native outlines and opacity all match what the game shows.
 *
 * Game references (happy-wheels-ts): editor/ArtShape.ts getFlatSprite and
 * addBezierCommands, flash/display/Graphics.ts (the Flash -> Pixi shim),
 * editor/vertedit/BezierVert.ts and BezierHandle.ts for the editor markers.
 * The game runs pixi.js 6.5.10 with antialias on desktop; so does this.
 */
import { Container, Graphics, Renderer, type Matrix } from 'pixi.js'
import type { ArtVertex, LevelArt, LevelModel } from './levelModel'
import type { Bounds, ViewTransform } from './viewTransform'

const BLACK = 0x000000
const WHITE = 0xffffff

/** The art's path in screen space (an affine transform keeps Bezier curves Bezier). */
function drawEditOutline(graphics: Graphics, art: LevelArt, transform: Matrix) {
  const vertices = art.vertices
  if (vertices.length < 2) return
  const start = transform.apply({ x: vertices[0].x, y: vertices[0].y })
  graphics.moveTo(start.x, start.y)

  const edgeCount = art.closed ? vertices.length : vertices.length - 1
  for (let index = 1; index <= edgeCount; index++) {
    const from = vertices[index - 1]
    const to = vertices[index % vertices.length]
    const end = transform.apply({ x: to.x, y: to.y })
    const straight = from.outX === 0 && from.outY === 0 && to.inX === 0 && to.inY === 0
    if (straight) {
      graphics.lineTo(end.x, end.y)
      continue
    }
    const controlOut = transform.apply({ x: from.x + from.outX, y: from.y + from.outY })
    const controlIn = transform.apply({ x: to.x + to.inX, y: to.y + to.inY })
    graphics.bezierCurveTo(controlOut.x, controlOut.y, controlIn.x, controlIn.y, end.x, end.y)
  }
}

/** lineStyle(0, color, alpha) in the game's shim: a 1px native (hairline) line. */
function hairline(graphics: Graphics, color: number, alpha = 1) {
  graphics.lineStyle(1, color, alpha, 0, true)
}

function isStraight(from: ArtVertex, to: ArtVertex) {
  return from.outX === 0 && from.outY === 0 && to.inX === 0 && to.inY === 0
}

function drawEdge(graphics: Graphics, from: ArtVertex, to: ArtVertex) {
  if (isStraight(from, to)) {
    graphics.lineTo(to.x, to.y)
    return
  }
  graphics.bezierCurveTo(from.x + from.outX, from.y + from.outY, to.x + to.inX, to.y + to.inY, to.x, to.y)
}

function isInvisible(art: LevelArt) {
  if (art.opacity === 0) return true
  return art.outline < 0 && art.fill < 0
}

/** ArtShape.getFlatSprite, step by step. */
function drawArt(art: LevelArt) {
  const graphics = new Graphics()
  if (art.outline >= 0) hairline(graphics, art.outline)
  if (art.closed) {
    if (art.fill >= 0) graphics.beginFill(art.fill, 1)
  } else if (art.outline === -1) {
    hairline(graphics, BLACK)
  }

  const vertices = art.vertices
  graphics.moveTo(vertices[0].x, vertices[0].y)
  for (let index = 1; index < vertices.length; index++) drawEdge(graphics, vertices[index - 1], vertices[index])
  if (art.closed) {
    drawEdge(graphics, vertices[vertices.length - 1], vertices[0])
    graphics.endFill()
  }

  const sprite = new Container()
  sprite.addChild(graphics)
  sprite.position.set(art.placement.x, art.placement.y)
  sprite.scale.set(art.placement.scaleX, art.placement.scaleY)
  sprite.angle = art.placement.rotationDegrees
  sprite.alpha = art.opacity
  sprite.visible = !isInvisible(art)
  return sprite
}

type GroupKey = LevelArt['group']

function makeGroupContainer(group: NonNullable<GroupKey>) {
  const outer = new Container()
  outer.position.set(group.x, group.y)
  outer.angle = group.rotationDegrees
  outer.alpha = group.opacity
  const shapes = new Container()
  shapes.position.set(group.offsetX, group.offsetY)
  outer.addChild(shapes)
  return { outer, shapes }
}

export class GameScene {
  private readonly renderer: Renderer
  private readonly world = new Container()
  private readonly handles = new Graphics()
  private readonly root = new Container()
  private sprites: { art: LevelArt; sprite: Container }[] = []
  private showHandles = false
  private view: ViewTransform = { scale: 1, x: 0, y: 0 }

  /**
   * Makes its own canvas: destroying a renderer loses its WebGL context, so a
   * canvas can't be reused (React's strict mode mounts twice).
   * The canvas is transparent: the page behind it shows the backdrop or the source.
   */
  constructor() {
    const canvas = document.createElement('canvas')
    this.renderer = new Renderer({
      view: canvas,
      width: 1,
      height: 1,
      antialias: true,
      backgroundAlpha: 0,
      resolution: window.devicePixelRatio || 1,
      autoDensity: false,
      // Lets the pixel diff read the canvas after rendering.
      preserveDrawingBuffer: true,
    })
    this.root.addChild(this.world)
    this.root.addChild(this.handles)
  }

  get canvas() {
    return this.renderer.view
  }

  setArtVisible(visible: boolean) {
    this.world.visible = visible
  }

  resize(width: number, height: number) {
    this.renderer.resize(Math.max(1, width), Math.max(1, height))
  }

  setLevel(model: LevelModel) {
    for (const child of this.world.removeChildren()) child.destroy({ children: true })
    this.sprites = []

    let currentGroup: GroupKey = null
    let groupShapes: Container | null = null
    for (const art of model.arts) {
      if (art.group && art.group !== currentGroup) {
        const created = makeGroupContainer(art.group)
        this.world.addChild(created.outer)
        groupShapes = created.shapes
        currentGroup = art.group
      }
      const sprite = drawArt(art)
      const parent = art.group && groupShapes ? groupShapes : this.world
      parent.addChild(sprite)
      this.sprites.push({ art, sprite })
    }
  }

  /** Stage-space bounds of everything drawn, for fitting the view. */
  contentBounds(): Bounds | null {
    if (!this.sprites.length) return null
    const bounds = this.world.getLocalBounds()
    if (bounds.width <= 0 && bounds.height <= 0) return null
    return { minX: bounds.x, minY: bounds.y, maxX: bounds.x + bounds.width, maxY: bounds.y + bounds.height }
  }

  setView(view: ViewTransform) {
    this.view = view
  }

  setShowHandles(show: boolean) {
    this.showHandles = show
  }

  render() {
    this.world.position.set(this.view.x, this.view.y)
    this.world.scale.set(this.view.scale)
    // The handles need this frame's world transforms before rendering.
    const previousParent = this.root.enableTempParent()
    this.root.updateTransform()
    this.root.disableTempParent(previousParent)
    this.drawHandles()
    this.renderer.render(this.root)
  }

  /**
   * What the editor shows for a shape in vertex edit mode (double click):
   * the path as a hairline (ArtShape.drawEditMode), so zero-area parts like
   * the Shared frame spikes are visible, plus the vertex markers at screen
   * size (BezierVert scales them by 1 / zoom): a 5x5 half-black square per
   * vertex, and for every non-zero handle a hairline arm with a half-white
   * circle (r 3). The editor shows handles only for the selected vertex; here
   * all are shown.
   */
  private drawHandles() {
    const handles = this.handles
    handles.clear()
    if (!this.showHandles) return

    hairline(handles, BLACK)
    for (const { sprite, art } of this.sprites) {
      drawEditOutline(handles, art, sprite.worldTransform)
    }
    for (const { sprite, art } of this.sprites) {
      const transform = sprite.worldTransform
      for (const vertex of art.vertices) {
        const anchor = transform.apply({ x: vertex.x, y: vertex.y })
        const handlePoints = [
          { x: vertex.x + vertex.inX, y: vertex.y + vertex.inY, used: vertex.inX !== 0 || vertex.inY !== 0 },
          { x: vertex.x + vertex.outX, y: vertex.y + vertex.outY, used: vertex.outX !== 0 || vertex.outY !== 0 },
        ]
        for (const handle of handlePoints) {
          if (!handle.used) continue
          const end = transform.apply(handle)
          handles.moveTo(anchor.x, anchor.y)
          handles.lineTo(end.x, end.y)
          handles.beginFill(WHITE, 0.5)
          handles.drawCircle(end.x, end.y, 3)
          handles.endFill()
        }
        handles.beginFill(BLACK, 0.5)
        handles.drawRect(anchor.x - 2.5, anchor.y - 2.5, 5, 5)
        handles.endFill()
      }
    }
  }

  destroy() {
    this.root.destroy({ children: true })
    this.renderer.destroy(true)
  }
}
