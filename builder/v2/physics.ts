import type * as Rapier from "@dimforge/rapier2d-compat";

/**
 * Weight. The page is a wall and down is down the screen: a block with weight
 * falls to the bottom of the window and lies where it lands. It is worked out
 * flat, on the block's outline as it is seen, so a block only ever slides and
 * rolls in the plane of the page and its face stays towards the viewer. A
 * body can also be made to float, for something that moves itself about, and
 * to keep clear of every other, for something that flies over or behind them.
 *
 * Lengths are pixels and y goes up, as in the scene.
 */

export type Body = Rapier.RigidBody;

/** How hard things fall, in pixels a second, a second. */
const GRAVITY = 2300;
/** How much time one step is, in seconds. */
export const STEP = 1 / 60;
/** How thick the walls are. A fast block cannot get through this much in a step. */
const WALL = 400;
/** Who meets whom. A thing meets the walls and other things; one that keeps clear meets nothing but the walls. */
const WALLS = 0x0001;
const THINGS = 0x0002;
const CLEAR = 0x0004;
const meets = (is: number, whom: number) => (is << 16) | whom;

export class Physics {
  private readonly R: typeof Rapier;
  private readonly world: Rapier.World;
  private walls: Body | null = null;
  private owed = 0;

  private constructor(R: typeof Rapier) {
    this.R = R;
    this.world = new R.World({ x: 0, y: -GRAVITY });
    /* A hundred pixels to the metre: tolerances are scaled to suit. */
    this.world.lengthUnit = 100;
    this.world.timestep = STEP;
  }

  static async load(): Promise<Physics> {
    const R = await import("@dimforge/rapier2d-compat");
    await R.init();
    return new Physics(R);
  }

  /** The floor, the two walls and a ceiling, set to the edges of what can be seen. */
  bounds(left: number, right: number, bottom: number, top: number) {
    const { R, world } = this;
    if (this.walls) world.removeRigidBody(this.walls);
    const body = world.createRigidBody(R.RigidBodyDesc.fixed());
    const tall = (top - bottom) * 4;
    const add = (x: number, y: number, hx: number, hy: number) => {
      world.createCollider(
        R.ColliderDesc.cuboid(hx, hy).setTranslation(x, y).setFriction(0.7).setRestitution(0.2).setCollisionGroups(meets(WALLS, 0xffff)),
        body,
      );
    };
    add((left + right) / 2, bottom - WALL, (right - left) / 2 + WALL * 2, WALL);
    add(left - WALL, bottom + tall / 2, WALL, tall / 2 + WALL);
    add(right + WALL, bottom + tall / 2, WALL, tall / 2 + WALL);
    add((left + right) / 2, top + WALL, (right - left) / 2 + WALL * 2, WALL);
    this.walls = body;
    this.wake();
  }

  /**
   * A body made of convex pieces, each a list of points about the body's own
   * middle. One that is `held` goes only where it is put, and pushes what it
   * meets. One that is `clear` is stopped by the walls and by nothing else.
   * One that is `slick` is the round its pieces sweep as it turns, and gets no
   * grip on what it meets: so turning neither rolls it along what it is
   * against nor knocks it off. One with `bounce` comes off what it hits with
   * that share of its speed, whatever it hits.
   */
  body(held: boolean, x: number, y: number, hulls: Float32Array[], floats = false, clear = false, slick = false, bounce = 0): Body {
    const { R, world } = this;
    const desc = held
      ? R.RigidBodyDesc.kinematicPositionBased()
      : R.RigidBodyDesc.dynamic()
          .setLinearDamping(0.05)
          .setAngularDamping(0.25)
          .setCcdEnabled(true)
          .setGravityScale(floats ? 0 : 1);
    const body = world.createRigidBody(desc.setTranslation(x, y));
    const whom = clear ? meets(CLEAR, WALLS) : meets(THINGS, WALLS | THINGS);
    if (slick) {
      let reach = 8;
      for (const hull of hulls) for (let i = 0; i < hull.length; i += 2) reach = Math.max(reach, Math.hypot(hull[i], hull[i + 1]));
      /* A little inside the round, so that what sticks out furthest is seen to get into what it is against. */
      const round = R.ColliderDesc.ball(reach * 0.94)
        .setFriction(0)
        .setRestitution(0.05)
        .setFrictionCombineRule(R.CoefficientCombineRule.Min)
        .setRestitutionCombineRule(R.CoefficientCombineRule.Min)
        .setDensity(1)
        .setCollisionGroups(whom);
      world.createCollider(round, body);
      return body;
    }
    let made = 0;
    for (const hull of hulls) {
      const collider = R.ColliderDesc.convexHull(hull);
      if (!collider) continue;
      collider.setFriction(0.55).setRestitution(0.24).setDensity(1).setCollisionGroups(whom);
      if (bounce > 0) collider.setRestitution(bounce).setRestitutionCombineRule(R.CoefficientCombineRule.Max);
      world.createCollider(collider, body);
      made += 1;
    }
    if (!made) {
      /* Nothing came of the outline: a ball about as big, so there is at least something to hit. */
      let reach = 8;
      for (const hull of hulls) for (let i = 0; i < hull.length; i += 2) reach = Math.max(reach, Math.hypot(hull[i], hull[i + 1]));
      world.createCollider(R.ColliderDesc.ball(reach * 0.7).setFriction(0.55).setRestitution(0.24).setCollisionGroups(whom), body);
    }
    return body;
  }

