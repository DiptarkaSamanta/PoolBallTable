// High-performance 2D & 3D Math Utilities for 8 Ball Pool

export class Vec2 {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    set(x, y) {
        this.x = x;
        this.y = y;
        return this;
    }

    clone() {
        return new Vec2(this.x, this.y);
    }

    add(v) {
        this.x += v.x;
        this.y += v.y;
        return this;
    }

    sub(v) {
        this.x -= v.x;
        this.y -= v.y;
        return this;
    }

    scale(s) {
        this.x *= s;
        this.y *= s;
        return this;
    }

    dot(v) {
        return this.x * v.x + this.y * v.y;
    }

    cross(v) {
        return this.x * v.y - this.y * v.x;
    }

    lengthSq() {
        return this.x * this.x + this.y * this.y;
    }

    length() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize() {
        const len = this.length();
        if (len > 0.00001) {
            this.x /= len;
            this.y /= len;
        } else {
            this.x = 0;
            this.y = 0;
        }
        return this;
    }

    distance(v) {
        const dx = this.x - v.x;
        const dy = this.y - v.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    distanceSq(v) {
        const dx = this.x - v.x;
        const dy = this.y - v.y;
        return dx * dx + dy * dy;
    }

    perpendicular() {
        return new Vec2(-this.y, this.x);
    }

    rotate(angle) {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const x = this.x * cos - this.y * sin;
        const y = this.x * sin + this.y * cos;
        this.x = x;
        this.y = y;
        return this;
    }

    angle() {
        return Math.atan2(this.y, this.x);
    }
}

// 3D Quaternion for true 3D rolling physics & ball texture rotation
export class Quaternion {
    constructor(w = 1, x = 0, y = 0, z = 0) {
        this.w = w;
        this.x = x;
        this.y = y;
        this.z = z;
    }

    setFromAxisAngle(axisX, axisY, axisZ, angle) {
        const halfAngle = angle * 0.5;
        const sin = Math.sin(halfAngle);
        this.w = Math.cos(halfAngle);
        this.x = axisX * sin;
        this.y = axisY * sin;
        this.z = axisZ * sin;
        this.normalize();
        return this;
    }

    multiply(q) {
        const w = this.w * q.w - this.x * q.x - this.y * q.y - this.z * q.z;
        const x = this.w * q.x + this.x * q.w + this.y * q.z - this.z * q.y;
        const y = this.w * q.y - this.x * q.z + this.y * q.w + this.z * q.x;
        const z = this.w * q.z + this.x * q.y - this.y * q.x + this.z * q.w;
        this.w = w;
        this.x = x;
        this.y = y;
        this.z = z;
        this.normalize();
        return this;
    }

    normalize() {
        const len = Math.sqrt(this.w * this.w + this.x * this.x + this.y * this.y + this.z * this.z);
        if (len > 0.00001) {
            this.w /= len;
            this.x /= len;
            this.y /= len;
            this.z /= len;
        } else {
            this.w = 1;
            this.x = 0;
            this.y = 0;
            this.z = 0;
        }
        return this;
    }

    // Rotate a 3D unit vector by this quaternion
    rotateVector(vx, vy, vz) {
        // q * v * q^-1
        const ix =  this.w * vx + this.y * vz - this.z * vy;
        const iy =  this.w * vy + this.z * vx - this.x * vz;
        const iz =  this.w * vz + this.x * vy - this.y * vx;
        const iw = -this.x * vx - this.y * vy - this.z * vz;

        return {
            x: ix * this.w + iw * -this.x + iy * -this.z - iz * -this.y,
            y: iy * this.w + iw * -this.y + iz * -this.x - ix * -this.z,
            z: iz * this.w + iw * -this.z + ix * -this.y - iy * -this.x
        };
    }
}

// Ray vs Circle intersection (used for aiming line & ghost ball calculation)
export function rayCircleIntersection(rayOrigin, rayDir, circleCenter, circleRadius) {
    const ox = rayOrigin.x - circleCenter.x;
    const oy = rayOrigin.y - circleCenter.y;
    const a = rayDir.x * rayDir.x + rayDir.y * rayDir.y;
    const b = 2 * (ox * rayDir.x + oy * rayDir.y);
    const c = ox * ox + oy * oy - circleRadius * circleRadius;

    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;

    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / (2 * a);
    const t2 = (-b + sqrtDisc) / (2 * a);

    if (t1 > 0.001) return t1;
    if (t2 > 0.001) return t2;
    return null;
}

// Line Segment intersection for cushion boundary tests
export function lineSegmentsIntersect(p1, p2, p3, p4) {
    const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
    if (Math.abs(d) < 0.00001) return null;

    const u = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
    const v = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;

    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
        return new Vec2(p1.x + u * (p2.x - p1.x), p1.y + u * (p2.y - p1.y));
    }
    return null;
}

// Distance from point to line segment
export function distToSegment(p, a, b) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const apx = p.x - a.x;
    const apy = p.y - a.y;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq === 0) return { dist: Math.hypot(apx, apy), closest: a.clone() };

    let t = (apx * abx + apy * aby) / abLenSq;
    t = Math.max(0, Math.min(1, t));
    const closest = new Vec2(a.x + t * abx, a.y + t * aby);
    return {
        dist: Math.hypot(p.x - closest.x, p.y - closest.y),
        closest,
        normal: new Vec2(p.x - closest.x, p.y - closest.y).normalize()
    };
}
