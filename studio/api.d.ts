type PilotState = Point & {
  id: number
  down: number
  guard: number
  hits: number
}
type Point = { x: number; y: number }
type Scope = {
  after(seconds: number, callback: () => void): void
  every(seconds: number, callback: (iteration: number) => void): void
  child(start: (scope: Scope) => void): Scope
  enter(start: (scope: Scope) => void): Scope
  exit(callback: () => void): void
  stop(): void
}
type Group = {
  pull(target: Point, strength: number, maxSpeed: number, seconds: number): void
  release(): void
  clear(): void
}
type Ink = 'rose' | 'ice' | 'gold' | 'lilac'
type Mount = Scope & {
  readonly pos: Point
  readonly health: number
  expose(open: boolean): void
  move(offset: Point): void
  onBreak(fn: () => void): void
}
type Toolbox = Scope & {
  readonly boss: Point
  readonly players: readonly PilotState[]
  readonly player: Point
  readonly t: number
  move(p: Point): void
  scroll(speed: number): void
  rail(speed: number, ...legs: [distance: number, endSpeed: number][]): void
  diff<T>(first: T, ...rest: T[]): T
  mount(offset: Point, radius: number, hp: number, ink: Ink): Mount
  group(): Group
  random(): number
  arc(
    n: number,
    center: number,
    width: number,
    each: (angle: number, index: number, u: number) => void,
  ): void
  ring(
    n: number,
    phase: number,
    each: (angle: number, index: number, u: number) => void,
  ): void
  fire(
    angle: number,
    speed: number,
    ink: Ink,
    group?: Group,
    from?: Point,
    world?: boolean,
  ): void
}
type Pattern = (s: Toolbox) => void
