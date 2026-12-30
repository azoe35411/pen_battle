import * as CANNON from 'cannon-es';
import {
  ARENAS,
  ArenaId,
  DESK_DEPTH,
  DESK_THICKNESS,
  DESK_WIDTH,
  FLOOR_Y,
  PenSpec,
  Team,
} from './types';

export interface PhysicsPen {
  id: string;
  team: Team;
  spec: PenSpec;
  body: CANNON.Body;
  fallen: boolean;
  fallAnnounced: boolean;
}

export interface ContactEventPayload {
  kind: 'pen_pen' | 'pen_desk' | 'pen_rubber' | 'pen_floor';
  intensity: number;
  x: number;
  y: number;
  z: number;
}

export class DeskPhysicsWorld {
  public readonly world: CANNON.World;
  public readonly deskBody: CANNON.Body;
  public readonly floorBody: CANNON.Body;

  public pens: PhysicsPen[] = [];
  private arenaId: ArenaId = 'standard';

  private readonly matDesk = new CANNON.Material('desk');
  private readonly matFloor = new CANNON.Material('floor');
  private readonly matPenMetal = new CANNON.Material('penMetal');
  private readonly matPenRubber = new CANNON.Material('penRubber');

  private readonly deskMetalContact: CANNON.ContactMaterial;
  private readonly deskRubberContact: CANNON.ContactMaterial;

  private readonly penIds = new Set<number>();
  private readonly onContact?: (ev: ContactEventPayload) => void;

  public static readonly FIXED_DT = 1 / 120;
  private accumulator = 0;

