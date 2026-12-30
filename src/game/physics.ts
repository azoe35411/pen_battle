import * as CANNON from 'cannon-es';
import {
  ARENAS,
  ArenaId,
  computeRubberRingPositions,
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

    const barrelSegments =
      spec.crossSection === 'hex' ? 6 : spec.crossSection === 'oct' ? 8 : 10;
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

    // Physical high-friction rubber sleeve & positioned O-rings
    if (spec.rubberFullSleeve) {
      const sleeveX =
        spec.rubberPosition === 'front'
          ? spec.length * 0.16
          : spec.rubberPosition === 'rear'
            ? -spec.length * 0.16
            : 0;
      const sleeve = new CANNON.Cylinder(
        spec.radius * 1.11,
        spec.radius * 1.11,
        spec.length * 0.42,
        10,
      );
      sleeve.material = this.matPenRubber;
      body.addShape(sleeve, new CANNON.Vec3(sleeveX, 0, 0), cylQuat);
    }

    const ringXs = computeRubberRingPositions(
      spec.rubberRingCount,
      spec.length,
      spec.rubberPosition,
    );
    for (const rx of ringXs) {
      const ring = new CANNON.Cylinder(
        spec.radius * 1.09,
        spec.radius * 1.09,
        0.08,
        8,
      );
      ring.material = this.matPenRubber;
      body.addShape(ring, new CANNON.Vec3(rx, 0, 0), cylQuat);
    }

    // Tail cap mod shape
    if (spec.tailCap === 'rubber_bumper') {
      const bumper = new CANNON.Sphere(spec.radius * 1.14);
      bumper.material = this.matPenRubber;
      body.addShape(bumper, new CANNON.Vec3(-spec.length * 0.49, 0, 0));
    } else if (spec.tailCap === 'heavy_brass') {
      const cap = new CANNON.Cylinder(spec.radius * 1.12, spec.radius * 1.15, 0.2, 8);
      cap.material = this.matPenMetal;
      body.addShape(cap, new CANNON.Vec3(-spec.length * 0.48, 0, 0), cylQuat);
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

      // Apply individual pen restitution bounce nuance on high-energy collisions
      if (this.penIds.has(otherId) && spec.restitution > 0.5) {
        const bounceBoost = (spec.restitution - 0.45) * 0.32;
        body.velocity.x *= 1 + bounceBoost;
        body.velocity.z *= 1 + bounceBoost;
      }

      const intensity = Math.min(1, impactVel / 13.5);
      let kind: ContactEventPayload['kind'] = 'pen_desk';

      if (this.penIds.has(otherId)) {
        if (body.id > otherId) return;
        kind = 'pen_pen';
      } else if (otherId === this.floorBody.id) {
        kind = 'pen_floor';
      } else if (spec.rubberBrakeFactor >= 0.48 && impactVel < 5.5) {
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
    // Real counterweight balance shift alters effective torque arm!
    const effectiveOffset = localXOffset - spec.balanceBias * spec.length * 0.46;
    const clampedLocalX = Math.max(-spec.length * 0.48, Math.min(spec.length * 0.48, effectiveOffset));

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
      if (p.body.position.y < 0.36 && p.body.position.y > -0.1) {
        const spec = p.spec;
        const speed = p.body.velocity.length();
        const angSpeed = p.body.angularVelocity.length();

        const frictionScale = Math.max(0.3, Math.min(2.0, spec.rubberFriction));
        const brake = spec.rubberBrakeFactor * (0.65 + frictionScale * 0.35) * arenaFactor;
        const linDrag = 1 - Math.min(0.024, 0.003 + brake * 0.012);
        const angDrag = 1 - Math.min(0.032, 0.004 + brake * 0.018);

        if (speed < 5.8) {
          p.body.velocity.x *= linDrag;
          p.body.velocity.z *= linDrag;
        }
        if (angSpeed < 7.0) {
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