  remove(body: Body) {
    this.world.removeRigidBody(body);
  }

  /** Everything at rest is woken, since what it was resting on may have gone. */
  wake() {
    this.world.forEachRigidBody((body) => body.wakeUp());
  }

  /**
   * Pull a body by one point of it toward where the pointer is, as if on a
   * short stiff spring: it swings from that point and can be thrown.
   */
  drag(body: Body, grip: { x: number; y: number }, to: { x: number; y: number }) {
    const at = body.translation();
    const angle = body.rotation();
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const point = { x: at.x + grip.x * cos - grip.y * sin, y: at.y + grip.x * sin + grip.y * cos };
    const speed = body.velocityAtPoint(point);
    const mass = body.mass();
    const pull = 380;
    const drag = 26;
    body.applyImpulseAtPoint(
      {
        x: mass * STEP * ((to.x - point.x) * pull - speed.x * drag),
        y: mass * STEP * ((to.y - point.y) * pull - speed.y * drag + GRAVITY * body.gravityScale()),
      },
      point,
      true,
    );
  }

  /** How hard things fall. */
  static readonly GRAVITY = GRAVITY;

  /** Speed a body up by so much a second, a second, for one step: how something that moves itself is driven. */
  push(body: Body, ax: number, ay: number) {
    const mass = body.mass();
    body.applyImpulse({ x: mass * STEP * ax, y: mass * STEP * ay }, true);
  }

  /** Every place this body is up against another, not counting the walls: whose body it is, and where on the page they touch. */
  touching(body: Body, each: (other: Body, x: number, y: number) => void) {
    for (let i = 0; i < body.numColliders(); i += 1) {
      const mine = body.collider(i);
      this.world.contactPairsWith(mine, (theirs) => {
        const other = theirs.parent();
        if (!other || other.handle === body.handle || other.handle === this.walls?.handle) return;
        this.world.contactPair(mine, theirs, (manifold, flipped) => {
          const worked = manifold.numSolverContacts();
          for (let k = 0; k < worked; k += 1) {
            const p = manifold.solverContactPoint(k);
            if (p) each(other, p.x, p.y);
          }
          if (worked) return;
          /* Touching, but nothing is being worked out for it: where it is on the first of the two, wherever that has got to. */
          const first = flipped ? theirs : mine;
          const at = first.translation();
          const cos = Math.cos(first.rotation());
          const sin = Math.sin(first.rotation());
          for (let k = 0; k < manifold.numContacts(); k += 1) {
            const p = manifold.localContactPoint1(k);
            if (p) each(other, at.x + p.x * cos - p.y * sin, at.y + p.x * sin + p.y * cos);
          }
        });
      });
    }
  }

  /** Move time on by `seconds`, in whole steps, calling `each` before every one. */
  step(seconds: number, each?: () => void) {
    this.owed = Math.min(this.owed + seconds, STEP * 4);
    while (this.owed >= STEP) {
      each?.();
      this.world.step();
      this.owed -= STEP;
    }
  }

  dispose() {
    this.world.free();
  }
}