  constructor(onContact?: (ev: ContactEventPayload) => void) {
    this.onContact = onContact;

    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -34, 0),
    });
    this.world.allowSleep = true;
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    (this.world.solver as CANNON.GSSolver).iterations = 14;
    (this.world.solver as CANNON.GSSolver).tolerance = 0.0005;

    this.deskMetalContact = new CANNON.ContactMaterial(this.matPenMetal, this.matDesk, {
      friction: 0.28,
      restitution: 0.24,
      contactEquationStiffness: 1.2e7,
      contactEquationRelaxation: 3,
    });
    this.deskRubberContact = new CANNON.ContactMaterial(this.matPenRubber, this.matDesk, {
      friction: 1.05,
      restitution: 0.14,
      contactEquationStiffness: 1.0e7,
      contactEquationRelaxation: 3.5,
    });
    this.world.addContactMaterial(this.deskMetalContact);
    this.world.addContactMaterial(this.deskRubberContact);

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matPenMetal, this.matPenMetal, {
        friction: 0.22,
        restitution: 0.58,
        contactEquationStiffness: 2e7,
        contactEquationRelaxation: 2.5,
      }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matPenRubber, this.matPenMetal, {
        friction: 0.85,
        restitution: 0.28,
        contactEquationStiffness: 1.5e7,
        contactEquationRelaxation: 3,
      }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matPenRubber, this.matPenRubber, {
        friction: 1.15,
        restitution: 0.22,
      }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matPenMetal, this.matFloor, {
        friction: 0.36,
        restitution: 0.35,
      }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matPenRubber, this.matFloor, {
        friction: 0.92,
        restitution: 0.2,
      }),
    );

    this.deskBody = new CANNON.Body({
      mass: 0,
      material: this.matDesk,
      shape: new CANNON.Box(
        new CANNON.Vec3(DESK_WIDTH / 2, DESK_THICKNESS / 2, DESK_DEPTH / 2),
      ),
      position: new CANNON.Vec3(0, -DESK_THICKNESS / 2, 0),
    });
    this.world.addBody(this.deskBody);

    this.floorBody = new CANNON.Body({
      mass: 0,
      material: this.matFloor,
      shape: new CANNON.Plane(),
      position: new CANNON.Vec3(0, FLOOR_Y, 0),
    });
    this.floorBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    this.world.addBody(this.floorBody);
  }

  public setArenaPhysics(arenaId: ArenaId): void {
    this.arenaId = arenaId;
    const def = ARENAS.find((a) => a.id === arenaId) || ARENAS[0];
    this.deskMetalContact.friction = def.deskFriction;
    this.deskMetalContact.restitution = def.deskRestitution;
    this.deskRubberContact.friction = Math.min(1.8, def.deskFriction * 3.15);
    this.deskRubberContact.restitution = Math.max(0.08, def.deskRestitution * 0.55);
  }

  public clearPens(): void {
    for (const p of this.pens) {
      this.world.removeBody(p.body);
      this.penIds.delete(p.body.id);
    }
    this.pens = [];
    this.accumulator = 0;
  }

  public addPen(
    id: string,
    team: Team,
    spec: PenSpec,
    x: number,
    z: number,
    rotY: number,
  ): PhysicsPen {
    const body = new CANNON.Body({
      mass: spec.mass,
      material: this.matPenMetal,
      position: new CANNON.Vec3(x, spec.radius + 0.035, z),
      linearDamping: spec.linearDamping,
      angularDamping: spec.angularDamping,
      allowSleep: true,
      sleepSpeedLimit: 0.14,
      sleepTimeLimit: 0.42,
    });

    const barrelSegments = spec.hexagonal ? 6 : 10;
    const barrelShape = new CANNON.Cylinder(
      spec.radius,
      spec.radius * 0.96,
      spec.length,
      barrelSegments,
    );
    barrelShape.material = this.matPenMetal;
    const cylQuat = new CANNON.Quaternion().setFromAxisAngle(
      new CANNON.Vec3(0, 0, 1),
      -Math.PI / 2,
    );
    body.addShape(barrelShape, new CANNON.Vec3(0, 0, 0), cylQuat);

    // Physical high-friction rubber grip rings / full silicone sleeve shapes
    if (spec.rubberFullSleeve) {
      const sleeve = new CANNON.Cylinder(
        spec.radius * 1.11,
        spec.radius * 1.11,
        spec.length * 0.44,
        10,
      );
      sleeve.material = this.matPenRubber;
      body.addShape(sleeve, new CANNON.Vec3(spec.length * 0.04, 0, 0), cylQuat);
    } else if (spec.rubberRingCount > 0) {
      const count = Math.min(6, spec.rubberRingCount);
      const span = Math.min(spec.length * 0.48, count * 0.16);
      const startX = count === 2 ? spec.length * 0.18 : -span * 0.2 + spec.length * 0.06;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const rx = startX + (t - 0.5) * span;
        const ring = new CANNON.Cylinder(
          spec.radius * 1.08,
          spec.radius * 1.08,
          0.08,
          8,
        );
        ring.material = this.matPenRubber;
        body.addShape(ring, new CANNON.Vec3(rx, 0, 0), cylQuat);
      }
    }

    if (spec.hasClip) {
      const clipShape = new CANNON.Box(
        new CANNON.Vec3(spec.length * 0.15, 0.036, spec.radius * 0.32),
      );
      clipShape.material = this.matPenMetal;
      body.addShape(
        clipShape,
        new CANNON.Vec3(-spec.length * 0.24, spec.radius + 0.022, 0),
      );
    }

    body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), rotY);

    body.addEventListener('collide', (e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
      if (!this.onContact) return;
      const otherId = e.body.id;
      const impactVel = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (impactVel < 0.72) return;

      const intensity = Math.min(1, impactVel / 13.5);
      let kind: ContactEventPayload['kind'] = 'pen_desk';

      if (this.penIds.has(otherId)) {
        if (body.id > otherId) return;
        kind = 'pen_pen';
      } else if (otherId === this.floorBody.id) {
        kind = 'pen_floor';
      } else if (spec.rubberBrakeFactor >= 0.5 && impactVel < 5.5) {
        kind = 'pen_rubber';
      }

      const cp = e.contact.bi.position.vadd(e.contact.ri);
      this.onContact({ kind, intensity, x: cp.x, y: cp.y, z: cp.z });
    });

    this.penIds.add(body.id);
    this.world.addBody(body);

    const pen: PhysicsPen = {
      id,
      team,
      spec,
      body,
      fallen: false,
      fallAnnounced: false,
    };
    this.pens.push(pen);
    return pen;
  }

  public applyFlick(
    pen: PhysicsPen,
    directionXZ: { x: number; z: number },
    powerNorm: number,
    localXOffset: number,
  ): void {
    const spec = pen.spec;
    const clampedPower = Math.min(1, Math.max(0.08, powerNorm));
    const clampedLocalX = Math.max(-spec.length * 0.44, Math.min(spec.length * 0.44, localXOffset));

    pen.body.wakeUp();
    for (const p of this.pens) {
      if (!p.fallen) p.body.wakeUp();
    }

    const impulseMag = spec.maxImpulse * clampedPower;
    const len = Math.hypot(directionXZ.x, directionXZ.z) || 1;
    const nx = directionXZ.x / len;
    const nz = directionXZ.z / len;

    const hopY = clampedPower * spec.mass * (Math.abs(clampedLocalX) > 0.35 ? 2.1 : 1.15);
    const impulse = new CANNON.Vec3(nx * impulseMag, hopY, nz * impulseMag);

    const localPoint = new CANNON.Vec3(clampedLocalX, 0.02, 0);
    const worldPoint = new CANNON.Vec3();
    pen.body.pointToWorldFrame(localPoint, worldPoint);

    pen.body.applyImpulse(impulse, worldPoint);
  }

  public step(deltaSeconds: number, timeScale = 1): void {
    const clampedDelta = Math.min(0.05, deltaSeconds) * timeScale;
    this.accumulator += clampedDelta;

    const maxSubsteps = 6;
    let steps = 0;
    while (this.accumulator >= DeskPhysicsWorld.FIXED_DT && steps < maxSubsteps) {
      this.applyRubberGripDeceleration();
      this.world.step(DeskPhysicsWorld.FIXED_DT);
      this.accumulator -= DeskPhysicsWorld.FIXED_DT;
      steps++;
    }

    for (const p of this.pens) {
      if (!p.fallen && p.body.position.y < -0.58) {
        p.fallen = true;
      }
    }
  }

  private applyRubberGripDeceleration(): void {
    const arenaFactor =
      this.arenaId === 'glide' ? 0.42 : this.arenaId === 'grip' ? 1.55 : 1.0;

    for (const p of this.pens) {
      if (p.fallen || p.body.sleepState === CANNON.Body.SLEEPING) continue;
      if (p.body.position.y < 0.34 && p.body.position.y > -0.1) {
        const spec = p.spec;
        const speed = p.body.velocity.length();
        const angSpeed = p.body.angularVelocity.length();

        const brake = spec.rubberBrakeFactor * arenaFactor;
        const linDrag = 1 - Math.min(0.02, 0.004 + brake * 0.011);
        const angDrag = 1 - Math.min(0.028, 0.005 + brake * 0.016);

        if (speed < 5.6) {
          p.body.velocity.x *= linDrag;
          p.body.velocity.z *= linDrag;
        }
        if (angSpeed < 6.8) {
          p.body.angularVelocity.scale(angDrag, p.body.angularVelocity);
        }

        if (speed < 0.14 && angSpeed < 0.22) {
          p.body.velocity.set(0, 0, 0);
          p.body.angularVelocity.set(0, 0, 0);
          p.body.sleep();
        }
      }
    }
  }

  public areAllSettled(): boolean {
    for (const p of this.pens) {
      if (p.fallen && p.body.position.y < -2.4) continue;
      if (p.body.sleepState === CANNON.Body.SLEEPING) continue;
      const spd = p.body.velocity.length();
      const aspd = p.body.angularVelocity.length();
      if (spd > 0.2 || aspd > 0.35) return false;
    }
    return true;
  }

  public dispose(): void {
    this.clearPens();
    this.world.removeBody(this.deskBody);
    this.world.removeBody(this.floorBody);
  }
}
