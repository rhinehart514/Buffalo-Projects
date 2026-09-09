var kn = { LEFT: 0, MIDDLE: 1, RIGHT: 2, ROTATE: 0, DOLLY: 1, PAN: 2 },
  Vn = { ROTATE: 0, PAN: 1, DOLLY_PAN: 2, DOLLY_ROTATE: 3 },
  oc = 0,
  Ba = 1,
  ac = 2;
var za = 1,
  Zr = 2,
  ln = 3,
  Mn = 0,
  Re = 1,
  cn = 2,
  bn = 0,
  jn = 1,
  ka = 2,
  Va = 3,
  Ha = 4,
  lc = 5,
  Un = 100,
  cc = 101,
  hc = 102,
  uc = 103,
  dc = 104,
  fc = 200,
  pc = 201,
  mc = 202,
  gc = 203,
  Mr = 204,
  Sr = 205,
  _c = 206,
  xc = 207,
  yc = 208,
  vc = 209,
  Mc = 210,
  Sc = 211,
  bc = 212,
  Ec = 213,
  Tc = 214,
  Jr = 0,
  $r = 1,
  Kr = 2,
  Qn = 3,
  jr = 4,
  Qr = 5,
  to = 6,
  eo = 7,
  Ga = 0,
  wc = 1,
  Ac = 2,
  En = 0,
  Rc = 1,
  Cc = 2,
  Ic = 3,
  no = 4,
  Pc = 5,
  Dc = 6,
  Lc = 7;
var Wa = 300,
  ai = 301,
  li = 302,
  io = 303,
  so = 304,
  Hs = 306,
  ti = 1e3,
  Ln = 1001,
  br = 1002,
  Xe = 1003,
  Uc = 1004;
var Gs = 1005;
var Qe = 1006,
  ro = 1007;
var Hn = 1008;
var nn = 1009,
  Xa = 1010,
  qa = 1011,
  qi = 1012,
  oo = 1013,
  Gn = 1014,
  hn = 1015,
  Yi = 1016,
  ao = 1017,
  lo = 1018,
  Zi = 1020,
  Ya = 35902,
  Za = 35899,
  Ja = 1021,
  $a = 1022,
  Ye = 1023,
  Pi = 1026,
  Ji = 1027,
  Ka = 1028,
  co = 1029,
  ja = 1030,
  ho = 1031;
var uo = 1033,
  Ws = 33776,
  Xs = 33777,
  qs = 33778,
  Ys = 33779,
  fo = 35840,
  po = 35841,
  mo = 35842,
  go = 35843,
  _o = 36196,
  xo = 37492,
  yo = 37496,
  vo = 37808,
  Mo = 37809,
  So = 37810,
  bo = 37811,
  Eo = 37812,
  To = 37813,
  wo = 37814,
  Ao = 37815,
  Ro = 37816,
  Co = 37817,
  Io = 37818,
  Po = 37819,
  Do = 37820,
  Lo = 37821,
  Uo = 36492,
  No = 36494,
  Fo = 36495,
  Oo = 36283,
  Bo = 36284,
  zo = 36285,
  ko = 36286;
var ds = 2300,
  Er = 2301,
  vr = 2302,
  wa = 2400,
  Aa = 2401,
  Ra = 2402;
var Nc = 3200,
  Fc = 3201;
var Qa = 0,
  Oc = 1,
  Tn = "",
  ye = "srgb",
  ei = "srgb-linear",
  fs = "linear",
  jt = "srgb";
var $n = 7680;
var Ca = 519,
  Bc = 512,
  zc = 513,
  kc = 514,
  tl = 515,
  Vc = 516,
  Hc = 517,
  Gc = 518,
  Wc = 519,
  Ia = 35044;
var el = "300 es",
  je = 2e3,
  ps = 2001;
var on = class {
    addEventListener(t, e) {
      this._listeners === void 0 && (this._listeners = {});
      let n = this._listeners;
      (n[t] === void 0 && (n[t] = []), n[t].indexOf(e) === -1 && n[t].push(e));
    }
    hasEventListener(t, e) {
      let n = this._listeners;
      return n === void 0 ? !1 : n[t] !== void 0 && n[t].indexOf(e) !== -1;
    }
    removeEventListener(t, e) {
      let n = this._listeners;
      if (n === void 0) return;
      let s = n[t];
      if (s !== void 0) {
        let r = s.indexOf(e);
        r !== -1 && s.splice(r, 1);
      }
    }
    dispatchEvent(t) {
      let e = this._listeners;
      if (e === void 0) return;
      let n = e[t.type];
      if (n !== void 0) {
        t.target = this;
        let s = n.slice(0);
        for (let r = 0, o = s.length; r < o; r++) s[r].call(this, t);
        t.target = null;
      }
    }
  },
  Me = [
    "00",
    "01",
    "02",
    "03",
    "04",
    "05",
    "06",
    "07",
    "08",
    "09",
    "0a",
    "0b",
    "0c",
    "0d",
    "0e",
    "0f",
    "10",
    "11",
    "12",
    "13",
    "14",
    "15",
    "16",
    "17",
    "18",
    "19",
    "1a",
    "1b",
    "1c",
    "1d",
    "1e",
    "1f",
    "20",
    "21",
    "22",
    "23",
    "24",
    "25",
    "26",
    "27",
    "28",
    "29",
    "2a",
    "2b",
    "2c",
    "2d",
    "2e",
    "2f",
    "30",
    "31",
    "32",
    "33",
    "34",
    "35",
    "36",
    "37",
    "38",
    "39",
    "3a",
    "3b",
    "3c",
    "3d",
    "3e",
    "3f",
    "40",
    "41",
    "42",
    "43",
    "44",
    "45",
    "46",
    "47",
    "48",
    "49",
    "4a",
    "4b",
    "4c",
    "4d",
    "4e",
    "4f",
    "50",
    "51",
    "52",
    "53",
    "54",
    "55",
    "56",
    "57",
    "58",
    "59",
    "5a",
    "5b",
    "5c",
    "5d",
    "5e",
    "5f",
    "60",
    "61",
    "62",
    "63",
    "64",
    "65",
    "66",
    "67",
    "68",
    "69",
    "6a",
    "6b",
    "6c",
    "6d",
    "6e",
    "6f",
    "70",
    "71",
    "72",
    "73",
    "74",
    "75",
    "76",
    "77",
    "78",
    "79",
    "7a",
    "7b",
    "7c",
    "7d",
    "7e",
    "7f",
    "80",
    "81",
    "82",
    "83",
    "84",
    "85",
    "86",
    "87",
    "88",
    "89",
    "8a",
    "8b",
    "8c",
    "8d",
    "8e",
    "8f",
    "90",
    "91",
    "92",
    "93",
    "94",
    "95",
    "96",
    "97",
    "98",
    "99",
    "9a",
    "9b",
    "9c",
    "9d",
    "9e",
    "9f",
    "a0",
    "a1",
    "a2",
    "a3",
    "a4",
    "a5",
    "a6",
    "a7",
    "a8",
    "a9",
    "aa",
    "ab",
    "ac",
    "ad",
    "ae",
    "af",
    "b0",
    "b1",
    "b2",
    "b3",
    "b4",
    "b5",
    "b6",
    "b7",
    "b8",
    "b9",
    "ba",
    "bb",
    "bc",
    "bd",
    "be",
    "bf",
    "c0",
    "c1",
    "c2",
    "c3",
    "c4",
    "c5",
    "c6",
    "c7",
    "c8",
    "c9",
    "ca",
    "cb",
    "cc",
    "cd",
    "ce",
    "cf",
    "d0",
    "d1",
    "d2",
    "d3",
    "d4",
    "d5",
    "d6",
    "d7",
    "d8",
    "d9",
    "da",
    "db",
    "dc",
    "dd",
    "de",
    "df",
    "e0",
    "e1",
    "e2",
    "e3",
    "e4",
    "e5",
    "e6",
    "e7",
    "e8",
    "e9",
    "ea",
    "eb",
    "ec",
    "ed",
    "ee",
    "ef",
    "f0",
    "f1",
    "f2",
    "f3",
    "f4",
    "f5",
    "f6",
    "f7",
    "f8",
    "f9",
    "fa",
    "fb",
    "fc",
    "fd",
    "fe",
    "ff",
  ],
  Fl = 1234567,
  ls = Math.PI / 180,
  Di = 180 / Math.PI;
function ci() {
  let i = (Math.random() * 4294967295) | 0,
    t = (Math.random() * 4294967295) | 0,
    e = (Math.random() * 4294967295) | 0,
    n = (Math.random() * 4294967295) | 0;
  return (
    Me[i & 255] +
    Me[(i >> 8) & 255] +
    Me[(i >> 16) & 255] +
    Me[(i >> 24) & 255] +
    "-" +
    Me[t & 255] +
    Me[(t >> 8) & 255] +
    "-" +
    Me[((t >> 16) & 15) | 64] +
    Me[(t >> 24) & 255] +
    "-" +
    Me[(e & 63) | 128] +
    Me[(e >> 8) & 255] +
    "-" +
    Me[(e >> 16) & 255] +
    Me[(e >> 24) & 255] +
    Me[n & 255] +
    Me[(n >> 8) & 255] +
    Me[(n >> 16) & 255] +
    Me[(n >> 24) & 255]
  ).toLowerCase();
}
function Ht(i, t, e) {
  return Math.max(t, Math.min(e, i));
}
function nl(i, t) {
  return ((i % t) + t) % t;
}
function Yh(i, t, e, n, s) {
  return n + ((i - t) * (s - n)) / (e - t);
}
function Zh(i, t, e) {
  return i !== t ? (e - i) / (t - i) : 0;
}
function cs(i, t, e) {
  return (1 - e) * i + e * t;
}
function Jh(i, t, e, n) {
  return cs(i, t, 1 - Math.exp(-e * n));
}
function $h(i, t = 1) {
  return t - Math.abs(nl(i, t * 2) - t);
}
function Kh(i, t, e) {
  return i <= t
    ? 0
    : i >= e
      ? 1
      : ((i = (i - t) / (e - t)), i * i * (3 - 2 * i));
}
function jh(i, t, e) {
  return i <= t
    ? 0
    : i >= e
      ? 1
      : ((i = (i - t) / (e - t)), i * i * i * (i * (i * 6 - 15) + 10));
}
function Qh(i, t) {
  return i + Math.floor(Math.random() * (t - i + 1));
}
function tu(i, t) {
  return i + Math.random() * (t - i);
}
function eu(i) {
  return i * (0.5 - Math.random());
}
function nu(i) {
  i !== void 0 && (Fl = i);
  let t = (Fl += 1831565813);
  return (
    (t = Math.imul(t ^ (t >>> 15), t | 1)),
    (t ^= t + Math.imul(t ^ (t >>> 7), t | 61)),
    ((t ^ (t >>> 14)) >>> 0) / 4294967296
  );
}
function iu(i) {
  return i * ls;
}
function su(i) {
  return i * Di;
}
function ru(i) {
  return (i & (i - 1)) === 0 && i !== 0;
}
function ou(i) {
  return Math.pow(2, Math.ceil(Math.log(i) / Math.LN2));
}
function au(i) {
  return Math.pow(2, Math.floor(Math.log(i) / Math.LN2));
}
function lu(i, t, e, n, s) {
  let r = Math.cos,
    o = Math.sin,
    a = r(e / 2),
    c = o(e / 2),
    l = r((t + n) / 2),
    h = o((t + n) / 2),
    u = r((t - n) / 2),
    d = o((t - n) / 2),
    f = r((n - t) / 2),
    g = o((n - t) / 2);
  switch (s) {
    case "XYX":
      i.set(a * h, c * u, c * d, a * l);
      break;
    case "YZY":
      i.set(c * d, a * h, c * u, a * l);
      break;
    case "ZXZ":
      i.set(c * u, c * d, a * h, a * l);
      break;
    case "XZX":
      i.set(a * h, c * g, c * f, a * l);
      break;
    case "YXY":
      i.set(c * f, a * h, c * g, a * l);
      break;
    case "ZYZ":
      i.set(c * g, c * f, a * h, a * l);
      break;
    default:
      console.warn(
        "THREE.MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: " +
          s,
      );
  }
}
function Ci(i, t) {
  switch (t.constructor) {
    case Float32Array:
      return i;
    case Uint32Array:
      return i / 4294967295;
    case Uint16Array:
      return i / 65535;
    case Uint8Array:
      return i / 255;
    case Int32Array:
      return Math.max(i / 2147483647, -1);
    case Int16Array:
      return Math.max(i / 32767, -1);
    case Int8Array:
      return Math.max(i / 127, -1);
    default:
      throw new Error("Invalid component type.");
  }
}
function we(i, t) {
  switch (t.constructor) {
    case Float32Array:
      return i;
    case Uint32Array:
      return Math.round(i * 4294967295);
    case Uint16Array:
      return Math.round(i * 65535);
    case Uint8Array:
      return Math.round(i * 255);
    case Int32Array:
      return Math.round(i * 2147483647);
    case Int16Array:
      return Math.round(i * 32767);
    case Int8Array:
      return Math.round(i * 127);
    default:
      throw new Error("Invalid component type.");
  }
}
var il = {
    DEG2RAD: ls,
    RAD2DEG: Di,
    generateUUID: ci,
    clamp: Ht,
    euclideanModulo: nl,
    mapLinear: Yh,
    inverseLerp: Zh,
    lerp: cs,
    damp: Jh,
    pingpong: $h,
    smoothstep: Kh,
    smootherstep: jh,
    randInt: Qh,
    randFloat: tu,
    randFloatSpread: eu,
    seededRandom: nu,
    degToRad: iu,
    radToDeg: su,
    isPowerOfTwo: ru,
    ceilPowerOfTwo: ou,
    floorPowerOfTwo: au,
    setQuaternionFromProperEuler: lu,
    normalize: we,
    denormalize: Ci,
  },
  lt = class i {
    constructor(t = 0, e = 0) {
      ((i.prototype.isVector2 = !0), (this.x = t), (this.y = e));
    }
    get width() {
      return this.x;
    }
    set width(t) {
      this.x = t;
    }
    get height() {
      return this.y;
    }
    set height(t) {
      this.y = t;
    }
    set(t, e) {
      return ((this.x = t), (this.y = e), this);
    }
    setScalar(t) {
      return ((this.x = t), (this.y = t), this);
    }
    setX(t) {
      return ((this.x = t), this);
    }
    setY(t) {
      return ((this.y = t), this);
    }
    setComponent(t, e) {
      switch (t) {
        case 0:
          this.x = e;
          break;
        case 1:
          this.y = e;
          break;
        default:
          throw new Error("index is out of range: " + t);
      }
      return this;
    }
    getComponent(t) {
      switch (t) {
        case 0:
          return this.x;
        case 1:
          return this.y;
        default:
          throw new Error("index is out of range: " + t);
      }
    }
    clone() {
      return new this.constructor(this.x, this.y);
    }
    copy(t) {
      return ((this.x = t.x), (this.y = t.y), this);
    }
    add(t) {
      return ((this.x += t.x), (this.y += t.y), this);
    }
    addScalar(t) {
      return ((this.x += t), (this.y += t), this);
    }
    addVectors(t, e) {
      return ((this.x = t.x + e.x), (this.y = t.y + e.y), this);
    }
    addScaledVector(t, e) {
      return ((this.x += t.x * e), (this.y += t.y * e), this);
    }
    sub(t) {
      return ((this.x -= t.x), (this.y -= t.y), this);
    }
    subScalar(t) {
      return ((this.x -= t), (this.y -= t), this);
    }
    subVectors(t, e) {
      return ((this.x = t.x - e.x), (this.y = t.y - e.y), this);
    }
    multiply(t) {
      return ((this.x *= t.x), (this.y *= t.y), this);
    }
    multiplyScalar(t) {
      return ((this.x *= t), (this.y *= t), this);
    }
    divide(t) {
      return ((this.x /= t.x), (this.y /= t.y), this);
    }
    divideScalar(t) {
      return this.multiplyScalar(1 / t);
    }
    applyMatrix3(t) {
      let e = this.x,
        n = this.y,
        s = t.elements;
      return (
        (this.x = s[0] * e + s[3] * n + s[6]),
        (this.y = s[1] * e + s[4] * n + s[7]),
        this
      );
    }
    min(t) {
      return (
        (this.x = Math.min(this.x, t.x)),
        (this.y = Math.min(this.y, t.y)),
        this
      );
    }
    max(t) {
      return (
        (this.x = Math.max(this.x, t.x)),
        (this.y = Math.max(this.y, t.y)),
        this
      );
    }
    clamp(t, e) {
      return (
        (this.x = Ht(this.x, t.x, e.x)),
        (this.y = Ht(this.y, t.y, e.y)),
        this
      );
    }
    clampScalar(t, e) {
      return ((this.x = Ht(this.x, t, e)), (this.y = Ht(this.y, t, e)), this);
    }
    clampLength(t, e) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar(Ht(n, t, e));
    }
    floor() {
      return (
        (this.x = Math.floor(this.x)),
        (this.y = Math.floor(this.y)),
        this
      );
    }
    ceil() {
      return ((this.x = Math.ceil(this.x)), (this.y = Math.ceil(this.y)), this);
    }
    round() {
      return (
        (this.x = Math.round(this.x)),
        (this.y = Math.round(this.y)),
        this
      );
    }
    roundToZero() {
      return (
        (this.x = Math.trunc(this.x)),
        (this.y = Math.trunc(this.y)),
        this
      );
    }
    negate() {
      return ((this.x = -this.x), (this.y = -this.y), this);
    }
    dot(t) {
      return this.x * t.x + this.y * t.y;
    }
    cross(t) {
      return this.x * t.y - this.y * t.x;
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y;
    }
    length() {
      return Math.sqrt(this.x * this.x + this.y * this.y);
    }
    manhattanLength() {
      return Math.abs(this.x) + Math.abs(this.y);
    }
    normalize() {
      return this.divideScalar(this.length() || 1);
    }
    angle() {
      return Math.atan2(-this.y, -this.x) + Math.PI;
    }
    angleTo(t) {
      let e = Math.sqrt(this.lengthSq() * t.lengthSq());
      if (e === 0) return Math.PI / 2;
      let n = this.dot(t) / e;
      return Math.acos(Ht(n, -1, 1));
    }
    distanceTo(t) {
      return Math.sqrt(this.distanceToSquared(t));
    }
    distanceToSquared(t) {
      let e = this.x - t.x,
        n = this.y - t.y;
      return e * e + n * n;
    }
    manhattanDistanceTo(t) {
      return Math.abs(this.x - t.x) + Math.abs(this.y - t.y);
    }
    setLength(t) {
      return this.normalize().multiplyScalar(t);
    }
    lerp(t, e) {
      return (
        (this.x += (t.x - this.x) * e),
        (this.y += (t.y - this.y) * e),
        this
      );
    }
    lerpVectors(t, e, n) {
      return (
        (this.x = t.x + (e.x - t.x) * n),
        (this.y = t.y + (e.y - t.y) * n),
        this
      );
    }
    equals(t) {
      return t.x === this.x && t.y === this.y;
    }
    fromArray(t, e = 0) {
      return ((this.x = t[e]), (this.y = t[e + 1]), this);
    }
    toArray(t = [], e = 0) {
      return ((t[e] = this.x), (t[e + 1] = this.y), t);
    }
    fromBufferAttribute(t, e) {
      return ((this.x = t.getX(e)), (this.y = t.getY(e)), this);
    }
    rotateAround(t, e) {
      let n = Math.cos(e),
        s = Math.sin(e),
        r = this.x - t.x,
        o = this.y - t.y;
      return (
        (this.x = r * n - o * s + t.x),
        (this.y = r * s + o * n + t.y),
        this
      );
    }
    random() {
      return ((this.x = Math.random()), (this.y = Math.random()), this);
    }
    *[Symbol.iterator]() {
      (yield this.x, yield this.y);
    }
  },
  qe = class {
    constructor(t = 0, e = 0, n = 0, s = 1) {
      ((this.isQuaternion = !0),
        (this._x = t),
        (this._y = e),
        (this._z = n),
        (this._w = s));
    }
    static slerpFlat(t, e, n, s, r, o, a) {
      let c = n[s + 0],
        l = n[s + 1],
        h = n[s + 2],
        u = n[s + 3],
        d = r[o + 0],
        f = r[o + 1],
        g = r[o + 2],
        y = r[o + 3];
      if (a === 0) {
        ((t[e + 0] = c), (t[e + 1] = l), (t[e + 2] = h), (t[e + 3] = u));
        return;
      }
      if (a === 1) {
        ((t[e + 0] = d), (t[e + 1] = f), (t[e + 2] = g), (t[e + 3] = y));
        return;
      }
      if (u !== y || c !== d || l !== f || h !== g) {
        let m = 1 - a,
          p = c * d + l * f + h * g + u * y,
          A = p >= 0 ? 1 : -1,
          E = 1 - p * p;
        if (E > Number.EPSILON) {
          let M = Math.sqrt(E),
            R = Math.atan2(M, p * A);
          ((m = Math.sin(m * R) / M), (a = Math.sin(a * R) / M));
        }
        let x = a * A;
        if (
          ((c = c * m + d * x),
          (l = l * m + f * x),
          (h = h * m + g * x),
          (u = u * m + y * x),
          m === 1 - a)
        ) {
          let M = 1 / Math.sqrt(c * c + l * l + h * h + u * u);
          ((c *= M), (l *= M), (h *= M), (u *= M));
        }
      }
      ((t[e] = c), (t[e + 1] = l), (t[e + 2] = h), (t[e + 3] = u));
    }
    static multiplyQuaternionsFlat(t, e, n, s, r, o) {
      let a = n[s],
        c = n[s + 1],
        l = n[s + 2],
        h = n[s + 3],
        u = r[o],
        d = r[o + 1],
        f = r[o + 2],
        g = r[o + 3];
      return (
        (t[e] = a * g + h * u + c * f - l * d),
        (t[e + 1] = c * g + h * d + l * u - a * f),
        (t[e + 2] = l * g + h * f + a * d - c * u),
        (t[e + 3] = h * g - a * u - c * d - l * f),
        t
      );
    }
    get x() {
      return this._x;
    }
    set x(t) {
      ((this._x = t), this._onChangeCallback());
    }
    get y() {
      return this._y;
    }
    set y(t) {
      ((this._y = t), this._onChangeCallback());
    }
    get z() {
      return this._z;
    }
    set z(t) {
      ((this._z = t), this._onChangeCallback());
    }
    get w() {
      return this._w;
    }
    set w(t) {
      ((this._w = t), this._onChangeCallback());
    }
    set(t, e, n, s) {
      return (
        (this._x = t),
        (this._y = e),
        (this._z = n),
        (this._w = s),
        this._onChangeCallback(),
        this
      );
    }
    clone() {
      return new this.constructor(this._x, this._y, this._z, this._w);
    }
    copy(t) {
      return (
        (this._x = t.x),
        (this._y = t.y),
        (this._z = t.z),
        (this._w = t.w),
        this._onChangeCallback(),
        this
      );
    }
    setFromEuler(t, e = !0) {
      let n = t._x,
        s = t._y,
        r = t._z,
        o = t._order,
        a = Math.cos,
        c = Math.sin,
        l = a(n / 2),
        h = a(s / 2),
        u = a(r / 2),
        d = c(n / 2),
        f = c(s / 2),
        g = c(r / 2);
      switch (o) {
        case "XYZ":
          ((this._x = d * h * u + l * f * g),
            (this._y = l * f * u - d * h * g),
            (this._z = l * h * g + d * f * u),
            (this._w = l * h * u - d * f * g));
          break;
        case "YXZ":
          ((this._x = d * h * u + l * f * g),
            (this._y = l * f * u - d * h * g),
            (this._z = l * h * g - d * f * u),
            (this._w = l * h * u + d * f * g));
          break;
        case "ZXY":
          ((this._x = d * h * u - l * f * g),
            (this._y = l * f * u + d * h * g),
            (this._z = l * h * g + d * f * u),
            (this._w = l * h * u - d * f * g));
          break;
        case "ZYX":
          ((this._x = d * h * u - l * f * g),
            (this._y = l * f * u + d * h * g),
            (this._z = l * h * g - d * f * u),
            (this._w = l * h * u + d * f * g));
          break;
        case "YZX":
          ((this._x = d * h * u + l * f * g),
            (this._y = l * f * u + d * h * g),
            (this._z = l * h * g - d * f * u),
            (this._w = l * h * u - d * f * g));
          break;
        case "XZY":
          ((this._x = d * h * u - l * f * g),
            (this._y = l * f * u - d * h * g),
            (this._z = l * h * g + d * f * u),
            (this._w = l * h * u + d * f * g));
          break;
        default:
          console.warn(
            "THREE.Quaternion: .setFromEuler() encountered an unknown order: " +
              o,
          );
      }
      return (e === !0 && this._onChangeCallback(), this);
    }
    setFromAxisAngle(t, e) {
      let n = e / 2,
        s = Math.sin(n);
      return (
        (this._x = t.x * s),
        (this._y = t.y * s),
        (this._z = t.z * s),
        (this._w = Math.cos(n)),
        this._onChangeCallback(),
        this
      );
    }
    setFromRotationMatrix(t) {
      let e = t.elements,
        n = e[0],
        s = e[4],
        r = e[8],
        o = e[1],
        a = e[5],
        c = e[9],
        l = e[2],
        h = e[6],
        u = e[10],
        d = n + a + u;
      if (d > 0) {
        let f = 0.5 / Math.sqrt(d + 1);
        ((this._w = 0.25 / f),
          (this._x = (h - c) * f),
          (this._y = (r - l) * f),
          (this._z = (o - s) * f));
      } else if (n > a && n > u) {
        let f = 2 * Math.sqrt(1 + n - a - u);
        ((this._w = (h - c) / f),
          (this._x = 0.25 * f),
          (this._y = (s + o) / f),
          (this._z = (r + l) / f));
      } else if (a > u) {
        let f = 2 * Math.sqrt(1 + a - n - u);
        ((this._w = (r - l) / f),
          (this._x = (s + o) / f),
          (this._y = 0.25 * f),
          (this._z = (c + h) / f));
      } else {
        let f = 2 * Math.sqrt(1 + u - n - a);
        ((this._w = (o - s) / f),
          (this._x = (r + l) / f),
          (this._y = (c + h) / f),
          (this._z = 0.25 * f));
      }
      return (this._onChangeCallback(), this);
    }
    setFromUnitVectors(t, e) {
      let n = t.dot(e) + 1;
      return (
        n < 1e-8
          ? ((n = 0),
            Math.abs(t.x) > Math.abs(t.z)
              ? ((this._x = -t.y),
                (this._y = t.x),
                (this._z = 0),
                (this._w = n))
              : ((this._x = 0),
                (this._y = -t.z),
                (this._z = t.y),
                (this._w = n)))
          : ((this._x = t.y * e.z - t.z * e.y),
            (this._y = t.z * e.x - t.x * e.z),
            (this._z = t.x * e.y - t.y * e.x),
            (this._w = n)),
        this.normalize()
      );
    }
    angleTo(t) {
      return 2 * Math.acos(Math.abs(Ht(this.dot(t), -1, 1)));
    }
    rotateTowards(t, e) {
      let n = this.angleTo(t);
      if (n === 0) return this;
      let s = Math.min(1, e / n);
      return (this.slerp(t, s), this);
    }
    identity() {
      return this.set(0, 0, 0, 1);
    }
    invert() {
      return this.conjugate();
    }
    conjugate() {
      return (
        (this._x *= -1),
        (this._y *= -1),
        (this._z *= -1),
        this._onChangeCallback(),
        this
      );
    }
    dot(t) {
      return this._x * t._x + this._y * t._y + this._z * t._z + this._w * t._w;
    }
    lengthSq() {
      return (
        this._x * this._x +
        this._y * this._y +
        this._z * this._z +
        this._w * this._w
      );
    }
    length() {
      return Math.sqrt(
        this._x * this._x +
          this._y * this._y +
          this._z * this._z +
          this._w * this._w,
      );
    }
    normalize() {
      let t = this.length();
      return (
        t === 0
          ? ((this._x = 0), (this._y = 0), (this._z = 0), (this._w = 1))
          : ((t = 1 / t),
            (this._x = this._x * t),
            (this._y = this._y * t),
            (this._z = this._z * t),
            (this._w = this._w * t)),
        this._onChangeCallback(),
        this
      );
    }
    multiply(t) {
      return this.multiplyQuaternions(this, t);
    }
    premultiply(t) {
      return this.multiplyQuaternions(t, this);
    }
    multiplyQuaternions(t, e) {
      let n = t._x,
        s = t._y,
        r = t._z,
        o = t._w,
        a = e._x,
        c = e._y,
        l = e._z,
        h = e._w;
      return (
        (this._x = n * h + o * a + s * l - r * c),
        (this._y = s * h + o * c + r * a - n * l),
        (this._z = r * h + o * l + n * c - s * a),
        (this._w = o * h - n * a - s * c - r * l),
        this._onChangeCallback(),
        this
      );
    }
    slerp(t, e) {
      if (e === 0) return this;
      if (e === 1) return this.copy(t);
      let n = this._x,
        s = this._y,
        r = this._z,
        o = this._w,
        a = o * t._w + n * t._x + s * t._y + r * t._z;
      if (
        (a < 0
          ? ((this._w = -t._w),
            (this._x = -t._x),
            (this._y = -t._y),
            (this._z = -t._z),
            (a = -a))
          : this.copy(t),
        a >= 1)
      )
        return (
          (this._w = o),
          (this._x = n),
          (this._y = s),
          (this._z = r),
          this
        );
      let c = 1 - a * a;
      if (c <= Number.EPSILON) {
        let f = 1 - e;
        return (
          (this._w = f * o + e * this._w),
          (this._x = f * n + e * this._x),
          (this._y = f * s + e * this._y),
          (this._z = f * r + e * this._z),
          this.normalize(),
          this
        );
      }
      let l = Math.sqrt(c),
        h = Math.atan2(l, a),
        u = Math.sin((1 - e) * h) / l,
        d = Math.sin(e * h) / l;
      return (
        (this._w = o * u + this._w * d),
        (this._x = n * u + this._x * d),
        (this._y = s * u + this._y * d),
        (this._z = r * u + this._z * d),
        this._onChangeCallback(),
        this
      );
    }
    slerpQuaternions(t, e, n) {
      return this.copy(t).slerp(e, n);
    }
    random() {
      let t = 2 * Math.PI * Math.random(),
        e = 2 * Math.PI * Math.random(),
        n = Math.random(),
        s = Math.sqrt(1 - n),
        r = Math.sqrt(n);
      return this.set(
        s * Math.sin(t),
        s * Math.cos(t),
        r * Math.sin(e),
        r * Math.cos(e),
      );
    }
    equals(t) {
      return (
        t._x === this._x &&
        t._y === this._y &&
        t._z === this._z &&
        t._w === this._w
      );
    }
    fromArray(t, e = 0) {
      return (
        (this._x = t[e]),
        (this._y = t[e + 1]),
        (this._z = t[e + 2]),
        (this._w = t[e + 3]),
        this._onChangeCallback(),
        this
      );
    }
    toArray(t = [], e = 0) {
      return (
        (t[e] = this._x),
        (t[e + 1] = this._y),
        (t[e + 2] = this._z),
        (t[e + 3] = this._w),
        t
      );
    }
    fromBufferAttribute(t, e) {
      return (
        (this._x = t.getX(e)),
        (this._y = t.getY(e)),
        (this._z = t.getZ(e)),
        (this._w = t.getW(e)),
        this._onChangeCallback(),
        this
      );
    }
    toJSON() {
      return this.toArray();
    }
    _onChange(t) {
      return ((this._onChangeCallback = t), this);
    }
    _onChangeCallback() {}
    *[Symbol.iterator]() {
      (yield this._x, yield this._y, yield this._z, yield this._w);
    }
  },
  D = class i {
    constructor(t = 0, e = 0, n = 0) {
      ((i.prototype.isVector3 = !0), (this.x = t), (this.y = e), (this.z = n));
    }
    set(t, e, n) {
      return (
        n === void 0 && (n = this.z),
        (this.x = t),
        (this.y = e),
        (this.z = n),
        this
      );
    }
    setScalar(t) {
      return ((this.x = t), (this.y = t), (this.z = t), this);
    }
    setX(t) {
      return ((this.x = t), this);
    }
    setY(t) {
      return ((this.y = t), this);
    }
    setZ(t) {
      return ((this.z = t), this);
    }
    setComponent(t, e) {
      switch (t) {
        case 0:
          this.x = e;
          break;
        case 1:
          this.y = e;
          break;
        case 2:
          this.z = e;
          break;
        default:
          throw new Error("index is out of range: " + t);
      }
      return this;
    }
    getComponent(t) {
      switch (t) {
        case 0:
          return this.x;
        case 1:
          return this.y;
        case 2:
          return this.z;
        default:
          throw new Error("index is out of range: " + t);
      }
    }
    clone() {
      return new this.constructor(this.x, this.y, this.z);
    }
    copy(t) {
      return ((this.x = t.x), (this.y = t.y), (this.z = t.z), this);
    }
    add(t) {
      return ((this.x += t.x), (this.y += t.y), (this.z += t.z), this);
    }
    addScalar(t) {
      return ((this.x += t), (this.y += t), (this.z += t), this);
    }
    addVectors(t, e) {
      return (
        (this.x = t.x + e.x),
        (this.y = t.y + e.y),
        (this.z = t.z + e.z),
        this
      );
    }
    addScaledVector(t, e) {
      return (
        (this.x += t.x * e),
        (this.y += t.y * e),
        (this.z += t.z * e),
        this
      );
    }
    sub(t) {
      return ((this.x -= t.x), (this.y -= t.y), (this.z -= t.z), this);
    }
    subScalar(t) {
      return ((this.x -= t), (this.y -= t), (this.z -= t), this);
    }
    subVectors(t, e) {
      return (
        (this.x = t.x - e.x),
        (this.y = t.y - e.y),
        (this.z = t.z - e.z),
        this
      );
    }
    multiply(t) {
      return ((this.x *= t.x), (this.y *= t.y), (this.z *= t.z), this);
    }
    multiplyScalar(t) {
      return ((this.x *= t), (this.y *= t), (this.z *= t), this);
    }
    multiplyVectors(t, e) {
      return (
        (this.x = t.x * e.x),
        (this.y = t.y * e.y),
        (this.z = t.z * e.z),
        this
      );
    }
    applyEuler(t) {
      return this.applyQuaternion(Ol.setFromEuler(t));
    }
    applyAxisAngle(t, e) {
      return this.applyQuaternion(Ol.setFromAxisAngle(t, e));
    }
    applyMatrix3(t) {
      let e = this.x,
        n = this.y,
        s = this.z,
        r = t.elements;
      return (
        (this.x = r[0] * e + r[3] * n + r[6] * s),
        (this.y = r[1] * e + r[4] * n + r[7] * s),
        (this.z = r[2] * e + r[5] * n + r[8] * s),
        this
      );
    }
    applyNormalMatrix(t) {
      return this.applyMatrix3(t).normalize();
    }
    applyMatrix4(t) {
      let e = this.x,
        n = this.y,
        s = this.z,
        r = t.elements,
        o = 1 / (r[3] * e + r[7] * n + r[11] * s + r[15]);
      return (
        (this.x = (r[0] * e + r[4] * n + r[8] * s + r[12]) * o),
        (this.y = (r[1] * e + r[5] * n + r[9] * s + r[13]) * o),
        (this.z = (r[2] * e + r[6] * n + r[10] * s + r[14]) * o),
        this
      );
    }
    applyQuaternion(t) {
      let e = this.x,
        n = this.y,
        s = this.z,
        r = t.x,
        o = t.y,
        a = t.z,
        c = t.w,
        l = 2 * (o * s - a * n),
        h = 2 * (a * e - r * s),
        u = 2 * (r * n - o * e);
      return (
        (this.x = e + c * l + o * u - a * h),
        (this.y = n + c * h + a * l - r * u),
        (this.z = s + c * u + r * h - o * l),
        this
      );
    }
    project(t) {
      return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(
        t.projectionMatrix,
      );
    }
    unproject(t) {
      return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(
        t.matrixWorld,
      );
    }
    transformDirection(t) {
      let e = this.x,
        n = this.y,
        s = this.z,
        r = t.elements;
      return (
        (this.x = r[0] * e + r[4] * n + r[8] * s),
        (this.y = r[1] * e + r[5] * n + r[9] * s),
        (this.z = r[2] * e + r[6] * n + r[10] * s),
        this.normalize()
      );
    }
    divide(t) {
      return ((this.x /= t.x), (this.y /= t.y), (this.z /= t.z), this);
    }
    divideScalar(t) {
      return this.multiplyScalar(1 / t);
    }
    min(t) {
      return (
        (this.x = Math.min(this.x, t.x)),
        (this.y = Math.min(this.y, t.y)),
        (this.z = Math.min(this.z, t.z)),
        this
      );
    }
    max(t) {
      return (
        (this.x = Math.max(this.x, t.x)),
        (this.y = Math.max(this.y, t.y)),
        (this.z = Math.max(this.z, t.z)),
        this
      );
    }
    clamp(t, e) {
      return (
        (this.x = Ht(this.x, t.x, e.x)),
        (this.y = Ht(this.y, t.y, e.y)),
        (this.z = Ht(this.z, t.z, e.z)),
        this
      );
    }
    clampScalar(t, e) {
      return (
        (this.x = Ht(this.x, t, e)),
        (this.y = Ht(this.y, t, e)),
        (this.z = Ht(this.z, t, e)),
        this
      );
    }
    clampLength(t, e) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar(Ht(n, t, e));
    }
    floor() {
      return (
        (this.x = Math.floor(this.x)),
        (this.y = Math.floor(this.y)),
        (this.z = Math.floor(this.z)),
        this
      );
    }
    ceil() {
      return (
        (this.x = Math.ceil(this.x)),
        (this.y = Math.ceil(this.y)),
        (this.z = Math.ceil(this.z)),
        this
      );
    }
    round() {
      return (
        (this.x = Math.round(this.x)),
        (this.y = Math.round(this.y)),
        (this.z = Math.round(this.z)),
        this
      );
    }
    roundToZero() {
      return (
        (this.x = Math.trunc(this.x)),
        (this.y = Math.trunc(this.y)),
        (this.z = Math.trunc(this.z)),
        this
      );
    }
    negate() {
      return ((this.x = -this.x), (this.y = -this.y), (this.z = -this.z), this);
    }
    dot(t) {
      return this.x * t.x + this.y * t.y + this.z * t.z;
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y + this.z * this.z;
    }
    length() {
      return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
    }
    manhattanLength() {
      return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
    }
    normalize() {
      return this.divideScalar(this.length() || 1);
    }
    setLength(t) {
      return this.normalize().multiplyScalar(t);
    }
    lerp(t, e) {
      return (
        (this.x += (t.x - this.x) * e),
        (this.y += (t.y - this.y) * e),
        (this.z += (t.z - this.z) * e),
        this
      );
    }
    lerpVectors(t, e, n) {
      return (
        (this.x = t.x + (e.x - t.x) * n),
        (this.y = t.y + (e.y - t.y) * n),
        (this.z = t.z + (e.z - t.z) * n),
        this
      );
    }
    cross(t) {
      return this.crossVectors(this, t);
    }
    crossVectors(t, e) {
      let n = t.x,
        s = t.y,
        r = t.z,
        o = e.x,
        a = e.y,
        c = e.z;
      return (
        (this.x = s * c - r * a),
        (this.y = r * o - n * c),
        (this.z = n * a - s * o),
        this
      );
    }
    projectOnVector(t) {
      let e = t.lengthSq();
      if (e === 0) return this.set(0, 0, 0);
      let n = t.dot(this) / e;
      return this.copy(t).multiplyScalar(n);
    }
    projectOnPlane(t) {
      return (ea.copy(this).projectOnVector(t), this.sub(ea));
    }
    reflect(t) {
      return this.sub(ea.copy(t).multiplyScalar(2 * this.dot(t)));
    }
    angleTo(t) {
      let e = Math.sqrt(this.lengthSq() * t.lengthSq());
      if (e === 0) return Math.PI / 2;
      let n = this.dot(t) / e;
      return Math.acos(Ht(n, -1, 1));
    }
    distanceTo(t) {
      return Math.sqrt(this.distanceToSquared(t));
    }
    distanceToSquared(t) {
      let e = this.x - t.x,
        n = this.y - t.y,
        s = this.z - t.z;
      return e * e + n * n + s * s;
    }
    manhattanDistanceTo(t) {
      return (
        Math.abs(this.x - t.x) + Math.abs(this.y - t.y) + Math.abs(this.z - t.z)
      );
    }
    setFromSpherical(t) {
      return this.setFromSphericalCoords(t.radius, t.phi, t.theta);
    }
    setFromSphericalCoords(t, e, n) {
      let s = Math.sin(e) * t;
      return (
        (this.x = s * Math.sin(n)),
        (this.y = Math.cos(e) * t),
        (this.z = s * Math.cos(n)),
        this
      );
    }
    setFromCylindrical(t) {
      return this.setFromCylindricalCoords(t.radius, t.theta, t.y);
    }
    setFromCylindricalCoords(t, e, n) {
      return (
        (this.x = t * Math.sin(e)),
        (this.y = n),
        (this.z = t * Math.cos(e)),
        this
      );
    }
    setFromMatrixPosition(t) {
      let e = t.elements;
      return ((this.x = e[12]), (this.y = e[13]), (this.z = e[14]), this);
    }
    setFromMatrixScale(t) {
      let e = this.setFromMatrixColumn(t, 0).length(),
        n = this.setFromMatrixColumn(t, 1).length(),
        s = this.setFromMatrixColumn(t, 2).length();
      return ((this.x = e), (this.y = n), (this.z = s), this);
    }
    setFromMatrixColumn(t, e) {
      return this.fromArray(t.elements, e * 4);
    }
    setFromMatrix3Column(t, e) {
      return this.fromArray(t.elements, e * 3);
    }
    setFromEuler(t) {
      return ((this.x = t._x), (this.y = t._y), (this.z = t._z), this);
    }
    setFromColor(t) {
      return ((this.x = t.r), (this.y = t.g), (this.z = t.b), this);
    }
    equals(t) {
      return t.x === this.x && t.y === this.y && t.z === this.z;
    }
    fromArray(t, e = 0) {
      return ((this.x = t[e]), (this.y = t[e + 1]), (this.z = t[e + 2]), this);
    }
    toArray(t = [], e = 0) {
      return ((t[e] = this.x), (t[e + 1] = this.y), (t[e + 2] = this.z), t);
    }
    fromBufferAttribute(t, e) {
      return (
        (this.x = t.getX(e)),
        (this.y = t.getY(e)),
        (this.z = t.getZ(e)),
        this
      );
    }
    random() {
      return (
        (this.x = Math.random()),
        (this.y = Math.random()),
        (this.z = Math.random()),
        this
      );
    }
    randomDirection() {
      let t = Math.random() * Math.PI * 2,
        e = Math.random() * 2 - 1,
        n = Math.sqrt(1 - e * e);
      return (
        (this.x = n * Math.cos(t)),
        (this.y = e),
        (this.z = n * Math.sin(t)),
        this
      );
    }
    *[Symbol.iterator]() {
      (yield this.x, yield this.y, yield this.z);
    }
  },
  ea = new D(),
  Ol = new qe(),
  zt = class i {
    constructor(t, e, n, s, r, o, a, c, l) {
      ((i.prototype.isMatrix3 = !0),
        (this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1]),
        t !== void 0 && this.set(t, e, n, s, r, o, a, c, l));
    }
    set(t, e, n, s, r, o, a, c, l) {
      let h = this.elements;
      return (
        (h[0] = t),
        (h[1] = s),
        (h[2] = a),
        (h[3] = e),
        (h[4] = r),
        (h[5] = c),
        (h[6] = n),
        (h[7] = o),
        (h[8] = l),
        this
      );
    }
    identity() {
      return (this.set(1, 0, 0, 0, 1, 0, 0, 0, 1), this);
    }
    copy(t) {
      let e = this.elements,
        n = t.elements;
      return (
        (e[0] = n[0]),
        (e[1] = n[1]),
        (e[2] = n[2]),
        (e[3] = n[3]),
        (e[4] = n[4]),
        (e[5] = n[5]),
        (e[6] = n[6]),
        (e[7] = n[7]),
        (e[8] = n[8]),
        this
      );
    }
    extractBasis(t, e, n) {
      return (
        t.setFromMatrix3Column(this, 0),
        e.setFromMatrix3Column(this, 1),
        n.setFromMatrix3Column(this, 2),
        this
      );
    }
    setFromMatrix4(t) {
      let e = t.elements;
      return (
        this.set(e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]),
        this
      );
    }
    multiply(t) {
      return this.multiplyMatrices(this, t);
    }
    premultiply(t) {
      return this.multiplyMatrices(t, this);
    }
    multiplyMatrices(t, e) {
      let n = t.elements,
        s = e.elements,
        r = this.elements,
        o = n[0],
        a = n[3],
        c = n[6],
        l = n[1],
        h = n[4],
        u = n[7],
        d = n[2],
        f = n[5],
        g = n[8],
        y = s[0],
        m = s[3],
        p = s[6],
        A = s[1],
        E = s[4],
        x = s[7],
        M = s[2],
        R = s[5],
        I = s[8];
      return (
        (r[0] = o * y + a * A + c * M),
        (r[3] = o * m + a * E + c * R),
        (r[6] = o * p + a * x + c * I),
        (r[1] = l * y + h * A + u * M),
        (r[4] = l * m + h * E + u * R),
        (r[7] = l * p + h * x + u * I),
        (r[2] = d * y + f * A + g * M),
        (r[5] = d * m + f * E + g * R),
        (r[8] = d * p + f * x + g * I),
        this
      );
    }
    multiplyScalar(t) {
      let e = this.elements;
      return (
        (e[0] *= t),
        (e[3] *= t),
        (e[6] *= t),
        (e[1] *= t),
        (e[4] *= t),
        (e[7] *= t),
        (e[2] *= t),
        (e[5] *= t),
        (e[8] *= t),
        this
      );
    }
    determinant() {
      let t = this.elements,
        e = t[0],
        n = t[1],
        s = t[2],
        r = t[3],
        o = t[4],
        a = t[5],
        c = t[6],
        l = t[7],
        h = t[8];
      return (
        e * o * h - e * a * l - n * r * h + n * a * c + s * r * l - s * o * c
      );
    }
    invert() {
      let t = this.elements,
        e = t[0],
        n = t[1],
        s = t[2],
        r = t[3],
        o = t[4],
        a = t[5],
        c = t[6],
        l = t[7],
        h = t[8],
        u = h * o - a * l,
        d = a * c - h * r,
        f = l * r - o * c,
        g = e * u + n * d + s * f;
      if (g === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
      let y = 1 / g;
      return (
        (t[0] = u * y),
        (t[1] = (s * l - h * n) * y),
        (t[2] = (a * n - s * o) * y),
        (t[3] = d * y),
        (t[4] = (h * e - s * c) * y),
        (t[5] = (s * r - a * e) * y),
        (t[6] = f * y),
        (t[7] = (n * c - l * e) * y),
        (t[8] = (o * e - n * r) * y),
        this
      );
    }
    transpose() {
      let t,
        e = this.elements;
      return (
        (t = e[1]),
        (e[1] = e[3]),
        (e[3] = t),
        (t = e[2]),
        (e[2] = e[6]),
        (e[6] = t),
        (t = e[5]),
        (e[5] = e[7]),
        (e[7] = t),
        this
      );
    }
    getNormalMatrix(t) {
      return this.setFromMatrix4(t).invert().transpose();
    }
    transposeIntoArray(t) {
      let e = this.elements;
      return (
        (t[0] = e[0]),
        (t[1] = e[3]),
        (t[2] = e[6]),
        (t[3] = e[1]),
        (t[4] = e[4]),
        (t[5] = e[7]),
        (t[6] = e[2]),
        (t[7] = e[5]),
        (t[8] = e[8]),
        this
      );
    }
    setUvTransform(t, e, n, s, r, o, a) {
      let c = Math.cos(r),
        l = Math.sin(r);
      return (
        this.set(
          n * c,
          n * l,
          -n * (c * o + l * a) + o + t,
          -s * l,
          s * c,
          -s * (-l * o + c * a) + a + e,
          0,
          0,
          1,
        ),
        this
      );
    }
    scale(t, e) {
      return (this.premultiply(na.makeScale(t, e)), this);
    }
    rotate(t) {
      return (this.premultiply(na.makeRotation(-t)), this);
    }
    translate(t, e) {
      return (this.premultiply(na.makeTranslation(t, e)), this);
    }
    makeTranslation(t, e) {
      return (
        t.isVector2
          ? this.set(1, 0, t.x, 0, 1, t.y, 0, 0, 1)
          : this.set(1, 0, t, 0, 1, e, 0, 0, 1),
        this
      );
    }
    makeRotation(t) {
      let e = Math.cos(t),
        n = Math.sin(t);
      return (this.set(e, -n, 0, n, e, 0, 0, 0, 1), this);
    }
    makeScale(t, e) {
      return (this.set(t, 0, 0, 0, e, 0, 0, 0, 1), this);
    }
    equals(t) {
      let e = this.elements,
        n = t.elements;
      for (let s = 0; s < 9; s++) if (e[s] !== n[s]) return !1;
      return !0;
    }
    fromArray(t, e = 0) {
      for (let n = 0; n < 9; n++) this.elements[n] = t[n + e];
      return this;
    }
    toArray(t = [], e = 0) {
      let n = this.elements;
      return (
        (t[e] = n[0]),
        (t[e + 1] = n[1]),
        (t[e + 2] = n[2]),
        (t[e + 3] = n[3]),
        (t[e + 4] = n[4]),
        (t[e + 5] = n[5]),
        (t[e + 6] = n[6]),
        (t[e + 7] = n[7]),
        (t[e + 8] = n[8]),
        t
      );
    }
    clone() {
      return new this.constructor().fromArray(this.elements);
    }
  },
  na = new zt();
function sl(i) {
  for (let t = i.length - 1; t >= 0; --t) if (i[t] >= 65535) return !0;
  return !1;
}
function ms(i) {
  return document.createElementNS("http://www.w3.org/1999/xhtml", i);
}
function Xc() {
  let i = ms("canvas");
  return ((i.style.display = "block"), i);
}
var Bl = {};
function Li(i) {
  i in Bl || ((Bl[i] = !0), console.warn(i));
}
function qc(i, t, e) {
  return new Promise(function (n, s) {
    function r() {
      switch (i.clientWaitSync(t, i.SYNC_FLUSH_COMMANDS_BIT, 0)) {
        case i.WAIT_FAILED:
          s();
          break;
        case i.TIMEOUT_EXPIRED:
          setTimeout(r, e);
          break;
        default:
          n();
      }
    }
    setTimeout(r, e);
  });
}
var zl = new zt().set(
    0.4123908,
    0.3575843,
    0.1804808,
    0.212639,
    0.7151687,
    0.0721923,
    0.0193308,
    0.1191948,
    0.9505322,
  ),
  kl = new zt().set(
    3.2409699,
    -1.5373832,
    -0.4986108,
    -0.9692436,
    1.8759675,
    0.0415551,
    0.0556301,
    -0.203977,
    1.0569715,
  );
function cu() {
  let i = {
      enabled: !0,
      workingColorSpace: ei,
      spaces: {},
      convert: function (s, r, o) {
        return (
          this.enabled === !1 ||
            r === o ||
            !r ||
            !o ||
            (this.spaces[r].transfer === jt &&
              ((s.r = vn(s.r)), (s.g = vn(s.g)), (s.b = vn(s.b))),
            this.spaces[r].primaries !== this.spaces[o].primaries &&
              (s.applyMatrix3(this.spaces[r].toXYZ),
              s.applyMatrix3(this.spaces[o].fromXYZ)),
            this.spaces[o].transfer === jt &&
              ((s.r = Ii(s.r)), (s.g = Ii(s.g)), (s.b = Ii(s.b)))),
          s
        );
      },
      workingToColorSpace: function (s, r) {
        return this.convert(s, this.workingColorSpace, r);
      },
      colorSpaceToWorking: function (s, r) {
        return this.convert(s, r, this.workingColorSpace);
      },
      getPrimaries: function (s) {
        return this.spaces[s].primaries;
      },
      getTransfer: function (s) {
        return s === Tn ? fs : this.spaces[s].transfer;
      },
      getToneMappingMode: function (s) {
        return (
          this.spaces[s].outputColorSpaceConfig.toneMappingMode || "standard"
        );
      },
      getLuminanceCoefficients: function (s, r = this.workingColorSpace) {
        return s.fromArray(this.spaces[r].luminanceCoefficients);
      },
      define: function (s) {
        Object.assign(this.spaces, s);
      },
      _getMatrix: function (s, r, o) {
        return s.copy(this.spaces[r].toXYZ).multiply(this.spaces[o].fromXYZ);
      },
      _getDrawingBufferColorSpace: function (s) {
        return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace;
      },
      _getUnpackColorSpace: function (s = this.workingColorSpace) {
        return this.spaces[s].workingColorSpaceConfig.unpackColorSpace;
      },
      fromWorkingColorSpace: function (s, r) {
        return (
          Li(
            "THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace().",
          ),
          i.workingToColorSpace(s, r)
        );
      },
      toWorkingColorSpace: function (s, r) {
        return (
          Li(
            "THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking().",
          ),
          i.colorSpaceToWorking(s, r)
        );
      },
    },
    t = [0.64, 0.33, 0.3, 0.6, 0.15, 0.06],
    e = [0.2126, 0.7152, 0.0722],
    n = [0.3127, 0.329];
  return (
    i.define({
      [ei]: {
        primaries: t,
        whitePoint: n,
        transfer: fs,
        toXYZ: zl,
        fromXYZ: kl,
        luminanceCoefficients: e,
        workingColorSpaceConfig: { unpackColorSpace: ye },
        outputColorSpaceConfig: { drawingBufferColorSpace: ye },
      },
      [ye]: {
        primaries: t,
        whitePoint: n,
        transfer: jt,
        toXYZ: zl,
        fromXYZ: kl,
        luminanceCoefficients: e,
        outputColorSpaceConfig: { drawingBufferColorSpace: ye },
      },
    }),
    i
  );
}
var Jt = cu();
function vn(i) {
  return i < 0.04045
    ? i * 0.0773993808
    : Math.pow(i * 0.9478672986 + 0.0521327014, 2.4);
}
function Ii(i) {
  return i < 0.0031308 ? i * 12.92 : 1.055 * Math.pow(i, 0.41666) - 0.055;
}
var _i,
  Tr = class {
    static getDataURL(t, e = "image/png") {
      if (/^data:/i.test(t.src) || typeof HTMLCanvasElement > "u") return t.src;
      let n;
      if (t instanceof HTMLCanvasElement) n = t;
      else {
        (_i === void 0 && (_i = ms("canvas")),
          (_i.width = t.width),
          (_i.height = t.height));
        let s = _i.getContext("2d");
        (t instanceof ImageData
          ? s.putImageData(t, 0, 0)
          : s.drawImage(t, 0, 0, t.width, t.height),
          (n = _i));
      }
      return n.toDataURL(e);
    }
    static sRGBToLinear(t) {
      if (
        (typeof HTMLImageElement < "u" && t instanceof HTMLImageElement) ||
        (typeof HTMLCanvasElement < "u" && t instanceof HTMLCanvasElement) ||
        (typeof ImageBitmap < "u" && t instanceof ImageBitmap)
      ) {
        let e = ms("canvas");
        ((e.width = t.width), (e.height = t.height));
        let n = e.getContext("2d");
        n.drawImage(t, 0, 0, t.width, t.height);
        let s = n.getImageData(0, 0, t.width, t.height),
          r = s.data;
        for (let o = 0; o < r.length; o++) r[o] = vn(r[o] / 255) * 255;
        return (n.putImageData(s, 0, 0), e);
      } else if (t.data) {
        let e = t.data.slice(0);
        for (let n = 0; n < e.length; n++)
          e instanceof Uint8Array || e instanceof Uint8ClampedArray
            ? (e[n] = Math.floor(vn(e[n] / 255) * 255))
            : (e[n] = vn(e[n]));
        return { data: e, width: t.width, height: t.height };
      } else
        return (
          console.warn(
            "THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.",
          ),
          t
        );
    }
  },
  hu = 0,
  Ui = class {
    constructor(t = null) {
      ((this.isSource = !0),
        Object.defineProperty(this, "id", { value: hu++ }),
        (this.uuid = ci()),
        (this.data = t),
        (this.dataReady = !0),
        (this.version = 0));
    }
    getSize(t) {
      let e = this.data;
      return (
        typeof HTMLVideoElement < "u" && e instanceof HTMLVideoElement
          ? t.set(e.videoWidth, e.videoHeight, 0)
          : e instanceof VideoFrame
            ? t.set(e.displayHeight, e.displayWidth, 0)
            : e !== null
              ? t.set(e.width, e.height, e.depth || 0)
              : t.set(0, 0, 0),
        t
      );
    }
    set needsUpdate(t) {
      t === !0 && this.version++;
    }
    toJSON(t) {
      let e = t === void 0 || typeof t == "string";
      if (!e && t.images[this.uuid] !== void 0) return t.images[this.uuid];
      let n = { uuid: this.uuid, url: "" },
        s = this.data;
      if (s !== null) {
        let r;
        if (Array.isArray(s)) {
          r = [];
          for (let o = 0, a = s.length; o < a; o++)
            s[o].isDataTexture ? r.push(ia(s[o].image)) : r.push(ia(s[o]));
        } else r = ia(s);
        n.url = r;
      }
      return (e || (t.images[this.uuid] = n), n);
    }
  };
function ia(i) {
  return (typeof HTMLImageElement < "u" && i instanceof HTMLImageElement) ||
    (typeof HTMLCanvasElement < "u" && i instanceof HTMLCanvasElement) ||
    (typeof ImageBitmap < "u" && i instanceof ImageBitmap)
    ? Tr.getDataURL(i)
    : i.data
      ? {
          data: Array.from(i.data),
          width: i.width,
          height: i.height,
          type: i.data.constructor.name,
        }
      : (console.warn("THREE.Texture: Unable to serialize Texture."), {});
}
var uu = 0,
  sa = new D(),
  De = class i extends on {
    constructor(
      t = i.DEFAULT_IMAGE,
      e = i.DEFAULT_MAPPING,
      n = Ln,
      s = Ln,
      r = Qe,
      o = Hn,
      a = Ye,
      c = nn,
      l = i.DEFAULT_ANISOTROPY,
      h = Tn,
    ) {
      (super(),
        (this.isTexture = !0),
        Object.defineProperty(this, "id", { value: uu++ }),
        (this.uuid = ci()),
        (this.name = ""),
        (this.source = new Ui(t)),
        (this.mipmaps = []),
        (this.mapping = e),
        (this.channel = 0),
        (this.wrapS = n),
        (this.wrapT = s),
        (this.magFilter = r),
        (this.minFilter = o),
        (this.anisotropy = l),
        (this.format = a),
        (this.internalFormat = null),
        (this.type = c),
        (this.offset = new lt(0, 0)),
        (this.repeat = new lt(1, 1)),
        (this.center = new lt(0, 0)),
        (this.rotation = 0),
        (this.matrixAutoUpdate = !0),
        (this.matrix = new zt()),
        (this.generateMipmaps = !0),
        (this.premultiplyAlpha = !1),
        (this.flipY = !0),
        (this.unpackAlignment = 4),
        (this.colorSpace = h),
        (this.userData = {}),
        (this.updateRanges = []),
        (this.version = 0),
        (this.onUpdate = null),
        (this.renderTarget = null),
        (this.isRenderTargetTexture = !1),
        (this.isArrayTexture = !!(t && t.depth && t.depth > 1)),
        (this.pmremVersion = 0));
    }
    get width() {
      return this.source.getSize(sa).x;
    }
    get height() {
      return this.source.getSize(sa).y;
    }
    get depth() {
      return this.source.getSize(sa).z;
    }
    get image() {
      return this.source.data;
    }
    set image(t = null) {
      this.source.data = t;
    }
    updateMatrix() {
      this.matrix.setUvTransform(
        this.offset.x,
        this.offset.y,
        this.repeat.x,
        this.repeat.y,
        this.rotation,
        this.center.x,
        this.center.y,
      );
    }
    addUpdateRange(t, e) {
      this.updateRanges.push({ start: t, count: e });
    }
    clearUpdateRanges() {
      this.updateRanges.length = 0;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(t) {
      return (
        (this.name = t.name),
        (this.source = t.source),
        (this.mipmaps = t.mipmaps.slice(0)),
        (this.mapping = t.mapping),
        (this.channel = t.channel),
        (this.wrapS = t.wrapS),
        (this.wrapT = t.wrapT),
        (this.magFilter = t.magFilter),
        (this.minFilter = t.minFilter),
        (this.anisotropy = t.anisotropy),
        (this.format = t.format),
        (this.internalFormat = t.internalFormat),
        (this.type = t.type),
        this.offset.copy(t.offset),
        this.repeat.copy(t.repeat),
        this.center.copy(t.center),
        (this.rotation = t.rotation),
        (this.matrixAutoUpdate = t.matrixAutoUpdate),
        this.matrix.copy(t.matrix),
        (this.generateMipmaps = t.generateMipmaps),
        (this.premultiplyAlpha = t.premultiplyAlpha),
        (this.flipY = t.flipY),
        (this.unpackAlignment = t.unpackAlignment),
        (this.colorSpace = t.colorSpace),
        (this.renderTarget = t.renderTarget),
        (this.isRenderTargetTexture = t.isRenderTargetTexture),
        (this.isArrayTexture = t.isArrayTexture),
        (this.userData = JSON.parse(JSON.stringify(t.userData))),
        (this.needsUpdate = !0),
        this
      );
    }
    setValues(t) {
      for (let e in t) {
        let n = t[e];
        if (n === void 0) {
          console.warn(
            `THREE.Texture.setValues(): parameter '${e}' has value of undefined.`,
          );
          continue;
        }
        let s = this[e];
        if (s === void 0) {
          console.warn(
            `THREE.Texture.setValues(): property '${e}' does not exist.`,
          );
          continue;
        }
        (s && n && s.isVector2 && n.isVector2) ||
        (s && n && s.isVector3 && n.isVector3) ||
        (s && n && s.isMatrix3 && n.isMatrix3)
          ? s.copy(n)
          : (this[e] = n);
      }
    }
    toJSON(t) {
      let e = t === void 0 || typeof t == "string";
      if (!e && t.textures[this.uuid] !== void 0) return t.textures[this.uuid];
      let n = {
        metadata: {
          version: 4.7,
          type: "Texture",
          generator: "Texture.toJSON",
        },
        uuid: this.uuid,
        name: this.name,
        image: this.source.toJSON(t).uuid,
        mapping: this.mapping,
        channel: this.channel,
        repeat: [this.repeat.x, this.repeat.y],
        offset: [this.offset.x, this.offset.y],
        center: [this.center.x, this.center.y],
        rotation: this.rotation,
        wrap: [this.wrapS, this.wrapT],
        format: this.format,
        internalFormat: this.internalFormat,
        type: this.type,
        colorSpace: this.colorSpace,
        minFilter: this.minFilter,
        magFilter: this.magFilter,
        anisotropy: this.anisotropy,
        flipY: this.flipY,
        generateMipmaps: this.generateMipmaps,
        premultiplyAlpha: this.premultiplyAlpha,
        unpackAlignment: this.unpackAlignment,
      };
      return (
        Object.keys(this.userData).length > 0 && (n.userData = this.userData),
        e || (t.textures[this.uuid] = n),
        n
      );
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
    transformUv(t) {
      if (this.mapping !== Wa) return t;
      if ((t.applyMatrix3(this.matrix), t.x < 0 || t.x > 1))
        switch (this.wrapS) {
          case ti:
            t.x = t.x - Math.floor(t.x);
            break;
          case Ln:
            t.x = t.x < 0 ? 0 : 1;
            break;
          case br:
            Math.abs(Math.floor(t.x) % 2) === 1
              ? (t.x = Math.ceil(t.x) - t.x)
              : (t.x = t.x - Math.floor(t.x));
            break;
        }
      if (t.y < 0 || t.y > 1)
        switch (this.wrapT) {
          case ti:
            t.y = t.y - Math.floor(t.y);
            break;
          case Ln:
            t.y = t.y < 0 ? 0 : 1;
            break;
          case br:
            Math.abs(Math.floor(t.y) % 2) === 1
              ? (t.y = Math.ceil(t.y) - t.y)
              : (t.y = t.y - Math.floor(t.y));
            break;
        }
      return (this.flipY && (t.y = 1 - t.y), t);
    }
    set needsUpdate(t) {
      t === !0 && (this.version++, (this.source.needsUpdate = !0));
    }
    set needsPMREMUpdate(t) {
      t === !0 && this.pmremVersion++;
    }
  };
De.DEFAULT_IMAGE = null;
De.DEFAULT_MAPPING = Wa;
De.DEFAULT_ANISOTROPY = 1;
var ce = class i {
    constructor(t = 0, e = 0, n = 0, s = 1) {
      ((i.prototype.isVector4 = !0),
        (this.x = t),
        (this.y = e),
        (this.z = n),
        (this.w = s));
    }
    get width() {
      return this.z;
    }
    set width(t) {
      this.z = t;
    }
    get height() {
      return this.w;
    }
    set height(t) {
      this.w = t;
    }
    set(t, e, n, s) {
      return ((this.x = t), (this.y = e), (this.z = n), (this.w = s), this);
    }
    setScalar(t) {
      return ((this.x = t), (this.y = t), (this.z = t), (this.w = t), this);
    }
    setX(t) {
      return ((this.x = t), this);
    }
    setY(t) {
      return ((this.y = t), this);
    }
    setZ(t) {
      return ((this.z = t), this);
    }
    setW(t) {
      return ((this.w = t), this);
    }
    setComponent(t, e) {
      switch (t) {
        case 0:
          this.x = e;
          break;
        case 1:
          this.y = e;
          break;
        case 2:
          this.z = e;
          break;
        case 3:
          this.w = e;
          break;
        default:
          throw new Error("index is out of range: " + t);
      }
      return this;
    }
    getComponent(t) {
      switch (t) {
        case 0:
          return this.x;
        case 1:
          return this.y;
        case 2:
          return this.z;
        case 3:
          return this.w;
        default:
          throw new Error("index is out of range: " + t);
      }
    }
    clone() {
      return new this.constructor(this.x, this.y, this.z, this.w);
    }
    copy(t) {
      return (
        (this.x = t.x),
        (this.y = t.y),
        (this.z = t.z),
        (this.w = t.w !== void 0 ? t.w : 1),
        this
      );
    }
    add(t) {
      return (
        (this.x += t.x),
        (this.y += t.y),
        (this.z += t.z),
        (this.w += t.w),
        this
      );
    }
    addScalar(t) {
      return ((this.x += t), (this.y += t), (this.z += t), (this.w += t), this);
    }
    addVectors(t, e) {
      return (
        (this.x = t.x + e.x),
        (this.y = t.y + e.y),
        (this.z = t.z + e.z),
        (this.w = t.w + e.w),
        this
      );
    }
    addScaledVector(t, e) {
      return (
        (this.x += t.x * e),
        (this.y += t.y * e),
        (this.z += t.z * e),
        (this.w += t.w * e),
        this
      );
    }
    sub(t) {
      return (
        (this.x -= t.x),
        (this.y -= t.y),
        (this.z -= t.z),
        (this.w -= t.w),
        this
      );
    }
    subScalar(t) {
      return ((this.x -= t), (this.y -= t), (this.z -= t), (this.w -= t), this);
    }
    subVectors(t, e) {
      return (
        (this.x = t.x - e.x),
        (this.y = t.y - e.y),
        (this.z = t.z - e.z),
        (this.w = t.w - e.w),
        this
      );
    }
    multiply(t) {
      return (
        (this.x *= t.x),
        (this.y *= t.y),
        (this.z *= t.z),
        (this.w *= t.w),
        this
      );
    }
    multiplyScalar(t) {
      return ((this.x *= t), (this.y *= t), (this.z *= t), (this.w *= t), this);
    }
    applyMatrix4(t) {
      let e = this.x,
        n = this.y,
        s = this.z,
        r = this.w,
        o = t.elements;
      return (
        (this.x = o[0] * e + o[4] * n + o[8] * s + o[12] * r),
        (this.y = o[1] * e + o[5] * n + o[9] * s + o[13] * r),
        (this.z = o[2] * e + o[6] * n + o[10] * s + o[14] * r),
        (this.w = o[3] * e + o[7] * n + o[11] * s + o[15] * r),
        this
      );
    }
    divide(t) {
      return (
        (this.x /= t.x),
        (this.y /= t.y),
        (this.z /= t.z),
        (this.w /= t.w),
        this
      );
    }
    divideScalar(t) {
      return this.multiplyScalar(1 / t);
    }
    setAxisAngleFromQuaternion(t) {
      this.w = 2 * Math.acos(t.w);
      let e = Math.sqrt(1 - t.w * t.w);
      return (
        e < 1e-4
          ? ((this.x = 1), (this.y = 0), (this.z = 0))
          : ((this.x = t.x / e), (this.y = t.y / e), (this.z = t.z / e)),
        this
      );
    }
    setAxisAngleFromRotationMatrix(t) {
      let e,
        n,
        s,
        r,
        c = t.elements,
        l = c[0],
        h = c[4],
        u = c[8],
        d = c[1],
        f = c[5],
        g = c[9],
        y = c[2],
        m = c[6],
        p = c[10];
      if (
        Math.abs(h - d) < 0.01 &&
        Math.abs(u - y) < 0.01 &&
        Math.abs(g - m) < 0.01
      ) {
        if (
          Math.abs(h + d) < 0.1 &&
          Math.abs(u + y) < 0.1 &&
          Math.abs(g + m) < 0.1 &&
          Math.abs(l + f + p - 3) < 0.1
        )
          return (this.set(1, 0, 0, 0), this);
        e = Math.PI;
        let E = (l + 1) / 2,
          x = (f + 1) / 2,
          M = (p + 1) / 2,
          R = (h + d) / 4,
          I = (u + y) / 4,
          U = (g + m) / 4;
        return (
          E > x && E > M
            ? E < 0.01
              ? ((n = 0), (s = 0.707106781), (r = 0.707106781))
              : ((n = Math.sqrt(E)), (s = R / n), (r = I / n))
            : x > M
              ? x < 0.01
                ? ((n = 0.707106781), (s = 0), (r = 0.707106781))
                : ((s = Math.sqrt(x)), (n = R / s), (r = U / s))
              : M < 0.01
                ? ((n = 0.707106781), (s = 0.707106781), (r = 0))
                : ((r = Math.sqrt(M)), (n = I / r), (s = U / r)),
          this.set(n, s, r, e),
          this
        );
      }
      let A = Math.sqrt(
        (m - g) * (m - g) + (u - y) * (u - y) + (d - h) * (d - h),
      );
      return (
        Math.abs(A) < 0.001 && (A = 1),
        (this.x = (m - g) / A),
        (this.y = (u - y) / A),
        (this.z = (d - h) / A),
        (this.w = Math.acos((l + f + p - 1) / 2)),
        this
      );
    }
    setFromMatrixPosition(t) {
      let e = t.elements;
      return (
        (this.x = e[12]),
        (this.y = e[13]),
        (this.z = e[14]),
        (this.w = e[15]),
        this
      );
    }
    min(t) {
      return (
        (this.x = Math.min(this.x, t.x)),
        (this.y = Math.min(this.y, t.y)),
        (this.z = Math.min(this.z, t.z)),
        (this.w = Math.min(this.w, t.w)),
        this
      );
    }
    max(t) {
      return (
        (this.x = Math.max(this.x, t.x)),
        (this.y = Math.max(this.y, t.y)),
        (this.z = Math.max(this.z, t.z)),
        (this.w = Math.max(this.w, t.w)),
        this
      );
    }
    clamp(t, e) {
      return (
        (this.x = Ht(this.x, t.x, e.x)),
        (this.y = Ht(this.y, t.y, e.y)),
        (this.z = Ht(this.z, t.z, e.z)),
        (this.w = Ht(this.w, t.w, e.w)),
        this
      );
    }
    clampScalar(t, e) {
      return (
        (this.x = Ht(this.x, t, e)),
        (this.y = Ht(this.y, t, e)),
        (this.z = Ht(this.z, t, e)),
        (this.w = Ht(this.w, t, e)),
        this
      );
    }
    clampLength(t, e) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar(Ht(n, t, e));
    }
    floor() {
      return (
        (this.x = Math.floor(this.x)),
        (this.y = Math.floor(this.y)),
        (this.z = Math.floor(this.z)),
        (this.w = Math.floor(this.w)),
        this
      );
    }
    ceil() {
      return (
        (this.x = Math.ceil(this.x)),
        (this.y = Math.ceil(this.y)),
        (this.z = Math.ceil(this.z)),
        (this.w = Math.ceil(this.w)),
        this
      );
    }
    round() {
      return (
        (this.x = Math.round(this.x)),
        (this.y = Math.round(this.y)),
        (this.z = Math.round(this.z)),
        (this.w = Math.round(this.w)),
        this
      );
    }
    roundToZero() {
      return (
        (this.x = Math.trunc(this.x)),
        (this.y = Math.trunc(this.y)),
        (this.z = Math.trunc(this.z)),
        (this.w = Math.trunc(this.w)),
        this
      );
    }
    negate() {
      return (
        (this.x = -this.x),
        (this.y = -this.y),
        (this.z = -this.z),
        (this.w = -this.w),
        this
      );
    }
    dot(t) {
      return this.x * t.x + this.y * t.y + this.z * t.z + this.w * t.w;
    }
    lengthSq() {
      return (
        this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w
      );
    }
    length() {
      return Math.sqrt(
        this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w,
      );
    }
    manhattanLength() {
      return (
        Math.abs(this.x) +
        Math.abs(this.y) +
        Math.abs(this.z) +
        Math.abs(this.w)
      );
    }
    normalize() {
      return this.divideScalar(this.length() || 1);
    }
    setLength(t) {
      return this.normalize().multiplyScalar(t);
    }
    lerp(t, e) {
      return (
        (this.x += (t.x - this.x) * e),
        (this.y += (t.y - this.y) * e),
        (this.z += (t.z - this.z) * e),
        (this.w += (t.w - this.w) * e),
        this
      );
    }
    lerpVectors(t, e, n) {
      return (
        (this.x = t.x + (e.x - t.x) * n),
        (this.y = t.y + (e.y - t.y) * n),
        (this.z = t.z + (e.z - t.z) * n),
        (this.w = t.w + (e.w - t.w) * n),
        this
      );
    }
    equals(t) {
      return (
        t.x === this.x && t.y === this.y && t.z === this.z && t.w === this.w
      );
    }
    fromArray(t, e = 0) {
      return (
        (this.x = t[e]),
        (this.y = t[e + 1]),
        (this.z = t[e + 2]),
        (this.w = t[e + 3]),
        this
      );
    }
    toArray(t = [], e = 0) {
      return (
        (t[e] = this.x),
        (t[e + 1] = this.y),
        (t[e + 2] = this.z),
        (t[e + 3] = this.w),
        t
      );
    }
    fromBufferAttribute(t, e) {
      return (
        (this.x = t.getX(e)),
        (this.y = t.getY(e)),
        (this.z = t.getZ(e)),
        (this.w = t.getW(e)),
        this
      );
    }
    random() {
      return (
        (this.x = Math.random()),
        (this.y = Math.random()),
        (this.z = Math.random()),
        (this.w = Math.random()),
        this
      );
    }
    *[Symbol.iterator]() {
      (yield this.x, yield this.y, yield this.z, yield this.w);
    }
  },
  wr = class extends on {
    constructor(t = 1, e = 1, n = {}) {
      (super(),
        (n = Object.assign(
          {
            generateMipmaps: !1,
            internalFormat: null,
            minFilter: Qe,
            depthBuffer: !0,
            stencilBuffer: !1,
            resolveDepthBuffer: !0,
            resolveStencilBuffer: !0,
            depthTexture: null,
            samples: 0,
            count: 1,
            depth: 1,
            multiview: !1,
          },
          n,
        )),
        (this.isRenderTarget = !0),
        (this.width = t),
        (this.height = e),
        (this.depth = n.depth),
        (this.scissor = new ce(0, 0, t, e)),
        (this.scissorTest = !1),
        (this.viewport = new ce(0, 0, t, e)));
      let s = { width: t, height: e, depth: n.depth },
        r = new De(s);
      this.textures = [];
      let o = n.count;
      for (let a = 0; a < o; a++)
        ((this.textures[a] = r.clone()),
          (this.textures[a].isRenderTargetTexture = !0),
          (this.textures[a].renderTarget = this));
      (this._setTextureOptions(n),
        (this.depthBuffer = n.depthBuffer),
        (this.stencilBuffer = n.stencilBuffer),
        (this.resolveDepthBuffer = n.resolveDepthBuffer),
        (this.resolveStencilBuffer = n.resolveStencilBuffer),
        (this._depthTexture = null),
        (this.depthTexture = n.depthTexture),
        (this.samples = n.samples),
        (this.multiview = n.multiview));
    }
    _setTextureOptions(t = {}) {
      let e = {
        minFilter: Qe,
        generateMipmaps: !1,
        flipY: !1,
        internalFormat: null,
      };
      (t.mapping !== void 0 && (e.mapping = t.mapping),
        t.wrapS !== void 0 && (e.wrapS = t.wrapS),
        t.wrapT !== void 0 && (e.wrapT = t.wrapT),
        t.wrapR !== void 0 && (e.wrapR = t.wrapR),
        t.magFilter !== void 0 && (e.magFilter = t.magFilter),
        t.minFilter !== void 0 && (e.minFilter = t.minFilter),
        t.format !== void 0 && (e.format = t.format),
        t.type !== void 0 && (e.type = t.type),
        t.anisotropy !== void 0 && (e.anisotropy = t.anisotropy),
        t.colorSpace !== void 0 && (e.colorSpace = t.colorSpace),
        t.flipY !== void 0 && (e.flipY = t.flipY),
        t.generateMipmaps !== void 0 && (e.generateMipmaps = t.generateMipmaps),
        t.internalFormat !== void 0 && (e.internalFormat = t.internalFormat));
      for (let n = 0; n < this.textures.length; n++)
        this.textures[n].setValues(e);
    }
    get texture() {
      return this.textures[0];
    }
    set texture(t) {
      this.textures[0] = t;
    }
    set depthTexture(t) {
      (this._depthTexture !== null && (this._depthTexture.renderTarget = null),
        t !== null && (t.renderTarget = this),
        (this._depthTexture = t));
    }
    get depthTexture() {
      return this._depthTexture;
    }
    setSize(t, e, n = 1) {
      if (this.width !== t || this.height !== e || this.depth !== n) {
        ((this.width = t), (this.height = e), (this.depth = n));
        for (let s = 0, r = this.textures.length; s < r; s++)
          ((this.textures[s].image.width = t),
            (this.textures[s].image.height = e),
            (this.textures[s].image.depth = n),
            (this.textures[s].isArrayTexture =
              this.textures[s].image.depth > 1));
        this.dispose();
      }
      (this.viewport.set(0, 0, t, e), this.scissor.set(0, 0, t, e));
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(t) {
      ((this.width = t.width),
        (this.height = t.height),
        (this.depth = t.depth),
        this.scissor.copy(t.scissor),
        (this.scissorTest = t.scissorTest),
        this.viewport.copy(t.viewport),
        (this.textures.length = 0));
      for (let e = 0, n = t.textures.length; e < n; e++) {
        ((this.textures[e] = t.textures[e].clone()),
          (this.textures[e].isRenderTargetTexture = !0),
          (this.textures[e].renderTarget = this));
        let s = Object.assign({}, t.textures[e].image);
        this.textures[e].source = new Ui(s);
      }
      return (
        (this.depthBuffer = t.depthBuffer),
        (this.stencilBuffer = t.stencilBuffer),
        (this.resolveDepthBuffer = t.resolveDepthBuffer),
        (this.resolveStencilBuffer = t.resolveStencilBuffer),
        t.depthTexture !== null && (this.depthTexture = t.depthTexture.clone()),
        (this.samples = t.samples),
        this
      );
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
  },
  an = class extends wr {
    constructor(t = 1, e = 1, n = {}) {
      (super(t, e, n), (this.isWebGLRenderTarget = !0));
    }
  },
  gs = class extends De {
    constructor(t = null, e = 1, n = 1, s = 1) {
      (super(null),
        (this.isDataArrayTexture = !0),
        (this.image = { data: t, width: e, height: n, depth: s }),
        (this.magFilter = Xe),
        (this.minFilter = Xe),
        (this.wrapR = Ln),
        (this.generateMipmaps = !1),
        (this.flipY = !1),
        (this.unpackAlignment = 1),
        (this.layerUpdates = new Set()));
    }
    addLayerUpdate(t) {
      this.layerUpdates.add(t);
    }
    clearLayerUpdates() {
      this.layerUpdates.clear();
    }
  };
var Ar = class extends De {
  constructor(t = null, e = 1, n = 1, s = 1) {
    (super(null),
      (this.isData3DTexture = !0),
      (this.image = { data: t, width: e, height: n, depth: s }),
      (this.magFilter = Xe),
      (this.minFilter = Xe),
      (this.wrapR = Ln),
      (this.generateMipmaps = !1),
      (this.flipY = !1),
      (this.unpackAlignment = 1));
  }
};
var Nn = class {
    constructor(
      t = new D(1 / 0, 1 / 0, 1 / 0),
      e = new D(-1 / 0, -1 / 0, -1 / 0),
    ) {
      ((this.isBox3 = !0), (this.min = t), (this.max = e));
    }
    set(t, e) {
      return (this.min.copy(t), this.max.copy(e), this);
    }
    setFromArray(t) {
      this.makeEmpty();
      for (let e = 0, n = t.length; e < n; e += 3)
        this.expandByPoint(Je.fromArray(t, e));
      return this;
    }
    setFromBufferAttribute(t) {
      this.makeEmpty();
      for (let e = 0, n = t.count; e < n; e++)
        this.expandByPoint(Je.fromBufferAttribute(t, e));
      return this;
    }
    setFromPoints(t) {
      this.makeEmpty();
      for (let e = 0, n = t.length; e < n; e++) this.expandByPoint(t[e]);
      return this;
    }
    setFromCenterAndSize(t, e) {
      let n = Je.copy(e).multiplyScalar(0.5);
      return (this.min.copy(t).sub(n), this.max.copy(t).add(n), this);
    }
    setFromObject(t, e = !1) {
      return (this.makeEmpty(), this.expandByObject(t, e));
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(t) {
      return (this.min.copy(t.min), this.max.copy(t.max), this);
    }
    makeEmpty() {
      return (
        (this.min.x = this.min.y = this.min.z = 1 / 0),
        (this.max.x = this.max.y = this.max.z = -1 / 0),
        this
      );
    }
    isEmpty() {
      return (
        this.max.x < this.min.x ||
        this.max.y < this.min.y ||
        this.max.z < this.min.z
      );
    }
    getCenter(t) {
      return this.isEmpty()
        ? t.set(0, 0, 0)
        : t.addVectors(this.min, this.max).multiplyScalar(0.5);
    }
    getSize(t) {
      return this.isEmpty() ? t.set(0, 0, 0) : t.subVectors(this.max, this.min);
    }
    expandByPoint(t) {
      return (this.min.min(t), this.max.max(t), this);
    }
    expandByVector(t) {
      return (this.min.sub(t), this.max.add(t), this);
    }
    expandByScalar(t) {
      return (this.min.addScalar(-t), this.max.addScalar(t), this);
    }
    expandByObject(t, e = !1) {
      t.updateWorldMatrix(!1, !1);
      let n = t.geometry;
      if (n !== void 0) {
        let r = n.getAttribute("position");
        if (e === !0 && r !== void 0 && t.isInstancedMesh !== !0)
          for (let o = 0, a = r.count; o < a; o++)
            (t.isMesh === !0
              ? t.getVertexPosition(o, Je)
              : Je.fromBufferAttribute(r, o),
              Je.applyMatrix4(t.matrixWorld),
              this.expandByPoint(Je));
        else
          (t.boundingBox !== void 0
            ? (t.boundingBox === null && t.computeBoundingBox(),
              Qs.copy(t.boundingBox))
            : (n.boundingBox === null && n.computeBoundingBox(),
              Qs.copy(n.boundingBox)),
            Qs.applyMatrix4(t.matrixWorld),
            this.union(Qs));
      }
      let s = t.children;
      for (let r = 0, o = s.length; r < o; r++) this.expandByObject(s[r], e);
      return this;
    }
    containsPoint(t) {
      return (
        t.x >= this.min.x &&
        t.x <= this.max.x &&
        t.y >= this.min.y &&
        t.y <= this.max.y &&
        t.z >= this.min.z &&
        t.z <= this.max.z
      );
    }
    containsBox(t) {
      return (
        this.min.x <= t.min.x &&
        t.max.x <= this.max.x &&
        this.min.y <= t.min.y &&
        t.max.y <= this.max.y &&
        this.min.z <= t.min.z &&
        t.max.z <= this.max.z
      );
    }
    getParameter(t, e) {
      return e.set(
        (t.x - this.min.x) / (this.max.x - this.min.x),
        (t.y - this.min.y) / (this.max.y - this.min.y),
        (t.z - this.min.z) / (this.max.z - this.min.z),
      );
    }
    intersectsBox(t) {
      return (
        t.max.x >= this.min.x &&
        t.min.x <= this.max.x &&
        t.max.y >= this.min.y &&
        t.min.y <= this.max.y &&
        t.max.z >= this.min.z &&
        t.min.z <= this.max.z
      );
    }
    intersectsSphere(t) {
      return (
        this.clampPoint(t.center, Je),
        Je.distanceToSquared(t.center) <= t.radius * t.radius
      );
    }
    intersectsPlane(t) {
      let e, n;
      return (
        t.normal.x > 0
          ? ((e = t.normal.x * this.min.x), (n = t.normal.x * this.max.x))
          : ((e = t.normal.x * this.max.x), (n = t.normal.x * this.min.x)),
        t.normal.y > 0
          ? ((e += t.normal.y * this.min.y), (n += t.normal.y * this.max.y))
          : ((e += t.normal.y * this.max.y), (n += t.normal.y * this.min.y)),
        t.normal.z > 0
          ? ((e += t.normal.z * this.min.z), (n += t.normal.z * this.max.z))
          : ((e += t.normal.z * this.max.z), (n += t.normal.z * this.min.z)),
        e <= -t.constant && n >= -t.constant
      );
    }
    intersectsTriangle(t) {
      if (this.isEmpty()) return !1;
      (this.getCenter(is),
        tr.subVectors(this.max, is),
        xi.subVectors(t.a, is),
        yi.subVectors(t.b, is),
        vi.subVectors(t.c, is),
        wn.subVectors(yi, xi),
        An.subVectors(vi, yi),
        qn.subVectors(xi, vi));
      let e = [
        0,
        -wn.z,
        wn.y,
        0,
        -An.z,
        An.y,
        0,
        -qn.z,
        qn.y,
        wn.z,
        0,
        -wn.x,
        An.z,
        0,
        -An.x,
        qn.z,
        0,
        -qn.x,
        -wn.y,
        wn.x,
        0,
        -An.y,
        An.x,
        0,
        -qn.y,
        qn.x,
        0,
      ];
      return !ra(e, xi, yi, vi, tr) ||
        ((e = [1, 0, 0, 0, 1, 0, 0, 0, 1]), !ra(e, xi, yi, vi, tr))
        ? !1
        : (er.crossVectors(wn, An),
          (e = [er.x, er.y, er.z]),
          ra(e, xi, yi, vi, tr));
    }
    clampPoint(t, e) {
      return e.copy(t).clamp(this.min, this.max);
    }
    distanceToPoint(t) {
      return this.clampPoint(t, Je).distanceTo(t);
    }
    getBoundingSphere(t) {
      return (
        this.isEmpty()
          ? t.makeEmpty()
          : (this.getCenter(t.center),
            (t.radius = this.getSize(Je).length() * 0.5)),
        t
      );
    }
    intersect(t) {
      return (
        this.min.max(t.min),
        this.max.min(t.max),
        this.isEmpty() && this.makeEmpty(),
        this
      );
    }
    union(t) {
      return (this.min.min(t.min), this.max.max(t.max), this);
    }
    applyMatrix4(t) {
      return this.isEmpty()
        ? this
        : (mn[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(t),
          mn[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(t),
          mn[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(t),
          mn[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(t),
          mn[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(t),
          mn[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(t),
          mn[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(t),
          mn[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(t),
          this.setFromPoints(mn),
          this);
    }
    translate(t) {
      return (this.min.add(t), this.max.add(t), this);
    }
    equals(t) {
      return t.min.equals(this.min) && t.max.equals(this.max);
    }
    toJSON() {
      return { min: this.min.toArray(), max: this.max.toArray() };
    }
    fromJSON(t) {
      return (this.min.fromArray(t.min), this.max.fromArray(t.max), this);
    }
  },
  mn = [new D(), new D(), new D(), new D(), new D(), new D(), new D(), new D()],
  Je = new D(),
  Qs = new Nn(),
  xi = new D(),
  yi = new D(),
  vi = new D(),
  wn = new D(),
  An = new D(),
  qn = new D(),
  is = new D(),
  tr = new D(),
  er = new D(),
  Yn = new D();
function ra(i, t, e, n, s) {
  for (let r = 0, o = i.length - 3; r <= o; r += 3) {
    Yn.fromArray(i, r);
    let a = s.x * Math.abs(Yn.x) + s.y * Math.abs(Yn.y) + s.z * Math.abs(Yn.z),
      c = t.dot(Yn),
      l = e.dot(Yn),
      h = n.dot(Yn);
    if (Math.max(-Math.max(c, l, h), Math.min(c, l, h)) > a) return !1;
  }
  return !0;
}
var du = new Nn(),
  ss = new D(),
  oa = new D(),
  Ni = class {
    constructor(t = new D(), e = -1) {
      ((this.isSphere = !0), (this.center = t), (this.radius = e));
    }
    set(t, e) {
      return (this.center.copy(t), (this.radius = e), this);
    }
    setFromPoints(t, e) {
      let n = this.center;
      e !== void 0 ? n.copy(e) : du.setFromPoints(t).getCenter(n);
      let s = 0;
      for (let r = 0, o = t.length; r < o; r++)
        s = Math.max(s, n.distanceToSquared(t[r]));
      return ((this.radius = Math.sqrt(s)), this);
    }
    copy(t) {
      return (this.center.copy(t.center), (this.radius = t.radius), this);
    }
    isEmpty() {
      return this.radius < 0;
    }
    makeEmpty() {
      return (this.center.set(0, 0, 0), (this.radius = -1), this);
    }
    containsPoint(t) {
      return t.distanceToSquared(this.center) <= this.radius * this.radius;
    }
    distanceToPoint(t) {
      return t.distanceTo(this.center) - this.radius;
    }
    intersectsSphere(t) {
      let e = this.radius + t.radius;
      return t.center.distanceToSquared(this.center) <= e * e;
    }
    intersectsBox(t) {
      return t.intersectsSphere(this);
    }
    intersectsPlane(t) {
      return Math.abs(t.distanceToPoint(this.center)) <= this.radius;
    }
    clampPoint(t, e) {
      let n = this.center.distanceToSquared(t);
      return (
        e.copy(t),
        n > this.radius * this.radius &&
          (e.sub(this.center).normalize(),
          e.multiplyScalar(this.radius).add(this.center)),
        e
      );
    }
    getBoundingBox(t) {
      return this.isEmpty()
        ? (t.makeEmpty(), t)
        : (t.set(this.center, this.center), t.expandByScalar(this.radius), t);
    }
    applyMatrix4(t) {
      return (
        this.center.applyMatrix4(t),
        (this.radius = this.radius * t.getMaxScaleOnAxis()),
        this
      );
    }
    translate(t) {
      return (this.center.add(t), this);
    }
    expandByPoint(t) {
      if (this.isEmpty()) return (this.center.copy(t), (this.radius = 0), this);
      ss.subVectors(t, this.center);
      let e = ss.lengthSq();
      if (e > this.radius * this.radius) {
        let n = Math.sqrt(e),
          s = (n - this.radius) * 0.5;
        (this.center.addScaledVector(ss, s / n), (this.radius += s));
      }
      return this;
    }
    union(t) {
      return t.isEmpty()
        ? this
        : this.isEmpty()
          ? (this.copy(t), this)
          : (this.center.equals(t.center) === !0
              ? (this.radius = Math.max(this.radius, t.radius))
              : (oa.subVectors(t.center, this.center).setLength(t.radius),
                this.expandByPoint(ss.copy(t.center).add(oa)),
                this.expandByPoint(ss.copy(t.center).sub(oa))),
            this);
    }
    equals(t) {
      return t.center.equals(this.center) && t.radius === this.radius;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    toJSON() {
      return { radius: this.radius, center: this.center.toArray() };
    }
    fromJSON(t) {
      return ((this.radius = t.radius), this.center.fromArray(t.center), this);
    }
  },
  gn = new D(),
  aa = new D(),
  nr = new D(),
  Rn = new D(),
  la = new D(),
  ir = new D(),
  ca = new D(),
  Fi = class {
    constructor(t = new D(), e = new D(0, 0, -1)) {
      ((this.origin = t), (this.direction = e));
    }
    set(t, e) {
      return (this.origin.copy(t), this.direction.copy(e), this);
    }
    copy(t) {
      return (
        this.origin.copy(t.origin),
        this.direction.copy(t.direction),
        this
      );
    }
    at(t, e) {
      return e.copy(this.origin).addScaledVector(this.direction, t);
    }
    lookAt(t) {
      return (this.direction.copy(t).sub(this.origin).normalize(), this);
    }
    recast(t) {
      return (this.origin.copy(this.at(t, gn)), this);
    }
    closestPointToPoint(t, e) {
      e.subVectors(t, this.origin);
      let n = e.dot(this.direction);
      return n < 0
        ? e.copy(this.origin)
        : e.copy(this.origin).addScaledVector(this.direction, n);
    }
    distanceToPoint(t) {
      return Math.sqrt(this.distanceSqToPoint(t));
    }
    distanceSqToPoint(t) {
      let e = gn.subVectors(t, this.origin).dot(this.direction);
      return e < 0
        ? this.origin.distanceToSquared(t)
        : (gn.copy(this.origin).addScaledVector(this.direction, e),
          gn.distanceToSquared(t));
    }
    distanceSqToSegment(t, e, n, s) {
      (aa.copy(t).add(e).multiplyScalar(0.5),
        nr.copy(e).sub(t).normalize(),
        Rn.copy(this.origin).sub(aa));
      let r = t.distanceTo(e) * 0.5,
        o = -this.direction.dot(nr),
        a = Rn.dot(this.direction),
        c = -Rn.dot(nr),
        l = Rn.lengthSq(),
        h = Math.abs(1 - o * o),
        u,
        d,
        f,
        g;
      if (h > 0)
        if (((u = o * c - a), (d = o * a - c), (g = r * h), u >= 0))
          if (d >= -g)
            if (d <= g) {
              let y = 1 / h;
              ((u *= y),
                (d *= y),
                (f = u * (u + o * d + 2 * a) + d * (o * u + d + 2 * c) + l));
            } else
              ((d = r),
                (u = Math.max(0, -(o * d + a))),
                (f = -u * u + d * (d + 2 * c) + l));
          else
            ((d = -r),
              (u = Math.max(0, -(o * d + a))),
              (f = -u * u + d * (d + 2 * c) + l));
        else
          d <= -g
            ? ((u = Math.max(0, -(-o * r + a))),
              (d = u > 0 ? -r : Math.min(Math.max(-r, -c), r)),
              (f = -u * u + d * (d + 2 * c) + l))
            : d <= g
              ? ((u = 0),
                (d = Math.min(Math.max(-r, -c), r)),
                (f = d * (d + 2 * c) + l))
              : ((u = Math.max(0, -(o * r + a))),
                (d = u > 0 ? r : Math.min(Math.max(-r, -c), r)),
                (f = -u * u + d * (d + 2 * c) + l));
      else
        ((d = o > 0 ? -r : r),
          (u = Math.max(0, -(o * d + a))),
          (f = -u * u + d * (d + 2 * c) + l));
      return (
        n && n.copy(this.origin).addScaledVector(this.direction, u),
        s && s.copy(aa).addScaledVector(nr, d),
        f
      );
    }
    intersectSphere(t, e) {
      gn.subVectors(t.center, this.origin);
      let n = gn.dot(this.direction),
        s = gn.dot(gn) - n * n,
        r = t.radius * t.radius;
      if (s > r) return null;
      let o = Math.sqrt(r - s),
        a = n - o,
        c = n + o;
      return c < 0 ? null : a < 0 ? this.at(c, e) : this.at(a, e);
    }
    intersectsSphere(t) {
      return t.radius < 0
        ? !1
        : this.distanceSqToPoint(t.center) <= t.radius * t.radius;
    }
    distanceToPlane(t) {
      let e = t.normal.dot(this.direction);
      if (e === 0) return t.distanceToPoint(this.origin) === 0 ? 0 : null;
      let n = -(this.origin.dot(t.normal) + t.constant) / e;
      return n >= 0 ? n : null;
    }
    intersectPlane(t, e) {
      let n = this.distanceToPlane(t);
      return n === null ? null : this.at(n, e);
    }
    intersectsPlane(t) {
      let e = t.distanceToPoint(this.origin);
      return e === 0 || t.normal.dot(this.direction) * e < 0;
    }
    intersectBox(t, e) {
      let n,
        s,
        r,
        o,
        a,
        c,
        l = 1 / this.direction.x,
        h = 1 / this.direction.y,
        u = 1 / this.direction.z,
        d = this.origin;
      return (
        l >= 0
          ? ((n = (t.min.x - d.x) * l), (s = (t.max.x - d.x) * l))
          : ((n = (t.max.x - d.x) * l), (s = (t.min.x - d.x) * l)),
        h >= 0
          ? ((r = (t.min.y - d.y) * h), (o = (t.max.y - d.y) * h))
          : ((r = (t.max.y - d.y) * h), (o = (t.min.y - d.y) * h)),
        n > o ||
        r > s ||
        ((r > n || isNaN(n)) && (n = r),
        (o < s || isNaN(s)) && (s = o),
        u >= 0
          ? ((a = (t.min.z - d.z) * u), (c = (t.max.z - d.z) * u))
          : ((a = (t.max.z - d.z) * u), (c = (t.min.z - d.z) * u)),
        n > c || a > s) ||
        ((a > n || n !== n) && (n = a), (c < s || s !== s) && (s = c), s < 0)
          ? null
          : this.at(n >= 0 ? n : s, e)
      );
    }
    intersectsBox(t) {
      return this.intersectBox(t, gn) !== null;
    }
    intersectTriangle(t, e, n, s, r) {
      (la.subVectors(e, t), ir.subVectors(n, t), ca.crossVectors(la, ir));
      let o = this.direction.dot(ca),
        a;
      if (o > 0) {
        if (s) return null;
        a = 1;
      } else if (o < 0) ((a = -1), (o = -o));
      else return null;
      Rn.subVectors(this.origin, t);
      let c = a * this.direction.dot(ir.crossVectors(Rn, ir));
      if (c < 0) return null;
      let l = a * this.direction.dot(la.cross(Rn));
      if (l < 0 || c + l > o) return null;
      let h = -a * Rn.dot(ca);
      return h < 0 ? null : this.at(h / o, r);
    }
    applyMatrix4(t) {
      return (
        this.origin.applyMatrix4(t),
        this.direction.transformDirection(t),
        this
      );
    }
    equals(t) {
      return t.origin.equals(this.origin) && t.direction.equals(this.direction);
    }
    clone() {
      return new this.constructor().copy(this);
    }
  },
  ue = class i {
    constructor(t, e, n, s, r, o, a, c, l, h, u, d, f, g, y, m) {
      ((i.prototype.isMatrix4 = !0),
        (this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
        t !== void 0 &&
          this.set(t, e, n, s, r, o, a, c, l, h, u, d, f, g, y, m));
    }
    set(t, e, n, s, r, o, a, c, l, h, u, d, f, g, y, m) {
      let p = this.elements;
      return (
        (p[0] = t),
        (p[4] = e),
        (p[8] = n),
        (p[12] = s),
        (p[1] = r),
        (p[5] = o),
        (p[9] = a),
        (p[13] = c),
        (p[2] = l),
        (p[6] = h),
        (p[10] = u),
        (p[14] = d),
        (p[3] = f),
        (p[7] = g),
        (p[11] = y),
        (p[15] = m),
        this
      );
    }
    identity() {
      return (this.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this);
    }
    clone() {
      return new i().fromArray(this.elements);
    }
    copy(t) {
      let e = this.elements,
        n = t.elements;
      return (
        (e[0] = n[0]),
        (e[1] = n[1]),
        (e[2] = n[2]),
        (e[3] = n[3]),
        (e[4] = n[4]),
        (e[5] = n[5]),
        (e[6] = n[6]),
        (e[7] = n[7]),
        (e[8] = n[8]),
        (e[9] = n[9]),
        (e[10] = n[10]),
        (e[11] = n[11]),
        (e[12] = n[12]),
        (e[13] = n[13]),
        (e[14] = n[14]),
        (e[15] = n[15]),
        this
      );
    }
    copyPosition(t) {
      let e = this.elements,
        n = t.elements;
      return ((e[12] = n[12]), (e[13] = n[13]), (e[14] = n[14]), this);
    }
    setFromMatrix3(t) {
      let e = t.elements;
      return (
        this.set(
          e[0],
          e[3],
          e[6],
          0,
          e[1],
          e[4],
          e[7],
          0,
          e[2],
          e[5],
          e[8],
          0,
          0,
          0,
          0,
          1,
        ),
        this
      );
    }
    extractBasis(t, e, n) {
      return (
        t.setFromMatrixColumn(this, 0),
        e.setFromMatrixColumn(this, 1),
        n.setFromMatrixColumn(this, 2),
        this
      );
    }
    makeBasis(t, e, n) {
      return (
        this.set(
          t.x,
          e.x,
          n.x,
          0,
          t.y,
          e.y,
          n.y,
          0,
          t.z,
          e.z,
          n.z,
          0,
          0,
          0,
          0,
          1,
        ),
        this
      );
    }
    extractRotation(t) {
      let e = this.elements,
        n = t.elements,
        s = 1 / Mi.setFromMatrixColumn(t, 0).length(),
        r = 1 / Mi.setFromMatrixColumn(t, 1).length(),
        o = 1 / Mi.setFromMatrixColumn(t, 2).length();
      return (
        (e[0] = n[0] * s),
        (e[1] = n[1] * s),
        (e[2] = n[2] * s),
        (e[3] = 0),
        (e[4] = n[4] * r),
        (e[5] = n[5] * r),
        (e[6] = n[6] * r),
        (e[7] = 0),
        (e[8] = n[8] * o),
        (e[9] = n[9] * o),
        (e[10] = n[10] * o),
        (e[11] = 0),
        (e[12] = 0),
        (e[13] = 0),
        (e[14] = 0),
        (e[15] = 1),
        this
      );
    }
    makeRotationFromEuler(t) {
      let e = this.elements,
        n = t.x,
        s = t.y,
        r = t.z,
        o = Math.cos(n),
        a = Math.sin(n),
        c = Math.cos(s),
        l = Math.sin(s),
        h = Math.cos(r),
        u = Math.sin(r);
      if (t.order === "XYZ") {
        let d = o * h,
          f = o * u,
          g = a * h,
          y = a * u;
        ((e[0] = c * h),
          (e[4] = -c * u),
          (e[8] = l),
          (e[1] = f + g * l),
          (e[5] = d - y * l),
          (e[9] = -a * c),
          (e[2] = y - d * l),
          (e[6] = g + f * l),
          (e[10] = o * c));
      } else if (t.order === "YXZ") {
        let d = c * h,
          f = c * u,
          g = l * h,
          y = l * u;
        ((e[0] = d + y * a),
          (e[4] = g * a - f),
          (e[8] = o * l),
          (e[1] = o * u),
          (e[5] = o * h),
          (e[9] = -a),
          (e[2] = f * a - g),
          (e[6] = y + d * a),
          (e[10] = o * c));
      } else if (t.order === "ZXY") {
        let d = c * h,
          f = c * u,
          g = l * h,
          y = l * u;
        ((e[0] = d - y * a),
          (e[4] = -o * u),
          (e[8] = g + f * a),
          (e[1] = f + g * a),
          (e[5] = o * h),
          (e[9] = y - d * a),
          (e[2] = -o * l),
          (e[6] = a),
          (e[10] = o * c));
      } else if (t.order === "ZYX") {
        let d = o * h,
          f = o * u,
          g = a * h,
          y = a * u;
        ((e[0] = c * h),
          (e[4] = g * l - f),
          (e[8] = d * l + y),
          (e[1] = c * u),
          (e[5] = y * l + d),
          (e[9] = f * l - g),
          (e[2] = -l),
          (e[6] = a * c),
          (e[10] = o * c));
      } else if (t.order === "YZX") {
        let d = o * c,
          f = o * l,
          g = a * c,
          y = a * l;
        ((e[0] = c * h),
          (e[4] = y - d * u),
          (e[8] = g * u + f),
          (e[1] = u),
          (e[5] = o * h),
          (e[9] = -a * h),
          (e[2] = -l * h),
          (e[6] = f * u + g),
          (e[10] = d - y * u));
      } else if (t.order === "XZY") {
        let d = o * c,
          f = o * l,
          g = a * c,
          y = a * l;
        ((e[0] = c * h),
          (e[4] = -u),
          (e[8] = l * h),
          (e[1] = d * u + y),
          (e[5] = o * h),
          (e[9] = f * u - g),
          (e[2] = g * u - f),
          (e[6] = a * h),
          (e[10] = y * u + d));
      }
      return (
        (e[3] = 0),
        (e[7] = 0),
        (e[11] = 0),
        (e[12] = 0),
        (e[13] = 0),
        (e[14] = 0),
        (e[15] = 1),
        this
      );
    }
    makeRotationFromQuaternion(t) {
      return this.compose(fu, t, pu);
    }
    lookAt(t, e, n) {
      let s = this.elements;
      return (
        Oe.subVectors(t, e),
        Oe.lengthSq() === 0 && (Oe.z = 1),
        Oe.normalize(),
        Cn.crossVectors(n, Oe),
        Cn.lengthSq() === 0 &&
          (Math.abs(n.z) === 1 ? (Oe.x += 1e-4) : (Oe.z += 1e-4),
          Oe.normalize(),
          Cn.crossVectors(n, Oe)),
        Cn.normalize(),
        sr.crossVectors(Oe, Cn),
        (s[0] = Cn.x),
        (s[4] = sr.x),
        (s[8] = Oe.x),
        (s[1] = Cn.y),
        (s[5] = sr.y),
        (s[9] = Oe.y),
        (s[2] = Cn.z),
        (s[6] = sr.z),
        (s[10] = Oe.z),
        this
      );
    }
    multiply(t) {
      return this.multiplyMatrices(this, t);
    }
    premultiply(t) {
      return this.multiplyMatrices(t, this);
    }
    multiplyMatrices(t, e) {
      let n = t.elements,
        s = e.elements,
        r = this.elements,
        o = n[0],
        a = n[4],
        c = n[8],
        l = n[12],
        h = n[1],
        u = n[5],
        d = n[9],
        f = n[13],
        g = n[2],
        y = n[6],
        m = n[10],
        p = n[14],
        A = n[3],
        E = n[7],
        x = n[11],
        M = n[15],
        R = s[0],
        I = s[4],
        U = s[8],
        b = s[12],
        v = s[1],
        P = s[5],
        V = s[9],
        G = s[13],
        $ = s[2],
        Y = s[6],
        q = s[10],
        st = s[14],
        Z = s[3],
        ut = s[7],
        pt = s[11],
        vt = s[15];
      return (
        (r[0] = o * R + a * v + c * $ + l * Z),
        (r[4] = o * I + a * P + c * Y + l * ut),
        (r[8] = o * U + a * V + c * q + l * pt),
        (r[12] = o * b + a * G + c * st + l * vt),
        (r[1] = h * R + u * v + d * $ + f * Z),
        (r[5] = h * I + u * P + d * Y + f * ut),
        (r[9] = h * U + u * V + d * q + f * pt),
        (r[13] = h * b + u * G + d * st + f * vt),
        (r[2] = g * R + y * v + m * $ + p * Z),
        (r[6] = g * I + y * P + m * Y + p * ut),
        (r[10] = g * U + y * V + m * q + p * pt),
        (r[14] = g * b + y * G + m * st + p * vt),
        (r[3] = A * R + E * v + x * $ + M * Z),
        (r[7] = A * I + E * P + x * Y + M * ut),
        (r[11] = A * U + E * V + x * q + M * pt),
        (r[15] = A * b + E * G + x * st + M * vt),
        this
      );
    }
    multiplyScalar(t) {
      let e = this.elements;
      return (
        (e[0] *= t),
        (e[4] *= t),
        (e[8] *= t),
        (e[12] *= t),
        (e[1] *= t),
        (e[5] *= t),
        (e[9] *= t),
        (e[13] *= t),
        (e[2] *= t),
        (e[6] *= t),
        (e[10] *= t),
        (e[14] *= t),
        (e[3] *= t),
        (e[7] *= t),
        (e[11] *= t),
        (e[15] *= t),
        this
      );
    }
    determinant() {
      let t = this.elements,
        e = t[0],
        n = t[4],
        s = t[8],
        r = t[12],
        o = t[1],
        a = t[5],
        c = t[9],
        l = t[13],
        h = t[2],
        u = t[6],
        d = t[10],
        f = t[14],
        g = t[3],
        y = t[7],
        m = t[11],
        p = t[15];
      return (
        g *
          (+r * c * u -
            s * l * u -
            r * a * d +
            n * l * d +
            s * a * f -
            n * c * f) +
        y *
          (+e * c * f -
            e * l * d +
            r * o * d -
            s * o * f +
            s * l * h -
            r * c * h) +
        m *
          (+e * l * u -
            e * a * f -
            r * o * u +
            n * o * f +
            r * a * h -
            n * l * h) +
        p *
          (-s * a * h -
            e * c * u +
            e * a * d +
            s * o * u -
            n * o * d +
            n * c * h)
      );
    }
    transpose() {
      let t = this.elements,
        e;
      return (
        (e = t[1]),
        (t[1] = t[4]),
        (t[4] = e),
        (e = t[2]),
        (t[2] = t[8]),
        (t[8] = e),
        (e = t[6]),
        (t[6] = t[9]),
        (t[9] = e),
        (e = t[3]),
        (t[3] = t[12]),
        (t[12] = e),
        (e = t[7]),
        (t[7] = t[13]),
        (t[13] = e),
        (e = t[11]),
        (t[11] = t[14]),
        (t[14] = e),
        this
      );
    }
    setPosition(t, e, n) {
      let s = this.elements;
      return (
        t.isVector3
          ? ((s[12] = t.x), (s[13] = t.y), (s[14] = t.z))
          : ((s[12] = t), (s[13] = e), (s[14] = n)),
        this
      );
    }
    invert() {
      let t = this.elements,
        e = t[0],
        n = t[1],
        s = t[2],
        r = t[3],
        o = t[4],
        a = t[5],
        c = t[6],
        l = t[7],
        h = t[8],
        u = t[9],
        d = t[10],
        f = t[11],
        g = t[12],
        y = t[13],
        m = t[14],
        p = t[15],
        A =
          u * m * l - y * d * l + y * c * f - a * m * f - u * c * p + a * d * p,
        E =
          g * d * l - h * m * l - g * c * f + o * m * f + h * c * p - o * d * p,
        x =
          h * y * l - g * u * l + g * a * f - o * y * f - h * a * p + o * u * p,
        M =
          g * u * c - h * y * c - g * a * d + o * y * d + h * a * m - o * u * m,
        R = e * A + n * E + s * x + r * M;
      if (R === 0)
        return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      let I = 1 / R;
      return (
        (t[0] = A * I),
        (t[1] =
          (y * d * r -
            u * m * r -
            y * s * f +
            n * m * f +
            u * s * p -
            n * d * p) *
          I),
        (t[2] =
          (a * m * r -
            y * c * r +
            y * s * l -
            n * m * l -
            a * s * p +
            n * c * p) *
          I),
        (t[3] =
          (u * c * r -
            a * d * r -
            u * s * l +
            n * d * l +
            a * s * f -
            n * c * f) *
          I),
        (t[4] = E * I),
        (t[5] =
          (h * m * r -
            g * d * r +
            g * s * f -
            e * m * f -
            h * s * p +
            e * d * p) *
          I),
        (t[6] =
          (g * c * r -
            o * m * r -
            g * s * l +
            e * m * l +
            o * s * p -
            e * c * p) *
          I),
        (t[7] =
          (o * d * r -
            h * c * r +
            h * s * l -
            e * d * l -
            o * s * f +
            e * c * f) *
          I),
        (t[8] = x * I),
        (t[9] =
          (g * u * r -
            h * y * r -
            g * n * f +
            e * y * f +
            h * n * p -
            e * u * p) *
          I),
        (t[10] =
          (o * y * r -
            g * a * r +
            g * n * l -
            e * y * l -
            o * n * p +
            e * a * p) *
          I),
        (t[11] =
          (h * a * r -
            o * u * r -
            h * n * l +
            e * u * l +
            o * n * f -
            e * a * f) *
          I),
        (t[12] = M * I),
        (t[13] =
          (h * y * s -
            g * u * s +
            g * n * d -
            e * y * d -
            h * n * m +
            e * u * m) *
          I),
        (t[14] =
          (g * a * s -
            o * y * s -
            g * n * c +
            e * y * c +
            o * n * m -
            e * a * m) *
          I),
        (t[15] =
          (o * u * s -
            h * a * s +
            h * n * c -
            e * u * c -
            o * n * d +
            e * a * d) *
          I),
        this
      );
    }
    scale(t) {
      let e = this.elements,
        n = t.x,
        s = t.y,
        r = t.z;
      return (
        (e[0] *= n),
        (e[4] *= s),
        (e[8] *= r),
        (e[1] *= n),
        (e[5] *= s),
        (e[9] *= r),
        (e[2] *= n),
        (e[6] *= s),
        (e[10] *= r),
        (e[3] *= n),
        (e[7] *= s),
        (e[11] *= r),
        this
      );
    }
    getMaxScaleOnAxis() {
      let t = this.elements,
        e = t[0] * t[0] + t[1] * t[1] + t[2] * t[2],
        n = t[4] * t[4] + t[5] * t[5] + t[6] * t[6],
        s = t[8] * t[8] + t[9] * t[9] + t[10] * t[10];
      return Math.sqrt(Math.max(e, n, s));
    }
    makeTranslation(t, e, n) {
      return (
        t.isVector3
          ? this.set(1, 0, 0, t.x, 0, 1, 0, t.y, 0, 0, 1, t.z, 0, 0, 0, 1)
          : this.set(1, 0, 0, t, 0, 1, 0, e, 0, 0, 1, n, 0, 0, 0, 1),
        this
      );
    }
    makeRotationX(t) {
      let e = Math.cos(t),
        n = Math.sin(t);
      return (this.set(1, 0, 0, 0, 0, e, -n, 0, 0, n, e, 0, 0, 0, 0, 1), this);
    }
    makeRotationY(t) {
      let e = Math.cos(t),
        n = Math.sin(t);
      return (this.set(e, 0, n, 0, 0, 1, 0, 0, -n, 0, e, 0, 0, 0, 0, 1), this);
    }
    makeRotationZ(t) {
      let e = Math.cos(t),
        n = Math.sin(t);
      return (this.set(e, -n, 0, 0, n, e, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this);
    }
    makeRotationAxis(t, e) {
      let n = Math.cos(e),
        s = Math.sin(e),
        r = 1 - n,
        o = t.x,
        a = t.y,
        c = t.z,
        l = r * o,
        h = r * a;
      return (
        this.set(
          l * o + n,
          l * a - s * c,
          l * c + s * a,
          0,
          l * a + s * c,
          h * a + n,
          h * c - s * o,
          0,
          l * c - s * a,
          h * c + s * o,
          r * c * c + n,
          0,
          0,
          0,
          0,
          1,
        ),
        this
      );
    }
    makeScale(t, e, n) {
      return (this.set(t, 0, 0, 0, 0, e, 0, 0, 0, 0, n, 0, 0, 0, 0, 1), this);
    }
    makeShear(t, e, n, s, r, o) {
      return (this.set(1, n, r, 0, t, 1, o, 0, e, s, 1, 0, 0, 0, 0, 1), this);
    }
    compose(t, e, n) {
      let s = this.elements,
        r = e._x,
        o = e._y,
        a = e._z,
        c = e._w,
        l = r + r,
        h = o + o,
        u = a + a,
        d = r * l,
        f = r * h,
        g = r * u,
        y = o * h,
        m = o * u,
        p = a * u,
        A = c * l,
        E = c * h,
        x = c * u,
        M = n.x,
        R = n.y,
        I = n.z;
      return (
        (s[0] = (1 - (y + p)) * M),
        (s[1] = (f + x) * M),
        (s[2] = (g - E) * M),
        (s[3] = 0),
        (s[4] = (f - x) * R),
        (s[5] = (1 - (d + p)) * R),
        (s[6] = (m + A) * R),
        (s[7] = 0),
        (s[8] = (g + E) * I),
        (s[9] = (m - A) * I),
        (s[10] = (1 - (d + y)) * I),
        (s[11] = 0),
        (s[12] = t.x),
        (s[13] = t.y),
        (s[14] = t.z),
        (s[15] = 1),
        this
      );
    }
    decompose(t, e, n) {
      let s = this.elements,
        r = Mi.set(s[0], s[1], s[2]).length(),
        o = Mi.set(s[4], s[5], s[6]).length(),
        a = Mi.set(s[8], s[9], s[10]).length();
      (this.determinant() < 0 && (r = -r),
        (t.x = s[12]),
        (t.y = s[13]),
        (t.z = s[14]),
        $e.copy(this));
      let l = 1 / r,
        h = 1 / o,
        u = 1 / a;
      return (
        ($e.elements[0] *= l),
        ($e.elements[1] *= l),
        ($e.elements[2] *= l),
        ($e.elements[4] *= h),
        ($e.elements[5] *= h),
        ($e.elements[6] *= h),
        ($e.elements[8] *= u),
        ($e.elements[9] *= u),
        ($e.elements[10] *= u),
        e.setFromRotationMatrix($e),
        (n.x = r),
        (n.y = o),
        (n.z = a),
        this
      );
    }
    makePerspective(t, e, n, s, r, o, a = je, c = !1) {
      let l = this.elements,
        h = (2 * r) / (e - t),
        u = (2 * r) / (n - s),
        d = (e + t) / (e - t),
        f = (n + s) / (n - s),
        g,
        y;
      if (c) ((g = r / (o - r)), (y = (o * r) / (o - r)));
      else if (a === je)
        ((g = -(o + r) / (o - r)), (y = (-2 * o * r) / (o - r)));
      else if (a === ps) ((g = -o / (o - r)), (y = (-o * r) / (o - r)));
      else
        throw new Error(
          "THREE.Matrix4.makePerspective(): Invalid coordinate system: " + a,
        );
      return (
        (l[0] = h),
        (l[4] = 0),
        (l[8] = d),
        (l[12] = 0),
        (l[1] = 0),
        (l[5] = u),
        (l[9] = f),
        (l[13] = 0),
        (l[2] = 0),
        (l[6] = 0),
        (l[10] = g),
        (l[14] = y),
        (l[3] = 0),
        (l[7] = 0),
        (l[11] = -1),
        (l[15] = 0),
        this
      );
    }
    makeOrthographic(t, e, n, s, r, o, a = je, c = !1) {
      let l = this.elements,
        h = 2 / (e - t),
        u = 2 / (n - s),
        d = -(e + t) / (e - t),
        f = -(n + s) / (n - s),
        g,
        y;
      if (c) ((g = 1 / (o - r)), (y = o / (o - r)));
      else if (a === je) ((g = -2 / (o - r)), (y = -(o + r) / (o - r)));
      else if (a === ps) ((g = -1 / (o - r)), (y = -r / (o - r)));
      else
        throw new Error(
          "THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + a,
        );
      return (
        (l[0] = h),
        (l[4] = 0),
        (l[8] = 0),
        (l[12] = d),
        (l[1] = 0),
        (l[5] = u),
        (l[9] = 0),
        (l[13] = f),
        (l[2] = 0),
        (l[6] = 0),
        (l[10] = g),
        (l[14] = y),
        (l[3] = 0),
        (l[7] = 0),
        (l[11] = 0),
        (l[15] = 1),
        this
      );
    }
    equals(t) {
      let e = this.elements,
        n = t.elements;
      for (let s = 0; s < 16; s++) if (e[s] !== n[s]) return !1;
      return !0;
    }
    fromArray(t, e = 0) {
      for (let n = 0; n < 16; n++) this.elements[n] = t[n + e];
      return this;
    }
    toArray(t = [], e = 0) {
      let n = this.elements;
      return (
        (t[e] = n[0]),
        (t[e + 1] = n[1]),
        (t[e + 2] = n[2]),
        (t[e + 3] = n[3]),
        (t[e + 4] = n[4]),
        (t[e + 5] = n[5]),
        (t[e + 6] = n[6]),
        (t[e + 7] = n[7]),
        (t[e + 8] = n[8]),
        (t[e + 9] = n[9]),
        (t[e + 10] = n[10]),
        (t[e + 11] = n[11]),
        (t[e + 12] = n[12]),
        (t[e + 13] = n[13]),
        (t[e + 14] = n[14]),
        (t[e + 15] = n[15]),
        t
      );
    }
  },
  Mi = new D(),
  $e = new ue(),
  fu = new D(0, 0, 0),
  pu = new D(1, 1, 1),
  Cn = new D(),
  sr = new D(),
  Oe = new D(),
  Vl = new ue(),
  Hl = new qe(),
  tn = class i {
    constructor(t = 0, e = 0, n = 0, s = i.DEFAULT_ORDER) {
      ((this.isEuler = !0),
        (this._x = t),
        (this._y = e),
        (this._z = n),
        (this._order = s));
    }
    get x() {
      return this._x;
    }
    set x(t) {
      ((this._x = t), this._onChangeCallback());
    }
    get y() {
      return this._y;
    }
    set y(t) {
      ((this._y = t), this._onChangeCallback());
    }
    get z() {
      return this._z;
    }
    set z(t) {
      ((this._z = t), this._onChangeCallback());
    }
    get order() {
      return this._order;
    }
    set order(t) {
      ((this._order = t), this._onChangeCallback());
    }
    set(t, e, n, s = this._order) {
      return (
        (this._x = t),
        (this._y = e),
        (this._z = n),
        (this._order = s),
        this._onChangeCallback(),
        this
      );
    }
    clone() {
      return new this.constructor(this._x, this._y, this._z, this._order);
    }
    copy(t) {
      return (
        (this._x = t._x),
        (this._y = t._y),
        (this._z = t._z),
        (this._order = t._order),
        this._onChangeCallback(),
        this
      );
    }
    setFromRotationMatrix(t, e = this._order, n = !0) {
      let s = t.elements,
        r = s[0],
        o = s[4],
        a = s[8],
        c = s[1],
        l = s[5],
        h = s[9],
        u = s[2],
        d = s[6],
        f = s[10];
      switch (e) {
        case "XYZ":
          ((this._y = Math.asin(Ht(a, -1, 1))),
            Math.abs(a) < 0.9999999
              ? ((this._x = Math.atan2(-h, f)), (this._z = Math.atan2(-o, r)))
              : ((this._x = Math.atan2(d, l)), (this._z = 0)));
          break;
        case "YXZ":
          ((this._x = Math.asin(-Ht(h, -1, 1))),
            Math.abs(h) < 0.9999999
              ? ((this._y = Math.atan2(a, f)), (this._z = Math.atan2(c, l)))
              : ((this._y = Math.atan2(-u, r)), (this._z = 0)));
          break;
        case "ZXY":
          ((this._x = Math.asin(Ht(d, -1, 1))),
            Math.abs(d) < 0.9999999
              ? ((this._y = Math.atan2(-u, f)), (this._z = Math.atan2(-o, l)))
              : ((this._y = 0), (this._z = Math.atan2(c, r))));
          break;
        case "ZYX":
          ((this._y = Math.asin(-Ht(u, -1, 1))),
            Math.abs(u) < 0.9999999
              ? ((this._x = Math.atan2(d, f)), (this._z = Math.atan2(c, r)))
              : ((this._x = 0), (this._z = Math.atan2(-o, l))));
          break;
        case "YZX":
          ((this._z = Math.asin(Ht(c, -1, 1))),
            Math.abs(c) < 0.9999999
              ? ((this._x = Math.atan2(-h, l)), (this._y = Math.atan2(-u, r)))
              : ((this._x = 0), (this._y = Math.atan2(a, f))));
          break;
        case "XZY":
          ((this._z = Math.asin(-Ht(o, -1, 1))),
            Math.abs(o) < 0.9999999
              ? ((this._x = Math.atan2(d, l)), (this._y = Math.atan2(a, r)))
              : ((this._x = Math.atan2(-h, f)), (this._y = 0)));
          break;
        default:
          console.warn(
            "THREE.Euler: .setFromRotationMatrix() encountered an unknown order: " +
              e,
          );
      }
      return ((this._order = e), n === !0 && this._onChangeCallback(), this);
    }
    setFromQuaternion(t, e, n) {
      return (
        Vl.makeRotationFromQuaternion(t),
        this.setFromRotationMatrix(Vl, e, n)
      );
    }
    setFromVector3(t, e = this._order) {
      return this.set(t.x, t.y, t.z, e);
    }
    reorder(t) {
      return (Hl.setFromEuler(this), this.setFromQuaternion(Hl, t));
    }
    equals(t) {
      return (
        t._x === this._x &&
        t._y === this._y &&
        t._z === this._z &&
        t._order === this._order
      );
    }
    fromArray(t) {
      return (
        (this._x = t[0]),
        (this._y = t[1]),
        (this._z = t[2]),
        t[3] !== void 0 && (this._order = t[3]),
        this._onChangeCallback(),
        this
      );
    }
    toArray(t = [], e = 0) {
      return (
        (t[e] = this._x),
        (t[e + 1] = this._y),
        (t[e + 2] = this._z),
        (t[e + 3] = this._order),
        t
      );
    }
    _onChange(t) {
      return ((this._onChangeCallback = t), this);
    }
    _onChangeCallback() {}
    *[Symbol.iterator]() {
      (yield this._x, yield this._y, yield this._z, yield this._order);
    }
  };
tn.DEFAULT_ORDER = "XYZ";
var _s = class {
    constructor() {
      this.mask = 1;
    }
    set(t) {
      this.mask = ((1 << t) | 0) >>> 0;
    }
    enable(t) {
      this.mask |= (1 << t) | 0;
    }
    enableAll() {
      this.mask = -1;
    }
    toggle(t) {
      this.mask ^= (1 << t) | 0;
    }
    disable(t) {
      this.mask &= ~((1 << t) | 0);
    }
    disableAll() {
      this.mask = 0;
    }
    test(t) {
      return (this.mask & t.mask) !== 0;
    }
    isEnabled(t) {
      return (this.mask & ((1 << t) | 0)) !== 0;
    }
  },
  mu = 0,
  Gl = new D(),
  Si = new qe(),
  _n = new ue(),
  rr = new D(),
  rs = new D(),
  gu = new D(),
  _u = new qe(),
  Wl = new D(1, 0, 0),
  Xl = new D(0, 1, 0),
  ql = new D(0, 0, 1),
  Yl = { type: "added" },
  xu = { type: "removed" },
  bi = { type: "childadded", child: null },
  ha = { type: "childremoved", child: null },
  be = class i extends on {
    constructor() {
      (super(),
        (this.isObject3D = !0),
        Object.defineProperty(this, "id", { value: mu++ }),
        (this.uuid = ci()),
        (this.name = ""),
        (this.type = "Object3D"),
        (this.parent = null),
        (this.children = []),
        (this.up = i.DEFAULT_UP.clone()));
      let t = new D(),
        e = new tn(),
        n = new qe(),
        s = new D(1, 1, 1);
      function r() {
        n.setFromEuler(e, !1);
      }
      function o() {
        e.setFromQuaternion(n, void 0, !1);
      }
      (e._onChange(r),
        n._onChange(o),
        Object.defineProperties(this, {
          position: { configurable: !0, enumerable: !0, value: t },
          rotation: { configurable: !0, enumerable: !0, value: e },
          quaternion: { configurable: !0, enumerable: !0, value: n },
          scale: { configurable: !0, enumerable: !0, value: s },
          modelViewMatrix: { value: new ue() },
          normalMatrix: { value: new zt() },
        }),
        (this.matrix = new ue()),
        (this.matrixWorld = new ue()),
        (this.matrixAutoUpdate = i.DEFAULT_MATRIX_AUTO_UPDATE),
        (this.matrixWorldAutoUpdate = i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE),
        (this.matrixWorldNeedsUpdate = !1),
        (this.layers = new _s()),
        (this.visible = !0),
        (this.castShadow = !1),
        (this.receiveShadow = !1),
        (this.frustumCulled = !0),
        (this.renderOrder = 0),
        (this.animations = []),
        (this.customDepthMaterial = void 0),
        (this.customDistanceMaterial = void 0),
        (this.userData = {}));
    }
    onBeforeShadow() {}
    onAfterShadow() {}
    onBeforeRender() {}
    onAfterRender() {}
    applyMatrix4(t) {
      (this.matrixAutoUpdate && this.updateMatrix(),
        this.matrix.premultiply(t),
        this.matrix.decompose(this.position, this.quaternion, this.scale));
    }
    applyQuaternion(t) {
      return (this.quaternion.premultiply(t), this);
    }
    setRotationFromAxisAngle(t, e) {
      this.quaternion.setFromAxisAngle(t, e);
    }
    setRotationFromEuler(t) {
      this.quaternion.setFromEuler(t, !0);
    }
    setRotationFromMatrix(t) {
      this.quaternion.setFromRotationMatrix(t);
    }
    setRotationFromQuaternion(t) {
      this.quaternion.copy(t);
    }
    rotateOnAxis(t, e) {
      return (Si.setFromAxisAngle(t, e), this.quaternion.multiply(Si), this);
    }
    rotateOnWorldAxis(t, e) {
      return (Si.setFromAxisAngle(t, e), this.quaternion.premultiply(Si), this);
    }
    rotateX(t) {
      return this.rotateOnAxis(Wl, t);
    }
    rotateY(t) {
      return this.rotateOnAxis(Xl, t);
    }
    rotateZ(t) {
      return this.rotateOnAxis(ql, t);
    }
    translateOnAxis(t, e) {
      return (
        Gl.copy(t).applyQuaternion(this.quaternion),
        this.position.add(Gl.multiplyScalar(e)),
        this
      );
    }
    translateX(t) {
      return this.translateOnAxis(Wl, t);
    }
    translateY(t) {
      return this.translateOnAxis(Xl, t);
    }
    translateZ(t) {
      return this.translateOnAxis(ql, t);
    }
    localToWorld(t) {
      return (this.updateWorldMatrix(!0, !1), t.applyMatrix4(this.matrixWorld));
    }
    worldToLocal(t) {
      return (
        this.updateWorldMatrix(!0, !1),
        t.applyMatrix4(_n.copy(this.matrixWorld).invert())
      );
    }
    lookAt(t, e, n) {
      t.isVector3 ? rr.copy(t) : rr.set(t, e, n);
      let s = this.parent;
      (this.updateWorldMatrix(!0, !1),
        rs.setFromMatrixPosition(this.matrixWorld),
        this.isCamera || this.isLight
          ? _n.lookAt(rs, rr, this.up)
          : _n.lookAt(rr, rs, this.up),
        this.quaternion.setFromRotationMatrix(_n),
        s &&
          (_n.extractRotation(s.matrixWorld),
          Si.setFromRotationMatrix(_n),
          this.quaternion.premultiply(Si.invert())));
    }
    add(t) {
      if (arguments.length > 1) {
        for (let e = 0; e < arguments.length; e++) this.add(arguments[e]);
        return this;
      }
      return t === this
        ? (console.error(
            "THREE.Object3D.add: object can't be added as a child of itself.",
            t,
          ),
          this)
        : (t && t.isObject3D
            ? (t.removeFromParent(),
              (t.parent = this),
              this.children.push(t),
              t.dispatchEvent(Yl),
              (bi.child = t),
              this.dispatchEvent(bi),
              (bi.child = null))
            : console.error(
                "THREE.Object3D.add: object not an instance of THREE.Object3D.",
                t,
              ),
          this);
    }
    remove(t) {
      if (arguments.length > 1) {
        for (let n = 0; n < arguments.length; n++) this.remove(arguments[n]);
        return this;
      }
      let e = this.children.indexOf(t);
      return (
        e !== -1 &&
          ((t.parent = null),
          this.children.splice(e, 1),
          t.dispatchEvent(xu),
          (ha.child = t),
          this.dispatchEvent(ha),
          (ha.child = null)),
        this
      );
    }
    removeFromParent() {
      let t = this.parent;
      return (t !== null && t.remove(this), this);
    }
    clear() {
      return this.remove(...this.children);
    }
    attach(t) {
      return (
        this.updateWorldMatrix(!0, !1),
        _n.copy(this.matrixWorld).invert(),
        t.parent !== null &&
          (t.parent.updateWorldMatrix(!0, !1),
          _n.multiply(t.parent.matrixWorld)),
        t.applyMatrix4(_n),
        t.removeFromParent(),
        (t.parent = this),
        this.children.push(t),
        t.updateWorldMatrix(!1, !0),
        t.dispatchEvent(Yl),
        (bi.child = t),
        this.dispatchEvent(bi),
        (bi.child = null),
        this
      );
    }
    getObjectById(t) {
      return this.getObjectByProperty("id", t);
    }
    getObjectByName(t) {
      return this.getObjectByProperty("name", t);
    }
    getObjectByProperty(t, e) {
      if (this[t] === e) return this;
      for (let n = 0, s = this.children.length; n < s; n++) {
        let o = this.children[n].getObjectByProperty(t, e);
        if (o !== void 0) return o;
      }
    }
    getObjectsByProperty(t, e, n = []) {
      this[t] === e && n.push(this);
      let s = this.children;
      for (let r = 0, o = s.length; r < o; r++)
        s[r].getObjectsByProperty(t, e, n);
      return n;
    }
    getWorldPosition(t) {
      return (
        this.updateWorldMatrix(!0, !1),
        t.setFromMatrixPosition(this.matrixWorld)
      );
    }
    getWorldQuaternion(t) {
      return (
        this.updateWorldMatrix(!0, !1),
        this.matrixWorld.decompose(rs, t, gu),
        t
      );
    }
    getWorldScale(t) {
      return (
        this.updateWorldMatrix(!0, !1),
        this.matrixWorld.decompose(rs, _u, t),
        t
      );
    }
    getWorldDirection(t) {
      this.updateWorldMatrix(!0, !1);
      let e = this.matrixWorld.elements;
      return t.set(e[8], e[9], e[10]).normalize();
    }
    raycast() {}
    traverse(t) {
      t(this);
      let e = this.children;
      for (let n = 0, s = e.length; n < s; n++) e[n].traverse(t);
    }
    traverseVisible(t) {
      if (this.visible === !1) return;
      t(this);
      let e = this.children;
      for (let n = 0, s = e.length; n < s; n++) e[n].traverseVisible(t);
    }
    traverseAncestors(t) {
      let e = this.parent;
      e !== null && (t(e), e.traverseAncestors(t));
    }
    updateMatrix() {
      (this.matrix.compose(this.position, this.quaternion, this.scale),
        (this.matrixWorldNeedsUpdate = !0));
    }
    updateMatrixWorld(t) {
      (this.matrixAutoUpdate && this.updateMatrix(),
        (this.matrixWorldNeedsUpdate || t) &&
          (this.matrixWorldAutoUpdate === !0 &&
            (this.parent === null
              ? this.matrixWorld.copy(this.matrix)
              : this.matrixWorld.multiplyMatrices(
                  this.parent.matrixWorld,
                  this.matrix,
                )),
          (this.matrixWorldNeedsUpdate = !1),
          (t = !0)));
      let e = this.children;
      for (let n = 0, s = e.length; n < s; n++) e[n].updateMatrixWorld(t);
    }
    updateWorldMatrix(t, e) {
      let n = this.parent;
      if (
        (t === !0 && n !== null && n.updateWorldMatrix(!0, !1),
        this.matrixAutoUpdate && this.updateMatrix(),
        this.matrixWorldAutoUpdate === !0 &&
          (this.parent === null
            ? this.matrixWorld.copy(this.matrix)
            : this.matrixWorld.multiplyMatrices(
                this.parent.matrixWorld,
                this.matrix,
              )),
        e === !0)
      ) {
        let s = this.children;
        for (let r = 0, o = s.length; r < o; r++)
          s[r].updateWorldMatrix(!1, !0);
      }
    }
    toJSON(t) {
      let e = t === void 0 || typeof t == "string",
        n = {};
      e &&
        ((t = {
          geometries: {},
          materials: {},
          textures: {},
          images: {},
          shapes: {},
          skeletons: {},
          animations: {},
          nodes: {},
        }),
        (n.metadata = {
          version: 4.7,
          type: "Object",
          generator: "Object3D.toJSON",
        }));
      let s = {};
      ((s.uuid = this.uuid),
        (s.type = this.type),
        this.name !== "" && (s.name = this.name),
        this.castShadow === !0 && (s.castShadow = !0),
        this.receiveShadow === !0 && (s.receiveShadow = !0),
        this.visible === !1 && (s.visible = !1),
        this.frustumCulled === !1 && (s.frustumCulled = !1),
        this.renderOrder !== 0 && (s.renderOrder = this.renderOrder),
        Object.keys(this.userData).length > 0 && (s.userData = this.userData),
        (s.layers = this.layers.mask),
        (s.matrix = this.matrix.toArray()),
        (s.up = this.up.toArray()),
        this.matrixAutoUpdate === !1 && (s.matrixAutoUpdate = !1),
        this.isInstancedMesh &&
          ((s.type = "InstancedMesh"),
          (s.count = this.count),
          (s.instanceMatrix = this.instanceMatrix.toJSON()),
          this.instanceColor !== null &&
            (s.instanceColor = this.instanceColor.toJSON())),
        this.isBatchedMesh &&
          ((s.type = "BatchedMesh"),
          (s.perObjectFrustumCulled = this.perObjectFrustumCulled),
          (s.sortObjects = this.sortObjects),
          (s.drawRanges = this._drawRanges),
          (s.reservedRanges = this._reservedRanges),
          (s.geometryInfo = this._geometryInfo.map((a) => ({
            ...a,
            boundingBox: a.boundingBox ? a.boundingBox.toJSON() : void 0,
            boundingSphere: a.boundingSphere
              ? a.boundingSphere.toJSON()
              : void 0,
          }))),
          (s.instanceInfo = this._instanceInfo.map((a) => ({ ...a }))),
          (s.availableInstanceIds = this._availableInstanceIds.slice()),
          (s.availableGeometryIds = this._availableGeometryIds.slice()),
          (s.nextIndexStart = this._nextIndexStart),
          (s.nextVertexStart = this._nextVertexStart),
          (s.geometryCount = this._geometryCount),
          (s.maxInstanceCount = this._maxInstanceCount),
          (s.maxVertexCount = this._maxVertexCount),
          (s.maxIndexCount = this._maxIndexCount),
          (s.geometryInitialized = this._geometryInitialized),
          (s.matricesTexture = this._matricesTexture.toJSON(t)),
          (s.indirectTexture = this._indirectTexture.toJSON(t)),
          this._colorsTexture !== null &&
            (s.colorsTexture = this._colorsTexture.toJSON(t)),
          this.boundingSphere !== null &&
            (s.boundingSphere = this.boundingSphere.toJSON()),
          this.boundingBox !== null &&
            (s.boundingBox = this.boundingBox.toJSON())));
      function r(a, c) {
        return (a[c.uuid] === void 0 && (a[c.uuid] = c.toJSON(t)), c.uuid);
      }
      if (this.isScene)
        (this.background &&
          (this.background.isColor
            ? (s.background = this.background.toJSON())
            : this.background.isTexture &&
              (s.background = this.background.toJSON(t).uuid)),
          this.environment &&
            this.environment.isTexture &&
            this.environment.isRenderTargetTexture !== !0 &&
            (s.environment = this.environment.toJSON(t).uuid));
      else if (this.isMesh || this.isLine || this.isPoints) {
        s.geometry = r(t.geometries, this.geometry);
        let a = this.geometry.parameters;
        if (a !== void 0 && a.shapes !== void 0) {
          let c = a.shapes;
          if (Array.isArray(c))
            for (let l = 0, h = c.length; l < h; l++) {
              let u = c[l];
              r(t.shapes, u);
            }
          else r(t.shapes, c);
        }
      }
      if (
        (this.isSkinnedMesh &&
          ((s.bindMode = this.bindMode),
          (s.bindMatrix = this.bindMatrix.toArray()),
          this.skeleton !== void 0 &&
            (r(t.skeletons, this.skeleton), (s.skeleton = this.skeleton.uuid))),
        this.material !== void 0)
      )
        if (Array.isArray(this.material)) {
          let a = [];
          for (let c = 0, l = this.material.length; c < l; c++)
            a.push(r(t.materials, this.material[c]));
          s.material = a;
        } else s.material = r(t.materials, this.material);
      if (this.children.length > 0) {
        s.children = [];
        for (let a = 0; a < this.children.length; a++)
          s.children.push(this.children[a].toJSON(t).object);
      }
      if (this.animations.length > 0) {
        s.animations = [];
        for (let a = 0; a < this.animations.length; a++) {
          let c = this.animations[a];
          s.animations.push(r(t.animations, c));
        }
      }
      if (e) {
        let a = o(t.geometries),
          c = o(t.materials),
          l = o(t.textures),
          h = o(t.images),
          u = o(t.shapes),
          d = o(t.skeletons),
          f = o(t.animations),
          g = o(t.nodes);
        (a.length > 0 && (n.geometries = a),
          c.length > 0 && (n.materials = c),
          l.length > 0 && (n.textures = l),
          h.length > 0 && (n.images = h),
          u.length > 0 && (n.shapes = u),
          d.length > 0 && (n.skeletons = d),
          f.length > 0 && (n.animations = f),
          g.length > 0 && (n.nodes = g));
      }
      return ((n.object = s), n);
      function o(a) {
        let c = [];
        for (let l in a) {
          let h = a[l];
          (delete h.metadata, c.push(h));
        }
        return c;
      }
    }
    clone(t) {
      return new this.constructor().copy(this, t);
    }
    copy(t, e = !0) {
      if (
        ((this.name = t.name),
        this.up.copy(t.up),
        this.position.copy(t.position),
        (this.rotation.order = t.rotation.order),
        this.quaternion.copy(t.quaternion),
        this.scale.copy(t.scale),
        this.matrix.copy(t.matrix),
        this.matrixWorld.copy(t.matrixWorld),
        (this.matrixAutoUpdate = t.matrixAutoUpdate),
        (this.matrixWorldAutoUpdate = t.matrixWorldAutoUpdate),
        (this.matrixWorldNeedsUpdate = t.matrixWorldNeedsUpdate),
        (this.layers.mask = t.layers.mask),
        (this.visible = t.visible),
        (this.castShadow = t.castShadow),
        (this.receiveShadow = t.receiveShadow),
        (this.frustumCulled = t.frustumCulled),
        (this.renderOrder = t.renderOrder),
        (this.animations = t.animations.slice()),
        (this.userData = JSON.parse(JSON.stringify(t.userData))),
        e === !0)
      )
        for (let n = 0; n < t.children.length; n++) {
          let s = t.children[n];
          this.add(s.clone());
        }
      return this;
    }
  };
be.DEFAULT_UP = new D(0, 1, 0);
be.DEFAULT_MATRIX_AUTO_UPDATE = !0;
be.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = !0;
var Ke = new D(),
  xn = new D(),
  ua = new D(),
  yn = new D(),
  Ei = new D(),
  Ti = new D(),
  Zl = new D(),
  da = new D(),
  fa = new D(),
  pa = new D(),
  ma = new ce(),
  ga = new ce(),
  _a = new ce(),
  Dn = class i {
    constructor(t = new D(), e = new D(), n = new D()) {
      ((this.a = t), (this.b = e), (this.c = n));
    }
    static getNormal(t, e, n, s) {
      (s.subVectors(n, e), Ke.subVectors(t, e), s.cross(Ke));
      let r = s.lengthSq();
      return r > 0 ? s.multiplyScalar(1 / Math.sqrt(r)) : s.set(0, 0, 0);
    }
    static getBarycoord(t, e, n, s, r) {
      (Ke.subVectors(s, e), xn.subVectors(n, e), ua.subVectors(t, e));
      let o = Ke.dot(Ke),
        a = Ke.dot(xn),
        c = Ke.dot(ua),
        l = xn.dot(xn),
        h = xn.dot(ua),
        u = o * l - a * a;
      if (u === 0) return (r.set(0, 0, 0), null);
      let d = 1 / u,
        f = (l * c - a * h) * d,
        g = (o * h - a * c) * d;
      return r.set(1 - f - g, g, f);
    }
    static containsPoint(t, e, n, s) {
      return this.getBarycoord(t, e, n, s, yn) === null
        ? !1
        : yn.x >= 0 && yn.y >= 0 && yn.x + yn.y <= 1;
    }
    static getInterpolation(t, e, n, s, r, o, a, c) {
      return this.getBarycoord(t, e, n, s, yn) === null
        ? ((c.x = 0),
          (c.y = 0),
          "z" in c && (c.z = 0),
          "w" in c && (c.w = 0),
          null)
        : (c.setScalar(0),
          c.addScaledVector(r, yn.x),
          c.addScaledVector(o, yn.y),
          c.addScaledVector(a, yn.z),
          c);
    }
    static getInterpolatedAttribute(t, e, n, s, r, o) {
      return (
        ma.setScalar(0),
        ga.setScalar(0),
        _a.setScalar(0),
        ma.fromBufferAttribute(t, e),
        ga.fromBufferAttribute(t, n),
        _a.fromBufferAttribute(t, s),
        o.setScalar(0),
        o.addScaledVector(ma, r.x),
        o.addScaledVector(ga, r.y),
        o.addScaledVector(_a, r.z),
        o
      );
    }
    static isFrontFacing(t, e, n, s) {
      return (
        Ke.subVectors(n, e),
        xn.subVectors(t, e),
        Ke.cross(xn).dot(s) < 0
      );
    }
    set(t, e, n) {
      return (this.a.copy(t), this.b.copy(e), this.c.copy(n), this);
    }
    setFromPointsAndIndices(t, e, n, s) {
      return (this.a.copy(t[e]), this.b.copy(t[n]), this.c.copy(t[s]), this);
    }
    setFromAttributeAndIndices(t, e, n, s) {
      return (
        this.a.fromBufferAttribute(t, e),
        this.b.fromBufferAttribute(t, n),
        this.c.fromBufferAttribute(t, s),
        this
      );
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(t) {
      return (this.a.copy(t.a), this.b.copy(t.b), this.c.copy(t.c), this);
    }
    getArea() {
      return (
        Ke.subVectors(this.c, this.b),
        xn.subVectors(this.a, this.b),
        Ke.cross(xn).length() * 0.5
      );
    }
    getMidpoint(t) {
      return t
        .addVectors(this.a, this.b)
        .add(this.c)
        .multiplyScalar(1 / 3);
    }
    getNormal(t) {
      return i.getNormal(this.a, this.b, this.c, t);
    }
    getPlane(t) {
      return t.setFromCoplanarPoints(this.a, this.b, this.c);
    }
    getBarycoord(t, e) {
      return i.getBarycoord(t, this.a, this.b, this.c, e);
    }
    getInterpolation(t, e, n, s, r) {
      return i.getInterpolation(t, this.a, this.b, this.c, e, n, s, r);
    }
    containsPoint(t) {
      return i.containsPoint(t, this.a, this.b, this.c);
    }
    isFrontFacing(t) {
      return i.isFrontFacing(this.a, this.b, this.c, t);
    }
    intersectsBox(t) {
      return t.intersectsTriangle(this);
    }
    closestPointToPoint(t, e) {
      let n = this.a,
        s = this.b,
        r = this.c,
        o,
        a;
      (Ei.subVectors(s, n), Ti.subVectors(r, n), da.subVectors(t, n));
      let c = Ei.dot(da),
        l = Ti.dot(da);
      if (c <= 0 && l <= 0) return e.copy(n);
      fa.subVectors(t, s);
      let h = Ei.dot(fa),
        u = Ti.dot(fa);
      if (h >= 0 && u <= h) return e.copy(s);
      let d = c * u - h * l;
      if (d <= 0 && c >= 0 && h <= 0)
        return ((o = c / (c - h)), e.copy(n).addScaledVector(Ei, o));
      pa.subVectors(t, r);
      let f = Ei.dot(pa),
        g = Ti.dot(pa);
      if (g >= 0 && f <= g) return e.copy(r);
      let y = f * l - c * g;
      if (y <= 0 && l >= 0 && g <= 0)
        return ((a = l / (l - g)), e.copy(n).addScaledVector(Ti, a));
      let m = h * g - f * u;
      if (m <= 0 && u - h >= 0 && f - g >= 0)
        return (
          Zl.subVectors(r, s),
          (a = (u - h) / (u - h + (f - g))),
          e.copy(s).addScaledVector(Zl, a)
        );
      let p = 1 / (m + y + d);
      return (
        (o = y * p),
        (a = d * p),
        e.copy(n).addScaledVector(Ei, o).addScaledVector(Ti, a)
      );
    }
    equals(t) {
      return t.a.equals(this.a) && t.b.equals(this.b) && t.c.equals(this.c);
    }
  },
  Yc = {
    aliceblue: 15792383,
    antiquewhite: 16444375,
    aqua: 65535,
    aquamarine: 8388564,
    azure: 15794175,
    beige: 16119260,
    bisque: 16770244,
    black: 0,
    blanchedalmond: 16772045,
    blue: 255,
    blueviolet: 9055202,
    brown: 10824234,
    burlywood: 14596231,
    cadetblue: 6266528,
    chartreuse: 8388352,
    chocolate: 13789470,
    coral: 16744272,
    cornflowerblue: 6591981,
    cornsilk: 16775388,
    crimson: 14423100,
    cyan: 65535,
    darkblue: 139,
    darkcyan: 35723,
    darkgoldenrod: 12092939,
    darkgray: 11119017,
    darkgreen: 25600,
    darkgrey: 11119017,
    darkkhaki: 12433259,
    darkmagenta: 9109643,
    darkolivegreen: 5597999,
    darkorange: 16747520,
    darkorchid: 10040012,
    darkred: 9109504,
    darksalmon: 15308410,
    darkseagreen: 9419919,
    darkslateblue: 4734347,
    darkslategray: 3100495,
    darkslategrey: 3100495,
    darkturquoise: 52945,
    darkviolet: 9699539,
    deeppink: 16716947,
    deepskyblue: 49151,
    dimgray: 6908265,
    dimgrey: 6908265,
    dodgerblue: 2003199,
    firebrick: 11674146,
    floralwhite: 16775920,
    forestgreen: 2263842,
    fuchsia: 16711935,
    gainsboro: 14474460,
    ghostwhite: 16316671,
    gold: 16766720,
    goldenrod: 14329120,
    gray: 8421504,
    green: 32768,
    greenyellow: 11403055,
    grey: 8421504,
    honeydew: 15794160,
    hotpink: 16738740,
    indianred: 13458524,
    indigo: 4915330,
    ivory: 16777200,
    khaki: 15787660,
    lavender: 15132410,
    lavenderblush: 16773365,
    lawngreen: 8190976,
    lemonchiffon: 16775885,
    lightblue: 11393254,
    lightcoral: 15761536,
    lightcyan: 14745599,
    lightgoldenrodyellow: 16448210,
    lightgray: 13882323,
    lightgreen: 9498256,
    lightgrey: 13882323,
    lightpink: 16758465,
    lightsalmon: 16752762,
    lightseagreen: 2142890,
    lightskyblue: 8900346,
    lightslategray: 7833753,
    lightslategrey: 7833753,
    lightsteelblue: 11584734,
    lightyellow: 16777184,
    lime: 65280,
    limegreen: 3329330,
    linen: 16445670,
    magenta: 16711935,
    maroon: 8388608,
    mediumaquamarine: 6737322,
    mediumblue: 205,
    mediumorchid: 12211667,
    mediumpurple: 9662683,
    mediumseagreen: 3978097,
    mediumslateblue: 8087790,
    mediumspringgreen: 64154,
    mediumturquoise: 4772300,
    mediumvioletred: 13047173,
    midnightblue: 1644912,
    mintcream: 16121850,
    mistyrose: 16770273,
    moccasin: 16770229,
    navajowhite: 16768685,
    navy: 128,
    oldlace: 16643558,
    olive: 8421376,
    olivedrab: 7048739,
    orange: 16753920,
    orangered: 16729344,
    orchid: 14315734,
    palegoldenrod: 15657130,
    palegreen: 10025880,
    paleturquoise: 11529966,
    palevioletred: 14381203,
    papayawhip: 16773077,
    peachpuff: 16767673,
    peru: 13468991,
    pink: 16761035,
    plum: 14524637,
    powderblue: 11591910,
    purple: 8388736,
    rebeccapurple: 6697881,
    red: 16711680,
    rosybrown: 12357519,
    royalblue: 4286945,
    saddlebrown: 9127187,
    salmon: 16416882,
    sandybrown: 16032864,
    seagreen: 3050327,
    seashell: 16774638,
    sienna: 10506797,
    silver: 12632256,
    skyblue: 8900331,
    slateblue: 6970061,
    slategray: 7372944,
    slategrey: 7372944,
    snow: 16775930,
    springgreen: 65407,
    steelblue: 4620980,
    tan: 13808780,
    teal: 32896,
    thistle: 14204888,
    tomato: 16737095,
    turquoise: 4251856,
    violet: 15631086,
    wheat: 16113331,
    white: 16777215,
    whitesmoke: 16119285,
    yellow: 16776960,
    yellowgreen: 10145074,
  },
  In = { h: 0, s: 0, l: 0 },
  or = { h: 0, s: 0, l: 0 };
function xa(i, t, e) {
  return (
    e < 0 && (e += 1),
    e > 1 && (e -= 1),
    e < 1 / 6
      ? i + (t - i) * 6 * e
      : e < 1 / 2
        ? t
        : e < 2 / 3
          ? i + (t - i) * 6 * (2 / 3 - e)
          : i
  );
}
var qt = class {
    constructor(t, e, n) {
      return (
        (this.isColor = !0),
        (this.r = 1),
        (this.g = 1),
        (this.b = 1),
        this.set(t, e, n)
      );
    }
    set(t, e, n) {
      if (e === void 0 && n === void 0) {
        let s = t;
        s && s.isColor
          ? this.copy(s)
          : typeof s == "number"
            ? this.setHex(s)
            : typeof s == "string" && this.setStyle(s);
      } else this.setRGB(t, e, n);
      return this;
    }
    setScalar(t) {
      return ((this.r = t), (this.g = t), (this.b = t), this);
    }
    setHex(t, e = ye) {
      return (
        (t = Math.floor(t)),
        (this.r = ((t >> 16) & 255) / 255),
        (this.g = ((t >> 8) & 255) / 255),
        (this.b = (t & 255) / 255),
        Jt.colorSpaceToWorking(this, e),
        this
      );
    }
    setRGB(t, e, n, s = Jt.workingColorSpace) {
      return (
        (this.r = t),
        (this.g = e),
        (this.b = n),
        Jt.colorSpaceToWorking(this, s),
        this
      );
    }
    setHSL(t, e, n, s = Jt.workingColorSpace) {
      if (((t = nl(t, 1)), (e = Ht(e, 0, 1)), (n = Ht(n, 0, 1)), e === 0))
        this.r = this.g = this.b = n;
      else {
        let r = n <= 0.5 ? n * (1 + e) : n + e - n * e,
          o = 2 * n - r;
        ((this.r = xa(o, r, t + 1 / 3)),
          (this.g = xa(o, r, t)),
          (this.b = xa(o, r, t - 1 / 3)));
      }
      return (Jt.colorSpaceToWorking(this, s), this);
    }
    setStyle(t, e = ye) {
      function n(r) {
        r !== void 0 &&
          parseFloat(r) < 1 &&
          console.warn(
            "THREE.Color: Alpha component of " + t + " will be ignored.",
          );
      }
      let s;
      if ((s = /^(\w+)\(([^\)]*)\)/.exec(t))) {
        let r,
          o = s[1],
          a = s[2];
        switch (o) {
          case "rgb":
          case "rgba":
            if (
              (r =
                /^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(
                  a,
                ))
            )
              return (
                n(r[4]),
                this.setRGB(
                  Math.min(255, parseInt(r[1], 10)) / 255,
                  Math.min(255, parseInt(r[2], 10)) / 255,
                  Math.min(255, parseInt(r[3], 10)) / 255,
                  e,
                )
              );
            if (
              (r =
                /^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(
                  a,
                ))
            )
              return (
                n(r[4]),
                this.setRGB(
                  Math.min(100, parseInt(r[1], 10)) / 100,
                  Math.min(100, parseInt(r[2], 10)) / 100,
                  Math.min(100, parseInt(r[3], 10)) / 100,
                  e,
                )
              );
            break;
          case "hsl":
          case "hsla":
            if (
              (r =
                /^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(
                  a,
                ))
            )
              return (
                n(r[4]),
                this.setHSL(
                  parseFloat(r[1]) / 360,
                  parseFloat(r[2]) / 100,
                  parseFloat(r[3]) / 100,
                  e,
                )
              );
            break;
          default:
            console.warn("THREE.Color: Unknown color model " + t);
        }
      } else if ((s = /^\#([A-Fa-f\d]+)$/.exec(t))) {
        let r = s[1],
          o = r.length;
        if (o === 3)
          return this.setRGB(
            parseInt(r.charAt(0), 16) / 15,
            parseInt(r.charAt(1), 16) / 15,
            parseInt(r.charAt(2), 16) / 15,
            e,
          );
        if (o === 6) return this.setHex(parseInt(r, 16), e);
        console.warn("THREE.Color: Invalid hex color " + t);
      } else if (t && t.length > 0) return this.setColorName(t, e);
      return this;
    }
    setColorName(t, e = ye) {
      let n = Yc[t.toLowerCase()];
      return (
        n !== void 0
          ? this.setHex(n, e)
          : console.warn("THREE.Color: Unknown color " + t),
        this
      );
    }
    clone() {
      return new this.constructor(this.r, this.g, this.b);
    }
    copy(t) {
      return ((this.r = t.r), (this.g = t.g), (this.b = t.b), this);
    }
    copySRGBToLinear(t) {
      return ((this.r = vn(t.r)), (this.g = vn(t.g)), (this.b = vn(t.b)), this);
    }
    copyLinearToSRGB(t) {
      return ((this.r = Ii(t.r)), (this.g = Ii(t.g)), (this.b = Ii(t.b)), this);
    }
    convertSRGBToLinear() {
      return (this.copySRGBToLinear(this), this);
    }
    convertLinearToSRGB() {
      return (this.copyLinearToSRGB(this), this);
    }
    getHex(t = ye) {
      return (
        Jt.workingToColorSpace(Se.copy(this), t),
        Math.round(Ht(Se.r * 255, 0, 255)) * 65536 +
          Math.round(Ht(Se.g * 255, 0, 255)) * 256 +
          Math.round(Ht(Se.b * 255, 0, 255))
      );
    }
    getHexString(t = ye) {
      return ("000000" + this.getHex(t).toString(16)).slice(-6);
    }
    getHSL(t, e = Jt.workingColorSpace) {
      Jt.workingToColorSpace(Se.copy(this), e);
      let n = Se.r,
        s = Se.g,
        r = Se.b,
        o = Math.max(n, s, r),
        a = Math.min(n, s, r),
        c,
        l,
        h = (a + o) / 2;
      if (a === o) ((c = 0), (l = 0));
      else {
        let u = o - a;
        switch (((l = h <= 0.5 ? u / (o + a) : u / (2 - o - a)), o)) {
          case n:
            c = (s - r) / u + (s < r ? 6 : 0);
            break;
          case s:
            c = (r - n) / u + 2;
            break;
          case r:
            c = (n - s) / u + 4;
            break;
        }
        c /= 6;
      }
      return ((t.h = c), (t.s = l), (t.l = h), t);
    }
    getRGB(t, e = Jt.workingColorSpace) {
      return (
        Jt.workingToColorSpace(Se.copy(this), e),
        (t.r = Se.r),
        (t.g = Se.g),
        (t.b = Se.b),
        t
      );
    }
    getStyle(t = ye) {
      Jt.workingToColorSpace(Se.copy(this), t);
      let e = Se.r,
        n = Se.g,
        s = Se.b;
      return t !== ye
        ? `color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`
        : `rgb(${Math.round(e * 255)},${Math.round(n * 255)},${Math.round(s * 255)})`;
    }
    offsetHSL(t, e, n) {
      return (this.getHSL(In), this.setHSL(In.h + t, In.s + e, In.l + n));
    }
    add(t) {
      return ((this.r += t.r), (this.g += t.g), (this.b += t.b), this);
    }
    addColors(t, e) {
      return (
        (this.r = t.r + e.r),
        (this.g = t.g + e.g),
        (this.b = t.b + e.b),
        this
      );
    }
    addScalar(t) {
      return ((this.r += t), (this.g += t), (this.b += t), this);
    }
    sub(t) {
      return (
        (this.r = Math.max(0, this.r - t.r)),
        (this.g = Math.max(0, this.g - t.g)),
        (this.b = Math.max(0, this.b - t.b)),
        this
      );
    }
    multiply(t) {
      return ((this.r *= t.r), (this.g *= t.g), (this.b *= t.b), this);
    }
    multiplyScalar(t) {
      return ((this.r *= t), (this.g *= t), (this.b *= t), this);
    }
    lerp(t, e) {
      return (
        (this.r += (t.r - this.r) * e),
        (this.g += (t.g - this.g) * e),
        (this.b += (t.b - this.b) * e),
        this
      );
    }
    lerpColors(t, e, n) {
      return (
        (this.r = t.r + (e.r - t.r) * n),
        (this.g = t.g + (e.g - t.g) * n),
        (this.b = t.b + (e.b - t.b) * n),
        this
      );
    }
    lerpHSL(t, e) {
      (this.getHSL(In), t.getHSL(or));
      let n = cs(In.h, or.h, e),
        s = cs(In.s, or.s, e),
        r = cs(In.l, or.l, e);
      return (this.setHSL(n, s, r), this);
    }
    setFromVector3(t) {
      return ((this.r = t.x), (this.g = t.y), (this.b = t.z), this);
    }
    applyMatrix3(t) {
      let e = this.r,
        n = this.g,
        s = this.b,
        r = t.elements;
      return (
        (this.r = r[0] * e + r[3] * n + r[6] * s),
        (this.g = r[1] * e + r[4] * n + r[7] * s),
        (this.b = r[2] * e + r[5] * n + r[8] * s),
        this
      );
    }
    equals(t) {
      return t.r === this.r && t.g === this.g && t.b === this.b;
    }
    fromArray(t, e = 0) {
      return ((this.r = t[e]), (this.g = t[e + 1]), (this.b = t[e + 2]), this);
    }
    toArray(t = [], e = 0) {
      return ((t[e] = this.r), (t[e + 1] = this.g), (t[e + 2] = this.b), t);
    }
    fromBufferAttribute(t, e) {
      return (
        (this.r = t.getX(e)),
        (this.g = t.getY(e)),
        (this.b = t.getZ(e)),
        this
      );
    }
    toJSON() {
      return this.getHex();
    }
    *[Symbol.iterator]() {
      (yield this.r, yield this.g, yield this.b);
    }
  },
  Se = new qt();
qt.NAMES = Yc;
var yu = 0,
  Sn = class extends on {
    constructor() {
      (super(),
        (this.isMaterial = !0),
        Object.defineProperty(this, "id", { value: yu++ }),
        (this.uuid = ci()),
        (this.name = ""),
        (this.type = "Material"),
        (this.blending = jn),
        (this.side = Mn),
        (this.vertexColors = !1),
        (this.opacity = 1),
        (this.transparent = !1),
        (this.alphaHash = !1),
        (this.blendSrc = Mr),
        (this.blendDst = Sr),
        (this.blendEquation = Un),
        (this.blendSrcAlpha = null),
        (this.blendDstAlpha = null),
        (this.blendEquationAlpha = null),
        (this.blendColor = new qt(0, 0, 0)),
        (this.blendAlpha = 0),
        (this.depthFunc = Qn),
        (this.depthTest = !0),
        (this.depthWrite = !0),
        (this.stencilWriteMask = 255),
        (this.stencilFunc = Ca),
        (this.stencilRef = 0),
        (this.stencilFuncMask = 255),
        (this.stencilFail = $n),
        (this.stencilZFail = $n),
        (this.stencilZPass = $n),
        (this.stencilWrite = !1),
        (this.clippingPlanes = null),
        (this.clipIntersection = !1),
        (this.clipShadows = !1),
        (this.shadowSide = null),
        (this.colorWrite = !0),
        (this.precision = null),
        (this.polygonOffset = !1),
        (this.polygonOffsetFactor = 0),
        (this.polygonOffsetUnits = 0),
        (this.dithering = !1),
        (this.alphaToCoverage = !1),
        (this.premultipliedAlpha = !1),
        (this.forceSinglePass = !1),
        (this.allowOverride = !0),
        (this.visible = !0),
        (this.toneMapped = !0),
        (this.userData = {}),
        (this.version = 0),
        (this._alphaTest = 0));
    }
    get alphaTest() {
      return this._alphaTest;
    }
    set alphaTest(t) {
      (this._alphaTest > 0 != t > 0 && this.version++, (this._alphaTest = t));
    }
    onBeforeRender() {}
    onBeforeCompile() {}
    customProgramCacheKey() {
      return this.onBeforeCompile.toString();
    }
    setValues(t) {
      if (t !== void 0)
        for (let e in t) {
          let n = t[e];
          if (n === void 0) {
            console.warn(
              `THREE.Material: parameter '${e}' has value of undefined.`,
            );
            continue;
          }
          let s = this[e];
          if (s === void 0) {
            console.warn(
              `THREE.Material: '${e}' is not a property of THREE.${this.type}.`,
            );
            continue;
          }
          s && s.isColor
            ? s.set(n)
            : s && s.isVector3 && n && n.isVector3
              ? s.copy(n)
              : (this[e] = n);
        }
    }
    toJSON(t) {
      let e = t === void 0 || typeof t == "string";
      e && (t = { textures: {}, images: {} });
      let n = {
        metadata: {
          version: 4.7,
          type: "Material",
          generator: "Material.toJSON",
        },
      };
      ((n.uuid = this.uuid),
        (n.type = this.type),
        this.name !== "" && (n.name = this.name),
        this.color && this.color.isColor && (n.color = this.color.getHex()),
        this.roughness !== void 0 && (n.roughness = this.roughness),
        this.metalness !== void 0 && (n.metalness = this.metalness),
        this.sheen !== void 0 && (n.sheen = this.sheen),
        this.sheenColor &&
          this.sheenColor.isColor &&
          (n.sheenColor = this.sheenColor.getHex()),
        this.sheenRoughness !== void 0 &&
          (n.sheenRoughness = this.sheenRoughness),
        this.emissive &&
          this.emissive.isColor &&
          (n.emissive = this.emissive.getHex()),
        this.emissiveIntensity !== void 0 &&
          this.emissiveIntensity !== 1 &&
          (n.emissiveIntensity = this.emissiveIntensity),
        this.specular &&
          this.specular.isColor &&
          (n.specular = this.specular.getHex()),
        this.specularIntensity !== void 0 &&
          (n.specularIntensity = this.specularIntensity),
        this.specularColor &&
          this.specularColor.isColor &&
          (n.specularColor = this.specularColor.getHex()),
        this.shininess !== void 0 && (n.shininess = this.shininess),
        this.clearcoat !== void 0 && (n.clearcoat = this.clearcoat),
        this.clearcoatRoughness !== void 0 &&
          (n.clearcoatRoughness = this.clearcoatRoughness),
        this.clearcoatMap &&
          this.clearcoatMap.isTexture &&
          (n.clearcoatMap = this.clearcoatMap.toJSON(t).uuid),
        this.clearcoatRoughnessMap &&
          this.clearcoatRoughnessMap.isTexture &&
          (n.clearcoatRoughnessMap = this.clearcoatRoughnessMap.toJSON(t).uuid),
        this.clearcoatNormalMap &&
          this.clearcoatNormalMap.isTexture &&
          ((n.clearcoatNormalMap = this.clearcoatNormalMap.toJSON(t).uuid),
          (n.clearcoatNormalScale = this.clearcoatNormalScale.toArray())),
        this.sheenColorMap &&
          this.sheenColorMap.isTexture &&
          (n.sheenColorMap = this.sheenColorMap.toJSON(t).uuid),
        this.sheenRoughnessMap &&
          this.sheenRoughnessMap.isTexture &&
          (n.sheenRoughnessMap = this.sheenRoughnessMap.toJSON(t).uuid),
        this.dispersion !== void 0 && (n.dispersion = this.dispersion),
        this.iridescence !== void 0 && (n.iridescence = this.iridescence),
        this.iridescenceIOR !== void 0 &&
          (n.iridescenceIOR = this.iridescenceIOR),
        this.iridescenceThicknessRange !== void 0 &&
          (n.iridescenceThicknessRange = this.iridescenceThicknessRange),
        this.iridescenceMap &&
          this.iridescenceMap.isTexture &&
          (n.iridescenceMap = this.iridescenceMap.toJSON(t).uuid),
        this.iridescenceThicknessMap &&
          this.iridescenceThicknessMap.isTexture &&
          (n.iridescenceThicknessMap =
            this.iridescenceThicknessMap.toJSON(t).uuid),
        this.anisotropy !== void 0 && (n.anisotropy = this.anisotropy),
        this.anisotropyRotation !== void 0 &&
          (n.anisotropyRotation = this.anisotropyRotation),
        this.anisotropyMap &&
          this.anisotropyMap.isTexture &&
          (n.anisotropyMap = this.anisotropyMap.toJSON(t).uuid),
        this.map && this.map.isTexture && (n.map = this.map.toJSON(t).uuid),
        this.matcap &&
          this.matcap.isTexture &&
          (n.matcap = this.matcap.toJSON(t).uuid),
        this.alphaMap &&
          this.alphaMap.isTexture &&
          (n.alphaMap = this.alphaMap.toJSON(t).uuid),
        this.lightMap &&
          this.lightMap.isTexture &&
          ((n.lightMap = this.lightMap.toJSON(t).uuid),
          (n.lightMapIntensity = this.lightMapIntensity)),
        this.aoMap &&
          this.aoMap.isTexture &&
          ((n.aoMap = this.aoMap.toJSON(t).uuid),
          (n.aoMapIntensity = this.aoMapIntensity)),
        this.bumpMap &&
          this.bumpMap.isTexture &&
          ((n.bumpMap = this.bumpMap.toJSON(t).uuid),
          (n.bumpScale = this.bumpScale)),
        this.normalMap &&
          this.normalMap.isTexture &&
          ((n.normalMap = this.normalMap.toJSON(t).uuid),
          (n.normalMapType = this.normalMapType),
          (n.normalScale = this.normalScale.toArray())),
        this.displacementMap &&
          this.displacementMap.isTexture &&
          ((n.displacementMap = this.displacementMap.toJSON(t).uuid),
          (n.displacementScale = this.displacementScale),
          (n.displacementBias = this.displacementBias)),
        this.roughnessMap &&
          this.roughnessMap.isTexture &&
          (n.roughnessMap = this.roughnessMap.toJSON(t).uuid),
        this.metalnessMap &&
          this.metalnessMap.isTexture &&
          (n.metalnessMap = this.metalnessMap.toJSON(t).uuid),
        this.emissiveMap &&
          this.emissiveMap.isTexture &&
          (n.emissiveMap = this.emissiveMap.toJSON(t).uuid),
        this.specularMap &&
          this.specularMap.isTexture &&
          (n.specularMap = this.specularMap.toJSON(t).uuid),
        this.specularIntensityMap &&
          this.specularIntensityMap.isTexture &&
          (n.specularIntensityMap = this.specularIntensityMap.toJSON(t).uuid),
        this.specularColorMap &&
          this.specularColorMap.isTexture &&
          (n.specularColorMap = this.specularColorMap.toJSON(t).uuid),
        this.envMap &&
          this.envMap.isTexture &&
          ((n.envMap = this.envMap.toJSON(t).uuid),
          this.combine !== void 0 && (n.combine = this.combine)),
        this.envMapRotation !== void 0 &&
          (n.envMapRotation = this.envMapRotation.toArray()),
        this.envMapIntensity !== void 0 &&
          (n.envMapIntensity = this.envMapIntensity),
        this.reflectivity !== void 0 && (n.reflectivity = this.reflectivity),
        this.refractionRatio !== void 0 &&
          (n.refractionRatio = this.refractionRatio),
        this.gradientMap &&
          this.gradientMap.isTexture &&
          (n.gradientMap = this.gradientMap.toJSON(t).uuid),
        this.transmission !== void 0 && (n.transmission = this.transmission),
        this.transmissionMap &&
          this.transmissionMap.isTexture &&
          (n.transmissionMap = this.transmissionMap.toJSON(t).uuid),
        this.thickness !== void 0 && (n.thickness = this.thickness),
        this.thicknessMap &&
          this.thicknessMap.isTexture &&
          (n.thicknessMap = this.thicknessMap.toJSON(t).uuid),
        this.attenuationDistance !== void 0 &&
          this.attenuationDistance !== 1 / 0 &&
          (n.attenuationDistance = this.attenuationDistance),
        this.attenuationColor !== void 0 &&
          (n.attenuationColor = this.attenuationColor.getHex()),
        this.size !== void 0 && (n.size = this.size),
        this.shadowSide !== null && (n.shadowSide = this.shadowSide),
        this.sizeAttenuation !== void 0 &&
          (n.sizeAttenuation = this.sizeAttenuation),
        this.blending !== jn && (n.blending = this.blending),
        this.side !== Mn && (n.side = this.side),
        this.vertexColors === !0 && (n.vertexColors = !0),
        this.opacity < 1 && (n.opacity = this.opacity),
        this.transparent === !0 && (n.transparent = !0),
        this.blendSrc !== Mr && (n.blendSrc = this.blendSrc),
        this.blendDst !== Sr && (n.blendDst = this.blendDst),
        this.blendEquation !== Un && (n.blendEquation = this.blendEquation),
        this.blendSrcAlpha !== null && (n.blendSrcAlpha = this.blendSrcAlpha),
        this.blendDstAlpha !== null && (n.blendDstAlpha = this.blendDstAlpha),
        this.blendEquationAlpha !== null &&
          (n.blendEquationAlpha = this.blendEquationAlpha),
        this.blendColor &&
          this.blendColor.isColor &&
          (n.blendColor = this.blendColor.getHex()),
        this.blendAlpha !== 0 && (n.blendAlpha = this.blendAlpha),
        this.depthFunc !== Qn && (n.depthFunc = this.depthFunc),
        this.depthTest === !1 && (n.depthTest = this.depthTest),
        this.depthWrite === !1 && (n.depthWrite = this.depthWrite),
        this.colorWrite === !1 && (n.colorWrite = this.colorWrite),
        this.stencilWriteMask !== 255 &&
          (n.stencilWriteMask = this.stencilWriteMask),
        this.stencilFunc !== Ca && (n.stencilFunc = this.stencilFunc),
        this.stencilRef !== 0 && (n.stencilRef = this.stencilRef),
        this.stencilFuncMask !== 255 &&
          (n.stencilFuncMask = this.stencilFuncMask),
        this.stencilFail !== $n && (n.stencilFail = this.stencilFail),
        this.stencilZFail !== $n && (n.stencilZFail = this.stencilZFail),
        this.stencilZPass !== $n && (n.stencilZPass = this.stencilZPass),
        this.stencilWrite === !0 && (n.stencilWrite = this.stencilWrite),
        this.rotation !== void 0 &&
          this.rotation !== 0 &&
          (n.rotation = this.rotation),
        this.polygonOffset === !0 && (n.polygonOffset = !0),
        this.polygonOffsetFactor !== 0 &&
          (n.polygonOffsetFactor = this.polygonOffsetFactor),
        this.polygonOffsetUnits !== 0 &&
          (n.polygonOffsetUnits = this.polygonOffsetUnits),
        this.linewidth !== void 0 &&
          this.linewidth !== 1 &&
          (n.linewidth = this.linewidth),
        this.dashSize !== void 0 && (n.dashSize = this.dashSize),
        this.gapSize !== void 0 && (n.gapSize = this.gapSize),
        this.scale !== void 0 && (n.scale = this.scale),
        this.dithering === !0 && (n.dithering = !0),
        this.alphaTest > 0 && (n.alphaTest = this.alphaTest),
        this.alphaHash === !0 && (n.alphaHash = !0),
        this.alphaToCoverage === !0 && (n.alphaToCoverage = !0),
        this.premultipliedAlpha === !0 && (n.premultipliedAlpha = !0),
        this.forceSinglePass === !0 && (n.forceSinglePass = !0),
        this.wireframe === !0 && (n.wireframe = !0),
        this.wireframeLinewidth > 1 &&
          (n.wireframeLinewidth = this.wireframeLinewidth),
        this.wireframeLinecap !== "round" &&
          (n.wireframeLinecap = this.wireframeLinecap),
        this.wireframeLinejoin !== "round" &&
          (n.wireframeLinejoin = this.wireframeLinejoin),
        this.flatShading === !0 && (n.flatShading = !0),
        this.visible === !1 && (n.visible = !1),
        this.toneMapped === !1 && (n.toneMapped = !1),
        this.fog === !1 && (n.fog = !1),
        Object.keys(this.userData).length > 0 && (n.userData = this.userData));
      function s(r) {
        let o = [];
        for (let a in r) {
          let c = r[a];
          (delete c.metadata, o.push(c));
        }
        return o;
      }
      if (e) {
        let r = s(t.textures),
          o = s(t.images);
        (r.length > 0 && (n.textures = r), o.length > 0 && (n.images = o));
      }
      return n;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(t) {
      ((this.name = t.name),
        (this.blending = t.blending),
        (this.side = t.side),
        (this.vertexColors = t.vertexColors),
        (this.opacity = t.opacity),
        (this.transparent = t.transparent),
        (this.blendSrc = t.blendSrc),
        (this.blendDst = t.blendDst),
        (this.blendEquation = t.blendEquation),
        (this.blendSrcAlpha = t.blendSrcAlpha),
        (this.blendDstAlpha = t.blendDstAlpha),
        (this.blendEquationAlpha = t.blendEquationAlpha),
        this.blendColor.copy(t.blendColor),
        (this.blendAlpha = t.blendAlpha),
        (this.depthFunc = t.depthFunc),
        (this.depthTest = t.depthTest),
        (this.depthWrite = t.depthWrite),
        (this.stencilWriteMask = t.stencilWriteMask),
        (this.stencilFunc = t.stencilFunc),
        (this.stencilRef = t.stencilRef),
        (this.stencilFuncMask = t.stencilFuncMask),
        (this.stencilFail = t.stencilFail),
        (this.stencilZFail = t.stencilZFail),
        (this.stencilZPass = t.stencilZPass),
        (this.stencilWrite = t.stencilWrite));
      let e = t.clippingPlanes,
        n = null;
      if (e !== null) {
        let s = e.length;
        n = new Array(s);
        for (let r = 0; r !== s; ++r) n[r] = e[r].clone();
      }
      return (
        (this.clippingPlanes = n),
        (this.clipIntersection = t.clipIntersection),
        (this.clipShadows = t.clipShadows),
        (this.shadowSide = t.shadowSide),
        (this.colorWrite = t.colorWrite),
        (this.precision = t.precision),
        (this.polygonOffset = t.polygonOffset),
        (this.polygonOffsetFactor = t.polygonOffsetFactor),
        (this.polygonOffsetUnits = t.polygonOffsetUnits),
        (this.dithering = t.dithering),
        (this.alphaTest = t.alphaTest),
        (this.alphaHash = t.alphaHash),
        (this.alphaToCoverage = t.alphaToCoverage),
        (this.premultipliedAlpha = t.premultipliedAlpha),
        (this.forceSinglePass = t.forceSinglePass),
        (this.visible = t.visible),
        (this.toneMapped = t.toneMapped),
        (this.userData = JSON.parse(JSON.stringify(t.userData))),
        this
      );
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
    set needsUpdate(t) {
      t === !0 && this.version++;
    }
  },
  xs = class extends Sn {
    constructor(t) {
      (super(),
        (this.isMeshBasicMaterial = !0),
        (this.type = "MeshBasicMaterial"),
        (this.color = new qt(16777215)),
        (this.map = null),
        (this.lightMap = null),
        (this.lightMapIntensity = 1),
        (this.aoMap = null),
        (this.aoMapIntensity = 1),
        (this.specularMap = null),
        (this.alphaMap = null),
        (this.envMap = null),
        (this.envMapRotation = new tn()),
        (this.combine = Ga),
        (this.reflectivity = 1),
        (this.refractionRatio = 0.98),
        (this.wireframe = !1),
        (this.wireframeLinewidth = 1),
        (this.wireframeLinecap = "round"),
        (this.wireframeLinejoin = "round"),
        (this.fog = !0),
        this.setValues(t));
    }
    copy(t) {
      return (
        super.copy(t),
        this.color.copy(t.color),
        (this.map = t.map),
        (this.lightMap = t.lightMap),
        (this.lightMapIntensity = t.lightMapIntensity),
        (this.aoMap = t.aoMap),
        (this.aoMapIntensity = t.aoMapIntensity),
        (this.specularMap = t.specularMap),
        (this.alphaMap = t.alphaMap),
        (this.envMap = t.envMap),
        this.envMapRotation.copy(t.envMapRotation),
        (this.combine = t.combine),
        (this.reflectivity = t.reflectivity),
        (this.refractionRatio = t.refractionRatio),
        (this.wireframe = t.wireframe),
        (this.wireframeLinewidth = t.wireframeLinewidth),
        (this.wireframeLinecap = t.wireframeLinecap),
        (this.wireframeLinejoin = t.wireframeLinejoin),
        (this.fog = t.fog),
        this
      );
    }
  };
var pe = new D(),
  ar = new lt(),
  vu = 0,
  Ae = class {
    constructor(t, e, n = !1) {
      if (Array.isArray(t))
        throw new TypeError(
          "THREE.BufferAttribute: array should be a Typed Array.",
        );
      ((this.isBufferAttribute = !0),
        Object.defineProperty(this, "id", { value: vu++ }),
        (this.name = ""),
        (this.array = t),
        (this.itemSize = e),
        (this.count = t !== void 0 ? t.length / e : 0),
        (this.normalized = n),
        (this.usage = Ia),
        (this.updateRanges = []),
        (this.gpuType = hn),
        (this.version = 0));
    }
    onUploadCallback() {}
    set needsUpdate(t) {
      t === !0 && this.version++;
    }
    setUsage(t) {
      return ((this.usage = t), this);
    }
    addUpdateRange(t, e) {
      this.updateRanges.push({ start: t, count: e });
    }
    clearUpdateRanges() {
      this.updateRanges.length = 0;
    }
    copy(t) {
      return (
        (this.name = t.name),
        (this.array = new t.array.constructor(t.array)),
        (this.itemSize = t.itemSize),
        (this.count = t.count),
        (this.normalized = t.normalized),
        (this.usage = t.usage),
        (this.gpuType = t.gpuType),
        this
      );
    }
    copyAt(t, e, n) {
      ((t *= this.itemSize), (n *= e.itemSize));
      for (let s = 0, r = this.itemSize; s < r; s++)
        this.array[t + s] = e.array[n + s];
      return this;
    }
    copyArray(t) {
      return (this.array.set(t), this);
    }
    applyMatrix3(t) {
      if (this.itemSize === 2)
        for (let e = 0, n = this.count; e < n; e++)
          (ar.fromBufferAttribute(this, e),
            ar.applyMatrix3(t),
            this.setXY(e, ar.x, ar.y));
      else if (this.itemSize === 3)
        for (let e = 0, n = this.count; e < n; e++)
          (pe.fromBufferAttribute(this, e),
            pe.applyMatrix3(t),
            this.setXYZ(e, pe.x, pe.y, pe.z));
      return this;
    }
    applyMatrix4(t) {
      for (let e = 0, n = this.count; e < n; e++)
        (pe.fromBufferAttribute(this, e),
          pe.applyMatrix4(t),
          this.setXYZ(e, pe.x, pe.y, pe.z));
      return this;
    }
    applyNormalMatrix(t) {
      for (let e = 0, n = this.count; e < n; e++)
        (pe.fromBufferAttribute(this, e),
          pe.applyNormalMatrix(t),
          this.setXYZ(e, pe.x, pe.y, pe.z));
      return this;
    }
    transformDirection(t) {
      for (let e = 0, n = this.count; e < n; e++)
        (pe.fromBufferAttribute(this, e),
          pe.transformDirection(t),
          this.setXYZ(e, pe.x, pe.y, pe.z));
      return this;
    }
    set(t, e = 0) {
      return (this.array.set(t, e), this);
    }
    getComponent(t, e) {
      let n = this.array[t * this.itemSize + e];
      return (this.normalized && (n = Ci(n, this.array)), n);
    }
    setComponent(t, e, n) {
      return (
        this.normalized && (n = we(n, this.array)),
        (this.array[t * this.itemSize + e] = n),
        this
      );
    }
    getX(t) {
      let e = this.array[t * this.itemSize];
      return (this.normalized && (e = Ci(e, this.array)), e);
    }
    setX(t, e) {
      return (
        this.normalized && (e = we(e, this.array)),
        (this.array[t * this.itemSize] = e),
        this
      );
    }
    getY(t) {
      let e = this.array[t * this.itemSize + 1];
      return (this.normalized && (e = Ci(e, this.array)), e);
    }
    setY(t, e) {
      return (
        this.normalized && (e = we(e, this.array)),
        (this.array[t * this.itemSize + 1] = e),
        this
      );
    }
    getZ(t) {
      let e = this.array[t * this.itemSize + 2];
      return (this.normalized && (e = Ci(e, this.array)), e);
    }
    setZ(t, e) {
      return (
        this.normalized && (e = we(e, this.array)),
        (this.array[t * this.itemSize + 2] = e),
        this
      );
    }
    getW(t) {
      let e = this.array[t * this.itemSize + 3];
      return (this.normalized && (e = Ci(e, this.array)), e);
    }
    setW(t, e) {
      return (
        this.normalized && (e = we(e, this.array)),
        (this.array[t * this.itemSize + 3] = e),
        this
      );
    }
    setXY(t, e, n) {
      return (
        (t *= this.itemSize),
        this.normalized && ((e = we(e, this.array)), (n = we(n, this.array))),
        (this.array[t + 0] = e),
        (this.array[t + 1] = n),
        this
      );
    }
    setXYZ(t, e, n, s) {
      return (
        (t *= this.itemSize),
        this.normalized &&
          ((e = we(e, this.array)),
          (n = we(n, this.array)),
          (s = we(s, this.array))),
        (this.array[t + 0] = e),
        (this.array[t + 1] = n),
        (this.array[t + 2] = s),
        this
      );
    }
    setXYZW(t, e, n, s, r) {
      return (
        (t *= this.itemSize),
        this.normalized &&
          ((e = we(e, this.array)),
          (n = we(n, this.array)),
          (s = we(s, this.array)),
          (r = we(r, this.array))),
        (this.array[t + 0] = e),
        (this.array[t + 1] = n),
        (this.array[t + 2] = s),
        (this.array[t + 3] = r),
        this
      );
    }
    onUpload(t) {
      return ((this.onUploadCallback = t), this);
    }
    clone() {
      return new this.constructor(this.array, this.itemSize).copy(this);
    }
    toJSON() {
      let t = {
        itemSize: this.itemSize,
        type: this.array.constructor.name,
        array: Array.from(this.array),
        normalized: this.normalized,
      };
      return (
        this.name !== "" && (t.name = this.name),
        this.usage !== Ia && (t.usage = this.usage),
        t
      );
    }
  };
var ys = class extends Ae {
  constructor(t, e, n) {
    super(new Uint16Array(t), e, n);
  }
};
var vs = class extends Ae {
  constructor(t, e, n) {
    super(new Uint32Array(t), e, n);
  }
};
var de = class extends Ae {
    constructor(t, e, n) {
      super(new Float32Array(t), e, n);
    }
  },
  Mu = 0,
  Ge = new ue(),
  ya = new be(),
  wi = new D(),
  Be = new Nn(),
  os = new Nn(),
  xe = new D(),
  Le = class i extends on {
    constructor() {
      (super(),
        (this.isBufferGeometry = !0),
        Object.defineProperty(this, "id", { value: Mu++ }),
        (this.uuid = ci()),
        (this.name = ""),
        (this.type = "BufferGeometry"),
        (this.index = null),
        (this.indirect = null),
        (this.attributes = {}),
        (this.morphAttributes = {}),
        (this.morphTargetsRelative = !1),
        (this.groups = []),
        (this.boundingBox = null),
        (this.boundingSphere = null),
        (this.drawRange = { start: 0, count: 1 / 0 }),
        (this.userData = {}));
    }
    getIndex() {
      return this.index;
    }
    setIndex(t) {
      return (
        Array.isArray(t)
          ? (this.index = new (sl(t) ? vs : ys)(t, 1))
          : (this.index = t),
        this
      );
    }
    setIndirect(t) {
      return ((this.indirect = t), this);
    }
    getIndirect() {
      return this.indirect;
    }
    getAttribute(t) {
      return this.attributes[t];
    }
    setAttribute(t, e) {
      return ((this.attributes[t] = e), this);
    }
    deleteAttribute(t) {
      return (delete this.attributes[t], this);
    }
    hasAttribute(t) {
      return this.attributes[t] !== void 0;
    }
    addGroup(t, e, n = 0) {
      this.groups.push({ start: t, count: e, materialIndex: n });
    }
    clearGroups() {
      this.groups = [];
    }
    setDrawRange(t, e) {
      ((this.drawRange.start = t), (this.drawRange.count = e));
    }
    applyMatrix4(t) {
      let e = this.attributes.position;
      e !== void 0 && (e.applyMatrix4(t), (e.needsUpdate = !0));
      let n = this.attributes.normal;
      if (n !== void 0) {
        let r = new zt().getNormalMatrix(t);
        (n.applyNormalMatrix(r), (n.needsUpdate = !0));
      }
      let s = this.attributes.tangent;
      return (
        s !== void 0 && (s.transformDirection(t), (s.needsUpdate = !0)),
        this.boundingBox !== null && this.computeBoundingBox(),
        this.boundingSphere !== null && this.computeBoundingSphere(),
        this
      );
    }
    applyQuaternion(t) {
      return (Ge.makeRotationFromQuaternion(t), this.applyMatrix4(Ge), this);
    }
    rotateX(t) {
      return (Ge.makeRotationX(t), this.applyMatrix4(Ge), this);
    }
    rotateY(t) {
      return (Ge.makeRotationY(t), this.applyMatrix4(Ge), this);
    }
    rotateZ(t) {
      return (Ge.makeRotationZ(t), this.applyMatrix4(Ge), this);
    }
    translate(t, e, n) {
      return (Ge.makeTranslation(t, e, n), this.applyMatrix4(Ge), this);
    }
    scale(t, e, n) {
      return (Ge.makeScale(t, e, n), this.applyMatrix4(Ge), this);
    }
    lookAt(t) {
      return (
        ya.lookAt(t),
        ya.updateMatrix(),
        this.applyMatrix4(ya.matrix),
        this
      );
    }
    center() {
      return (
        this.computeBoundingBox(),
        this.boundingBox.getCenter(wi).negate(),
        this.translate(wi.x, wi.y, wi.z),
        this
      );
    }
    setFromPoints(t) {
      let e = this.getAttribute("position");
      if (e === void 0) {
        let n = [];
        for (let s = 0, r = t.length; s < r; s++) {
          let o = t[s];
          n.push(o.x, o.y, o.z || 0);
        }
        this.setAttribute("position", new de(n, 3));
      } else {
        let n = Math.min(t.length, e.count);
        for (let s = 0; s < n; s++) {
          let r = t[s];
          e.setXYZ(s, r.x, r.y, r.z || 0);
        }
        (t.length > e.count &&
          console.warn(
            "THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.",
          ),
          (e.needsUpdate = !0));
      }
      return this;
    }
    computeBoundingBox() {
      this.boundingBox === null && (this.boundingBox = new Nn());
      let t = this.attributes.position,
        e = this.morphAttributes.position;
      if (t && t.isGLBufferAttribute) {
        (console.error(
          "THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",
          this,
        ),
          this.boundingBox.set(
            new D(-1 / 0, -1 / 0, -1 / 0),
            new D(1 / 0, 1 / 0, 1 / 0),
          ));
        return;
      }
      if (t !== void 0) {
        if ((this.boundingBox.setFromBufferAttribute(t), e))
          for (let n = 0, s = e.length; n < s; n++) {
            let r = e[n];
            (Be.setFromBufferAttribute(r),
              this.morphTargetsRelative
                ? (xe.addVectors(this.boundingBox.min, Be.min),
                  this.boundingBox.expandByPoint(xe),
                  xe.addVectors(this.boundingBox.max, Be.max),
                  this.boundingBox.expandByPoint(xe))
                : (this.boundingBox.expandByPoint(Be.min),
                  this.boundingBox.expandByPoint(Be.max)));
          }
      } else this.boundingBox.makeEmpty();
      (isNaN(this.boundingBox.min.x) ||
        isNaN(this.boundingBox.min.y) ||
        isNaN(this.boundingBox.min.z)) &&
        console.error(
          'THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',
          this,
        );
    }
    computeBoundingSphere() {
      this.boundingSphere === null && (this.boundingSphere = new Ni());
      let t = this.attributes.position,
        e = this.morphAttributes.position;
      if (t && t.isGLBufferAttribute) {
        (console.error(
          "THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",
          this,
        ),
          this.boundingSphere.set(new D(), 1 / 0));
        return;
      }
      if (t) {
        let n = this.boundingSphere.center;
        if ((Be.setFromBufferAttribute(t), e))
          for (let r = 0, o = e.length; r < o; r++) {
            let a = e[r];
            (os.setFromBufferAttribute(a),
              this.morphTargetsRelative
                ? (xe.addVectors(Be.min, os.min),
                  Be.expandByPoint(xe),
                  xe.addVectors(Be.max, os.max),
                  Be.expandByPoint(xe))
                : (Be.expandByPoint(os.min), Be.expandByPoint(os.max)));
          }
        Be.getCenter(n);
        let s = 0;
        for (let r = 0, o = t.count; r < o; r++)
          (xe.fromBufferAttribute(t, r),
            (s = Math.max(s, n.distanceToSquared(xe))));
        if (e)
          for (let r = 0, o = e.length; r < o; r++) {
            let a = e[r],
              c = this.morphTargetsRelative;
            for (let l = 0, h = a.count; l < h; l++)
              (xe.fromBufferAttribute(a, l),
                c && (wi.fromBufferAttribute(t, l), xe.add(wi)),
                (s = Math.max(s, n.distanceToSquared(xe))));
          }
        ((this.boundingSphere.radius = Math.sqrt(s)),
          isNaN(this.boundingSphere.radius) &&
            console.error(
              'THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',
              this,
            ));
      }
    }
    computeTangents() {
      let t = this.index,
        e = this.attributes;
      if (
        t === null ||
        e.position === void 0 ||
        e.normal === void 0 ||
        e.uv === void 0
      ) {
        console.error(
          "THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)",
        );
        return;
      }
      let n = e.position,
        s = e.normal,
        r = e.uv;
      this.hasAttribute("tangent") === !1 &&
        this.setAttribute("tangent", new Ae(new Float32Array(4 * n.count), 4));
      let o = this.getAttribute("tangent"),
        a = [],
        c = [];
      for (let U = 0; U < n.count; U++) ((a[U] = new D()), (c[U] = new D()));
      let l = new D(),
        h = new D(),
        u = new D(),
        d = new lt(),
        f = new lt(),
        g = new lt(),
        y = new D(),
        m = new D();
      function p(U, b, v) {
        (l.fromBufferAttribute(n, U),
          h.fromBufferAttribute(n, b),
          u.fromBufferAttribute(n, v),
          d.fromBufferAttribute(r, U),
          f.fromBufferAttribute(r, b),
          g.fromBufferAttribute(r, v),
          h.sub(l),
          u.sub(l),
          f.sub(d),
          g.sub(d));
        let P = 1 / (f.x * g.y - g.x * f.y);
        isFinite(P) &&
          (y
            .copy(h)
            .multiplyScalar(g.y)
            .addScaledVector(u, -f.y)
            .multiplyScalar(P),
          m
            .copy(u)
            .multiplyScalar(f.x)
            .addScaledVector(h, -g.x)
            .multiplyScalar(P),
          a[U].add(y),
          a[b].add(y),
          a[v].add(y),
          c[U].add(m),
          c[b].add(m),
          c[v].add(m));
      }
      let A = this.groups;
      A.length === 0 && (A = [{ start: 0, count: t.count }]);
      for (let U = 0, b = A.length; U < b; ++U) {
        let v = A[U],
          P = v.start,
          V = v.count;
        for (let G = P, $ = P + V; G < $; G += 3)
          p(t.getX(G + 0), t.getX(G + 1), t.getX(G + 2));
      }
      let E = new D(),
        x = new D(),
        M = new D(),
        R = new D();
      function I(U) {
        (M.fromBufferAttribute(s, U), R.copy(M));
        let b = a[U];
        (E.copy(b),
          E.sub(M.multiplyScalar(M.dot(b))).normalize(),
          x.crossVectors(R, b));
        let P = x.dot(c[U]) < 0 ? -1 : 1;
        o.setXYZW(U, E.x, E.y, E.z, P);
      }
      for (let U = 0, b = A.length; U < b; ++U) {
        let v = A[U],
          P = v.start,
          V = v.count;
        for (let G = P, $ = P + V; G < $; G += 3)
          (I(t.getX(G + 0)), I(t.getX(G + 1)), I(t.getX(G + 2)));
      }
    }
    computeVertexNormals() {
      let t = this.index,
        e = this.getAttribute("position");
      if (e !== void 0) {
        let n = this.getAttribute("normal");
        if (n === void 0)
          ((n = new Ae(new Float32Array(e.count * 3), 3)),
            this.setAttribute("normal", n));
        else for (let d = 0, f = n.count; d < f; d++) n.setXYZ(d, 0, 0, 0);
        let s = new D(),
          r = new D(),
          o = new D(),
          a = new D(),
          c = new D(),
          l = new D(),
          h = new D(),
          u = new D();
        if (t)
          for (let d = 0, f = t.count; d < f; d += 3) {
            let g = t.getX(d + 0),
              y = t.getX(d + 1),
              m = t.getX(d + 2);
            (s.fromBufferAttribute(e, g),
              r.fromBufferAttribute(e, y),
              o.fromBufferAttribute(e, m),
              h.subVectors(o, r),
              u.subVectors(s, r),
              h.cross(u),
              a.fromBufferAttribute(n, g),
              c.fromBufferAttribute(n, y),
              l.fromBufferAttribute(n, m),
              a.add(h),
              c.add(h),
              l.add(h),
              n.setXYZ(g, a.x, a.y, a.z),
              n.setXYZ(y, c.x, c.y, c.z),
              n.setXYZ(m, l.x, l.y, l.z));
          }
        else
          for (let d = 0, f = e.count; d < f; d += 3)
            (s.fromBufferAttribute(e, d + 0),
              r.fromBufferAttribute(e, d + 1),
              o.fromBufferAttribute(e, d + 2),
              h.subVectors(o, r),
              u.subVectors(s, r),
              h.cross(u),
              n.setXYZ(d + 0, h.x, h.y, h.z),
              n.setXYZ(d + 1, h.x, h.y, h.z),
              n.setXYZ(d + 2, h.x, h.y, h.z));
        (this.normalizeNormals(), (n.needsUpdate = !0));
      }
    }
    normalizeNormals() {
      let t = this.attributes.normal;
      for (let e = 0, n = t.count; e < n; e++)
        (xe.fromBufferAttribute(t, e),
          xe.normalize(),
          t.setXYZ(e, xe.x, xe.y, xe.z));
    }
    toNonIndexed() {
      function t(a, c) {
        let l = a.array,
          h = a.itemSize,
          u = a.normalized,
          d = new l.constructor(c.length * h),
          f = 0,
          g = 0;
        for (let y = 0, m = c.length; y < m; y++) {
          a.isInterleavedBufferAttribute
            ? (f = c[y] * a.data.stride + a.offset)
            : (f = c[y] * h);
          for (let p = 0; p < h; p++) d[g++] = l[f++];
        }
        return new Ae(d, h, u);
      }
      if (this.index === null)
        return (
          console.warn(
            "THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.",
          ),
          this
        );
      let e = new i(),
        n = this.index.array,
        s = this.attributes;
      for (let a in s) {
        let c = s[a],
          l = t(c, n);
        e.setAttribute(a, l);
      }
      let r = this.morphAttributes;
      for (let a in r) {
        let c = [],
          l = r[a];
        for (let h = 0, u = l.length; h < u; h++) {
          let d = l[h],
            f = t(d, n);
          c.push(f);
        }
        e.morphAttributes[a] = c;
      }
      e.morphTargetsRelative = this.morphTargetsRelative;
      let o = this.groups;
      for (let a = 0, c = o.length; a < c; a++) {
        let l = o[a];
        e.addGroup(l.start, l.count, l.materialIndex);
      }
      return e;
    }
    toJSON() {
      let t = {
        metadata: {
          version: 4.7,
          type: "BufferGeometry",
          generator: "BufferGeometry.toJSON",
        },
      };
      if (
        ((t.uuid = this.uuid),
        (t.type = this.type),
        this.name !== "" && (t.name = this.name),
        Object.keys(this.userData).length > 0 && (t.userData = this.userData),
        this.parameters !== void 0)
      ) {
        let c = this.parameters;
        for (let l in c) c[l] !== void 0 && (t[l] = c[l]);
        return t;
      }
      t.data = { attributes: {} };
      let e = this.index;
      e !== null &&
        (t.data.index = {
          type: e.array.constructor.name,
          array: Array.prototype.slice.call(e.array),
        });
      let n = this.attributes;
      for (let c in n) {
        let l = n[c];
        t.data.attributes[c] = l.toJSON(t.data);
      }
      let s = {},
        r = !1;
      for (let c in this.morphAttributes) {
        let l = this.morphAttributes[c],
          h = [];
        for (let u = 0, d = l.length; u < d; u++) {
          let f = l[u];
          h.push(f.toJSON(t.data));
        }
        h.length > 0 && ((s[c] = h), (r = !0));
      }
      r &&
        ((t.data.morphAttributes = s),
        (t.data.morphTargetsRelative = this.morphTargetsRelative));
      let o = this.groups;
      o.length > 0 && (t.data.groups = JSON.parse(JSON.stringify(o)));
      let a = this.boundingSphere;
      return (a !== null && (t.data.boundingSphere = a.toJSON()), t);
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(t) {
      ((this.index = null),
        (this.attributes = {}),
        (this.morphAttributes = {}),
        (this.groups = []),
        (this.boundingBox = null),
        (this.boundingSphere = null));
      let e = {};
      this.name = t.name;
      let n = t.index;
      n !== null && this.setIndex(n.clone());
      let s = t.attributes;
      for (let l in s) {
        let h = s[l];
        this.setAttribute(l, h.clone(e));
      }
      let r = t.morphAttributes;
      for (let l in r) {
        let h = [],
          u = r[l];
        for (let d = 0, f = u.length; d < f; d++) h.push(u[d].clone(e));
        this.morphAttributes[l] = h;
      }
      this.morphTargetsRelative = t.morphTargetsRelative;
      let o = t.groups;
      for (let l = 0, h = o.length; l < h; l++) {
        let u = o[l];
        this.addGroup(u.start, u.count, u.materialIndex);
      }
      let a = t.boundingBox;
      a !== null && (this.boundingBox = a.clone());
      let c = t.boundingSphere;
      return (
        c !== null && (this.boundingSphere = c.clone()),
        (this.drawRange.start = t.drawRange.start),
        (this.drawRange.count = t.drawRange.count),
        (this.userData = t.userData),
        this
      );
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
  },
  Jl = new ue(),
  Zn = new Fi(),
  lr = new Ni(),
  $l = new D(),
  cr = new D(),
  hr = new D(),
  ur = new D(),
  va = new D(),
  dr = new D(),
  Kl = new D(),
  fr = new D(),
  ve = class extends be {
    constructor(t = new Le(), e = new xs()) {
      (super(),
        (this.isMesh = !0),
        (this.type = "Mesh"),
        (this.geometry = t),
        (this.material = e),
        (this.morphTargetDictionary = void 0),
        (this.morphTargetInfluences = void 0),
        (this.count = 1),
        this.updateMorphTargets());
    }
    copy(t, e) {
      return (
        super.copy(t, e),
        t.morphTargetInfluences !== void 0 &&
          (this.morphTargetInfluences = t.morphTargetInfluences.slice()),
        t.morphTargetDictionary !== void 0 &&
          (this.morphTargetDictionary = Object.assign(
            {},
            t.morphTargetDictionary,
          )),
        (this.material = Array.isArray(t.material)
          ? t.material.slice()
          : t.material),
        (this.geometry = t.geometry),
        this
      );
    }
    updateMorphTargets() {
      let e = this.geometry.morphAttributes,
        n = Object.keys(e);
      if (n.length > 0) {
        let s = e[n[0]];
        if (s !== void 0) {
          ((this.morphTargetInfluences = []),
            (this.morphTargetDictionary = {}));
          for (let r = 0, o = s.length; r < o; r++) {
            let a = s[r].name || String(r);
            (this.morphTargetInfluences.push(0),
              (this.morphTargetDictionary[a] = r));
          }
        }
      }
    }
    getVertexPosition(t, e) {
      let n = this.geometry,
        s = n.attributes.position,
        r = n.morphAttributes.position,
        o = n.morphTargetsRelative;
      e.fromBufferAttribute(s, t);
      let a = this.morphTargetInfluences;
      if (r && a) {
        dr.set(0, 0, 0);
        for (let c = 0, l = r.length; c < l; c++) {
          let h = a[c],
            u = r[c];
          h !== 0 &&
            (va.fromBufferAttribute(u, t),
            o ? dr.addScaledVector(va, h) : dr.addScaledVector(va.sub(e), h));
        }
        e.add(dr);
      }
      return e;
    }
    raycast(t, e) {
      let n = this.geometry,
        s = this.material,
        r = this.matrixWorld;
      s !== void 0 &&
        (n.boundingSphere === null && n.computeBoundingSphere(),
        lr.copy(n.boundingSphere),
        lr.applyMatrix4(r),
        Zn.copy(t.ray).recast(t.near),
        !(
          lr.containsPoint(Zn.origin) === !1 &&
          (Zn.intersectSphere(lr, $l) === null ||
            Zn.origin.distanceToSquared($l) > (t.far - t.near) ** 2)
        ) &&
          (Jl.copy(r).invert(),
          Zn.copy(t.ray).applyMatrix4(Jl),
          !(n.boundingBox !== null && Zn.intersectsBox(n.boundingBox) === !1) &&
            this._computeIntersections(t, e, Zn)));
    }
    _computeIntersections(t, e, n) {
      let s,
        r = this.geometry,
        o = this.material,
        a = r.index,
        c = r.attributes.position,
        l = r.attributes.uv,
        h = r.attributes.uv1,
        u = r.attributes.normal,
        d = r.groups,
        f = r.drawRange;
      if (a !== null)
        if (Array.isArray(o))
          for (let g = 0, y = d.length; g < y; g++) {
            let m = d[g],
              p = o[m.materialIndex],
              A = Math.max(m.start, f.start),
              E = Math.min(
                a.count,
                Math.min(m.start + m.count, f.start + f.count),
              );
            for (let x = A, M = E; x < M; x += 3) {
              let R = a.getX(x),
                I = a.getX(x + 1),
                U = a.getX(x + 2);
              ((s = pr(this, p, t, n, l, h, u, R, I, U)),
                s &&
                  ((s.faceIndex = Math.floor(x / 3)),
                  (s.face.materialIndex = m.materialIndex),
                  e.push(s)));
            }
          }
        else {
          let g = Math.max(0, f.start),
            y = Math.min(a.count, f.start + f.count);
          for (let m = g, p = y; m < p; m += 3) {
            let A = a.getX(m),
              E = a.getX(m + 1),
              x = a.getX(m + 2);
            ((s = pr(this, o, t, n, l, h, u, A, E, x)),
              s && ((s.faceIndex = Math.floor(m / 3)), e.push(s)));
          }
        }
      else if (c !== void 0)
        if (Array.isArray(o))
          for (let g = 0, y = d.length; g < y; g++) {
            let m = d[g],
              p = o[m.materialIndex],
              A = Math.max(m.start, f.start),
              E = Math.min(
                c.count,
                Math.min(m.start + m.count, f.start + f.count),
              );
            for (let x = A, M = E; x < M; x += 3) {
              let R = x,
                I = x + 1,
                U = x + 2;
              ((s = pr(this, p, t, n, l, h, u, R, I, U)),
                s &&
                  ((s.faceIndex = Math.floor(x / 3)),
                  (s.face.materialIndex = m.materialIndex),
                  e.push(s)));
            }
          }
        else {
          let g = Math.max(0, f.start),
            y = Math.min(c.count, f.start + f.count);
          for (let m = g, p = y; m < p; m += 3) {
            let A = m,
              E = m + 1,
              x = m + 2;
            ((s = pr(this, o, t, n, l, h, u, A, E, x)),
              s && ((s.faceIndex = Math.floor(m / 3)), e.push(s)));
          }
        }
    }
  };
function Su(i, t, e, n, s, r, o, a) {
  let c;
  if (
    (t.side === Re
      ? (c = n.intersectTriangle(o, r, s, !0, a))
      : (c = n.intersectTriangle(s, r, o, t.side === Mn, a)),
    c === null)
  )
    return null;
  (fr.copy(a), fr.applyMatrix4(i.matrixWorld));
  let l = e.ray.origin.distanceTo(fr);
  return l < e.near || l > e.far
    ? null
    : { distance: l, point: fr.clone(), object: i };
}
function pr(i, t, e, n, s, r, o, a, c, l) {
  (i.getVertexPosition(a, cr),
    i.getVertexPosition(c, hr),
    i.getVertexPosition(l, ur));
  let h = Su(i, t, e, n, cr, hr, ur, Kl);
  if (h) {
    let u = new D();
    (Dn.getBarycoord(Kl, cr, hr, ur, u),
      s && (h.uv = Dn.getInterpolatedAttribute(s, a, c, l, u, new lt())),
      r && (h.uv1 = Dn.getInterpolatedAttribute(r, a, c, l, u, new lt())),
      o &&
        ((h.normal = Dn.getInterpolatedAttribute(o, a, c, l, u, new D())),
        h.normal.dot(n.direction) > 0 && h.normal.multiplyScalar(-1)));
    let d = { a, b: c, c: l, normal: new D(), materialIndex: 0 };
    (Dn.getNormal(cr, hr, ur, d.normal), (h.face = d), (h.barycoord = u));
  }
  return h;
}
var Fn = class i extends Le {
  constructor(t = 1, e = 1, n = 1, s = 1, r = 1, o = 1) {
    (super(),
      (this.type = "BoxGeometry"),
      (this.parameters = {
        width: t,
        height: e,
        depth: n,
        widthSegments: s,
        heightSegments: r,
        depthSegments: o,
      }));
    let a = this;
    ((s = Math.floor(s)), (r = Math.floor(r)), (o = Math.floor(o)));
    let c = [],
      l = [],
      h = [],
      u = [],
      d = 0,
      f = 0;
    (g("z", "y", "x", -1, -1, n, e, t, o, r, 0),
      g("z", "y", "x", 1, -1, n, e, -t, o, r, 1),
      g("x", "z", "y", 1, 1, t, n, e, s, o, 2),
      g("x", "z", "y", 1, -1, t, n, -e, s, o, 3),
      g("x", "y", "z", 1, -1, t, e, n, s, r, 4),
      g("x", "y", "z", -1, -1, t, e, -n, s, r, 5),
      this.setIndex(c),
      this.setAttribute("position", new de(l, 3)),
      this.setAttribute("normal", new de(h, 3)),
      this.setAttribute("uv", new de(u, 2)));
    function g(y, m, p, A, E, x, M, R, I, U, b) {
      let v = x / I,
        P = M / U,
        V = x / 2,
        G = M / 2,
        $ = R / 2,
        Y = I + 1,
        q = U + 1,
        st = 0,
        Z = 0,
        ut = new D();
      for (let pt = 0; pt < q; pt++) {
        let vt = pt * P - G;
        for (let Ut = 0; Ut < Y; Ut++) {
          let kt = Ut * v - V;
          ((ut[y] = kt * A),
            (ut[m] = vt * E),
            (ut[p] = $),
            l.push(ut.x, ut.y, ut.z),
            (ut[y] = 0),
            (ut[m] = 0),
            (ut[p] = R > 0 ? 1 : -1),
            h.push(ut.x, ut.y, ut.z),
            u.push(Ut / I),
            u.push(1 - pt / U),
            (st += 1));
        }
      }
      for (let pt = 0; pt < U; pt++)
        for (let vt = 0; vt < I; vt++) {
          let Ut = d + vt + Y * pt,
            kt = d + vt + Y * (pt + 1),
            Zt = d + (vt + 1) + Y * (pt + 1),
            Yt = d + (vt + 1) + Y * pt;
          (c.push(Ut, kt, Yt), c.push(kt, Zt, Yt), (Z += 6));
        }
      (a.addGroup(f, Z, b), (f += Z), (d += st));
    }
  }
  copy(t) {
    return (
      super.copy(t),
      (this.parameters = Object.assign({}, t.parameters)),
      this
    );
  }
  static fromJSON(t) {
    return new i(
      t.width,
      t.height,
      t.depth,
      t.widthSegments,
      t.heightSegments,
      t.depthSegments,
    );
  }
};
function hi(i) {
  let t = {};
  for (let e in i) {
    t[e] = {};
    for (let n in i[e]) {
      let s = i[e][n];
      s &&
      (s.isColor ||
        s.isMatrix3 ||
        s.isMatrix4 ||
        s.isVector2 ||
        s.isVector3 ||
        s.isVector4 ||
        s.isTexture ||
        s.isQuaternion)
        ? s.isRenderTargetTexture
          ? (console.warn(
              "UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().",
            ),
            (t[e][n] = null))
          : (t[e][n] = s.clone())
        : Array.isArray(s)
          ? (t[e][n] = s.slice())
          : (t[e][n] = s);
    }
  }
  return t;
}
function Ee(i) {
  let t = {};
  for (let e = 0; e < i.length; e++) {
    let n = hi(i[e]);
    for (let s in n) t[s] = n[s];
  }
  return t;
}
function bu(i) {
  let t = [];
  for (let e = 0; e < i.length; e++) t.push(i[e].clone());
  return t;
}
function rl(i) {
  let t = i.getRenderTarget();
  return t === null
    ? i.outputColorSpace
    : t.isXRRenderTarget === !0
      ? t.texture.colorSpace
      : Jt.workingColorSpace;
}
var Zc = { clone: hi, merge: Ee },
  Eu = `void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,
  Tu = `void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,
  en = class extends Sn {
    constructor(t) {
      (super(),
        (this.isShaderMaterial = !0),
        (this.type = "ShaderMaterial"),
        (this.defines = {}),
        (this.uniforms = {}),
        (this.uniformsGroups = []),
        (this.vertexShader = Eu),
        (this.fragmentShader = Tu),
        (this.linewidth = 1),
        (this.wireframe = !1),
        (this.wireframeLinewidth = 1),
        (this.fog = !1),
        (this.lights = !1),
        (this.clipping = !1),
        (this.forceSinglePass = !0),
        (this.extensions = { clipCullDistance: !1, multiDraw: !1 }),
        (this.defaultAttributeValues = {
          color: [1, 1, 1],
          uv: [0, 0],
          uv1: [0, 0],
        }),
        (this.index0AttributeName = void 0),
        (this.uniformsNeedUpdate = !1),
        (this.glslVersion = null),
        t !== void 0 && this.setValues(t));
    }
    copy(t) {
      return (
        super.copy(t),
        (this.fragmentShader = t.fragmentShader),
        (this.vertexShader = t.vertexShader),
        (this.uniforms = hi(t.uniforms)),
        (this.uniformsGroups = bu(t.uniformsGroups)),
        (this.defines = Object.assign({}, t.defines)),
        (this.wireframe = t.wireframe),
        (this.wireframeLinewidth = t.wireframeLinewidth),
        (this.fog = t.fog),
        (this.lights = t.lights),
        (this.clipping = t.clipping),
        (this.extensions = Object.assign({}, t.extensions)),
        (this.glslVersion = t.glslVersion),
        this
      );
    }
    toJSON(t) {
      let e = super.toJSON(t);
      ((e.glslVersion = this.glslVersion), (e.uniforms = {}));
      for (let s in this.uniforms) {
        let o = this.uniforms[s].value;
        o && o.isTexture
          ? (e.uniforms[s] = { type: "t", value: o.toJSON(t).uuid })
          : o && o.isColor
            ? (e.uniforms[s] = { type: "c", value: o.getHex() })
            : o && o.isVector2
              ? (e.uniforms[s] = { type: "v2", value: o.toArray() })
              : o && o.isVector3
                ? (e.uniforms[s] = { type: "v3", value: o.toArray() })
                : o && o.isVector4
                  ? (e.uniforms[s] = { type: "v4", value: o.toArray() })
                  : o && o.isMatrix3
                    ? (e.uniforms[s] = { type: "m3", value: o.toArray() })
                    : o && o.isMatrix4
                      ? (e.uniforms[s] = { type: "m4", value: o.toArray() })
                      : (e.uniforms[s] = { value: o });
      }
      (Object.keys(this.defines).length > 0 && (e.defines = this.defines),
        (e.vertexShader = this.vertexShader),
        (e.fragmentShader = this.fragmentShader),
        (e.lights = this.lights),
        (e.clipping = this.clipping));
      let n = {};
      for (let s in this.extensions) this.extensions[s] === !0 && (n[s] = !0);
      return (Object.keys(n).length > 0 && (e.extensions = n), e);
    }
  },
  Ms = class extends be {
    constructor() {
      (super(),
        (this.isCamera = !0),
        (this.type = "Camera"),
        (this.matrixWorldInverse = new ue()),
        (this.projectionMatrix = new ue()),
        (this.projectionMatrixInverse = new ue()),
        (this.coordinateSystem = je),
        (this._reversedDepth = !1));
    }
    get reversedDepth() {
      return this._reversedDepth;
    }
    copy(t, e) {
      return (
        super.copy(t, e),
        this.matrixWorldInverse.copy(t.matrixWorldInverse),
        this.projectionMatrix.copy(t.projectionMatrix),
        this.projectionMatrixInverse.copy(t.projectionMatrixInverse),
        (this.coordinateSystem = t.coordinateSystem),
        this
      );
    }
    getWorldDirection(t) {
      return super.getWorldDirection(t).negate();
    }
    updateMatrixWorld(t) {
      (super.updateMatrixWorld(t),
        this.matrixWorldInverse.copy(this.matrixWorld).invert());
    }
    updateWorldMatrix(t, e) {
      (super.updateWorldMatrix(t, e),
        this.matrixWorldInverse.copy(this.matrixWorld).invert());
    }
    clone() {
      return new this.constructor().copy(this);
    }
  },
  Pn = new D(),
  jl = new lt(),
  Ql = new lt(),
  Ie = class extends Ms {
    constructor(t = 50, e = 1, n = 0.1, s = 2e3) {
      (super(),
        (this.isPerspectiveCamera = !0),
        (this.type = "PerspectiveCamera"),
        (this.fov = t),
        (this.zoom = 1),
        (this.near = n),
        (this.far = s),
        (this.focus = 10),
        (this.aspect = e),
        (this.view = null),
        (this.filmGauge = 35),
        (this.filmOffset = 0),
        this.updateProjectionMatrix());
    }
    copy(t, e) {
      return (
        super.copy(t, e),
        (this.fov = t.fov),
        (this.zoom = t.zoom),
        (this.near = t.near),
        (this.far = t.far),
        (this.focus = t.focus),
        (this.aspect = t.aspect),
        (this.view = t.view === null ? null : Object.assign({}, t.view)),
        (this.filmGauge = t.filmGauge),
        (this.filmOffset = t.filmOffset),
        this
      );
    }
    setFocalLength(t) {
      let e = (0.5 * this.getFilmHeight()) / t;
      ((this.fov = Di * 2 * Math.atan(e)), this.updateProjectionMatrix());
    }
    getFocalLength() {
      let t = Math.tan(ls * 0.5 * this.fov);
      return (0.5 * this.getFilmHeight()) / t;
    }
    getEffectiveFOV() {
      return Di * 2 * Math.atan(Math.tan(ls * 0.5 * this.fov) / this.zoom);
    }
    getFilmWidth() {
      return this.filmGauge * Math.min(this.aspect, 1);
    }
    getFilmHeight() {
      return this.filmGauge / Math.max(this.aspect, 1);
    }
    getViewBounds(t, e, n) {
      (Pn.set(-1, -1, 0.5).applyMatrix4(this.projectionMatrixInverse),
        e.set(Pn.x, Pn.y).multiplyScalar(-t / Pn.z),
        Pn.set(1, 1, 0.5).applyMatrix4(this.projectionMatrixInverse),
        n.set(Pn.x, Pn.y).multiplyScalar(-t / Pn.z));
    }
    getViewSize(t, e) {
      return (this.getViewBounds(t, jl, Ql), e.subVectors(Ql, jl));
    }
    setViewOffset(t, e, n, s, r, o) {
      ((this.aspect = t / e),
        this.view === null &&
          (this.view = {
            enabled: !0,
            fullWidth: 1,
            fullHeight: 1,
            offsetX: 0,
            offsetY: 0,
            width: 1,
            height: 1,
          }),
        (this.view.enabled = !0),
        (this.view.fullWidth = t),
        (this.view.fullHeight = e),
        (this.view.offsetX = n),
        (this.view.offsetY = s),
        (this.view.width = r),
        (this.view.height = o),
        this.updateProjectionMatrix());
    }
    clearViewOffset() {
      (this.view !== null && (this.view.enabled = !1),
        this.updateProjectionMatrix());
    }
    updateProjectionMatrix() {
      let t = this.near,
        e = (t * Math.tan(ls * 0.5 * this.fov)) / this.zoom,
        n = 2 * e,
        s = this.aspect * n,
        r = -0.5 * s,
        o = this.view;
      if (this.view !== null && this.view.enabled) {
        let c = o.fullWidth,
          l = o.fullHeight;
        ((r += (o.offsetX * s) / c),
          (e -= (o.offsetY * n) / l),
          (s *= o.width / c),
          (n *= o.height / l));
      }
      let a = this.filmOffset;
      (a !== 0 && (r += (t * a) / this.getFilmWidth()),
        this.projectionMatrix.makePerspective(
          r,
          r + s,
          e,
          e - n,
          t,
          this.far,
          this.coordinateSystem,
          this.reversedDepth,
        ),
        this.projectionMatrixInverse.copy(this.projectionMatrix).invert());
    }
    toJSON(t) {
      let e = super.toJSON(t);
      return (
        (e.object.fov = this.fov),
        (e.object.zoom = this.zoom),
        (e.object.near = this.near),
        (e.object.far = this.far),
        (e.object.focus = this.focus),
        (e.object.aspect = this.aspect),
        this.view !== null && (e.object.view = Object.assign({}, this.view)),
        (e.object.filmGauge = this.filmGauge),
        (e.object.filmOffset = this.filmOffset),
        e
      );
    }
  },
  Ai = -90,
  Ri = 1,
  Rr = class extends be {
    constructor(t, e, n) {
      (super(),
        (this.type = "CubeCamera"),
        (this.renderTarget = n),
        (this.coordinateSystem = null),
        (this.activeMipmapLevel = 0));
      let s = new Ie(Ai, Ri, t, e);
      ((s.layers = this.layers), this.add(s));
      let r = new Ie(Ai, Ri, t, e);
      ((r.layers = this.layers), this.add(r));
      let o = new Ie(Ai, Ri, t, e);
      ((o.layers = this.layers), this.add(o));
      let a = new Ie(Ai, Ri, t, e);
      ((a.layers = this.layers), this.add(a));
      let c = new Ie(Ai, Ri, t, e);
      ((c.layers = this.layers), this.add(c));
      let l = new Ie(Ai, Ri, t, e);
      ((l.layers = this.layers), this.add(l));
    }
    updateCoordinateSystem() {
      let t = this.coordinateSystem,
        e = this.children.concat(),
        [n, s, r, o, a, c] = e;
      for (let l of e) this.remove(l);
      if (t === je)
        (n.up.set(0, 1, 0),
          n.lookAt(1, 0, 0),
          s.up.set(0, 1, 0),
          s.lookAt(-1, 0, 0),
          r.up.set(0, 0, -1),
          r.lookAt(0, 1, 0),
          o.up.set(0, 0, 1),
          o.lookAt(0, -1, 0),
          a.up.set(0, 1, 0),
          a.lookAt(0, 0, 1),
          c.up.set(0, 1, 0),
          c.lookAt(0, 0, -1));
      else if (t === ps)
        (n.up.set(0, -1, 0),
          n.lookAt(-1, 0, 0),
          s.up.set(0, -1, 0),
          s.lookAt(1, 0, 0),
          r.up.set(0, 0, 1),
          r.lookAt(0, 1, 0),
          o.up.set(0, 0, -1),
          o.lookAt(0, -1, 0),
          a.up.set(0, -1, 0),
          a.lookAt(0, 0, 1),
          c.up.set(0, -1, 0),
          c.lookAt(0, 0, -1));
      else
        throw new Error(
          "THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: " +
            t,
        );
      for (let l of e) (this.add(l), l.updateMatrixWorld());
    }
    update(t, e) {
      this.parent === null && this.updateMatrixWorld();
      let { renderTarget: n, activeMipmapLevel: s } = this;
      this.coordinateSystem !== t.coordinateSystem &&
        ((this.coordinateSystem = t.coordinateSystem),
        this.updateCoordinateSystem());
      let [r, o, a, c, l, h] = this.children,
        u = t.getRenderTarget(),
        d = t.getActiveCubeFace(),
        f = t.getActiveMipmapLevel(),
        g = t.xr.enabled;
      t.xr.enabled = !1;
      let y = n.texture.generateMipmaps;
      ((n.texture.generateMipmaps = !1),
        t.setRenderTarget(n, 0, s),
        t.render(e, r),
        t.setRenderTarget(n, 1, s),
        t.render(e, o),
        t.setRenderTarget(n, 2, s),
        t.render(e, a),
        t.setRenderTarget(n, 3, s),
        t.render(e, c),
        t.setRenderTarget(n, 4, s),
        t.render(e, l),
        (n.texture.generateMipmaps = y),
        t.setRenderTarget(n, 5, s),
        t.render(e, h),
        t.setRenderTarget(u, d, f),
        (t.xr.enabled = g),
        (n.texture.needsPMREMUpdate = !0));
    }
  },
  Ss = class extends De {
    constructor(t = [], e = ai, n, s, r, o, a, c, l, h) {
      (super(t, e, n, s, r, o, a, c, l, h),
        (this.isCubeTexture = !0),
        (this.flipY = !1));
    }
    get images() {
      return this.image;
    }
    set images(t) {
      this.image = t;
    }
  },
  Cr = class extends an {
    constructor(t = 1, e = {}) {
      (super(t, t, e), (this.isWebGLCubeRenderTarget = !0));
      let n = { width: t, height: t, depth: 1 },
        s = [n, n, n, n, n, n];
      ((this.texture = new Ss(s)),
        this._setTextureOptions(e),
        (this.texture.isRenderTargetTexture = !0));
    }
    fromEquirectangularTexture(t, e) {
      ((this.texture.type = e.type),
        (this.texture.colorSpace = e.colorSpace),
        (this.texture.generateMipmaps = e.generateMipmaps),
        (this.texture.minFilter = e.minFilter),
        (this.texture.magFilter = e.magFilter));
      let n = {
          uniforms: { tEquirect: { value: null } },
          vertexShader: `

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,
          fragmentShader: `

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`,
        },
        s = new Fn(5, 5, 5),
        r = new en({
          name: "CubemapFromEquirect",
          uniforms: hi(n.uniforms),
          vertexShader: n.vertexShader,
          fragmentShader: n.fragmentShader,
          side: Re,
          blending: bn,
        });
      r.uniforms.tEquirect.value = e;
      let o = new ve(s, r),
        a = e.minFilter;
      return (
        e.minFilter === Hn && (e.minFilter = Qe),
        new Rr(1, 10, this).update(t, o),
        (e.minFilter = a),
        o.geometry.dispose(),
        o.material.dispose(),
        this
      );
    }
    clear(t, e = !0, n = !0, s = !0) {
      let r = t.getRenderTarget();
      for (let o = 0; o < 6; o++)
        (t.setRenderTarget(this, o), t.clear(e, n, s));
      t.setRenderTarget(r);
    }
  },
  Pe = class extends be {
    constructor() {
      (super(), (this.isGroup = !0), (this.type = "Group"));
    }
  },
  wu = { type: "move" },
  Oi = class {
    constructor() {
      ((this._targetRay = null), (this._grip = null), (this._hand = null));
    }
    getHandSpace() {
      return (
        this._hand === null &&
          ((this._hand = new Pe()),
          (this._hand.matrixAutoUpdate = !1),
          (this._hand.visible = !1),
          (this._hand.joints = {}),
          (this._hand.inputState = { pinching: !1 })),
        this._hand
      );
    }
    getTargetRaySpace() {
      return (
        this._targetRay === null &&
          ((this._targetRay = new Pe()),
          (this._targetRay.matrixAutoUpdate = !1),
          (this._targetRay.visible = !1),
          (this._targetRay.hasLinearVelocity = !1),
          (this._targetRay.linearVelocity = new D()),
          (this._targetRay.hasAngularVelocity = !1),
          (this._targetRay.angularVelocity = new D())),
        this._targetRay
      );
    }
    getGripSpace() {
      return (
        this._grip === null &&
          ((this._grip = new Pe()),
          (this._grip.matrixAutoUpdate = !1),
          (this._grip.visible = !1),
          (this._grip.hasLinearVelocity = !1),
          (this._grip.linearVelocity = new D()),
          (this._grip.hasAngularVelocity = !1),
          (this._grip.angularVelocity = new D())),
        this._grip
      );
    }
    dispatchEvent(t) {
      return (
        this._targetRay !== null && this._targetRay.dispatchEvent(t),
        this._grip !== null && this._grip.dispatchEvent(t),
        this._hand !== null && this._hand.dispatchEvent(t),
        this
      );
    }
    connect(t) {
      if (t && t.hand) {
        let e = this._hand;
        if (e) for (let n of t.hand.values()) this._getHandJoint(e, n);
      }
      return (this.dispatchEvent({ type: "connected", data: t }), this);
    }
    disconnect(t) {
      return (
        this.dispatchEvent({ type: "disconnected", data: t }),
        this._targetRay !== null && (this._targetRay.visible = !1),
        this._grip !== null && (this._grip.visible = !1),
        this._hand !== null && (this._hand.visible = !1),
        this
      );
    }
    update(t, e, n) {
      let s = null,
        r = null,
        o = null,
        a = this._targetRay,
        c = this._grip,
        l = this._hand;
      if (t && e.session.visibilityState !== "visible-blurred") {
        if (l && t.hand) {
          o = !0;
          for (let y of t.hand.values()) {
            let m = e.getJointPose(y, n),
              p = this._getHandJoint(l, y);
            (m !== null &&
              (p.matrix.fromArray(m.transform.matrix),
              p.matrix.decompose(p.position, p.rotation, p.scale),
              (p.matrixWorldNeedsUpdate = !0),
              (p.jointRadius = m.radius)),
              (p.visible = m !== null));
          }
          let h = l.joints["index-finger-tip"],
            u = l.joints["thumb-tip"],
            d = h.position.distanceTo(u.position),
            f = 0.02,
            g = 0.005;
          l.inputState.pinching && d > f + g
            ? ((l.inputState.pinching = !1),
              this.dispatchEvent({
                type: "pinchend",
                handedness: t.handedness,
                target: this,
              }))
            : !l.inputState.pinching &&
              d <= f - g &&
              ((l.inputState.pinching = !0),
              this.dispatchEvent({
                type: "pinchstart",
                handedness: t.handedness,
                target: this,
              }));
        } else
          c !== null &&
            t.gripSpace &&
            ((r = e.getPose(t.gripSpace, n)),
            r !== null &&
              (c.matrix.fromArray(r.transform.matrix),
              c.matrix.decompose(c.position, c.rotation, c.scale),
              (c.matrixWorldNeedsUpdate = !0),
              r.linearVelocity
                ? ((c.hasLinearVelocity = !0),
                  c.linearVelocity.copy(r.linearVelocity))
                : (c.hasLinearVelocity = !1),
              r.angularVelocity
                ? ((c.hasAngularVelocity = !0),
                  c.angularVelocity.copy(r.angularVelocity))
                : (c.hasAngularVelocity = !1)));
        a !== null &&
          ((s = e.getPose(t.targetRaySpace, n)),
          s === null && r !== null && (s = r),
          s !== null &&
            (a.matrix.fromArray(s.transform.matrix),
            a.matrix.decompose(a.position, a.rotation, a.scale),
            (a.matrixWorldNeedsUpdate = !0),
            s.linearVelocity
              ? ((a.hasLinearVelocity = !0),
                a.linearVelocity.copy(s.linearVelocity))
              : (a.hasLinearVelocity = !1),
            s.angularVelocity
              ? ((a.hasAngularVelocity = !0),
                a.angularVelocity.copy(s.angularVelocity))
              : (a.hasAngularVelocity = !1),
            this.dispatchEvent(wu)));
      }
      return (
        a !== null && (a.visible = s !== null),
        c !== null && (c.visible = r !== null),
        l !== null && (l.visible = o !== null),
        this
      );
    }
    _getHandJoint(t, e) {
      if (t.joints[e.jointName] === void 0) {
        let n = new Pe();
        ((n.matrixAutoUpdate = !1),
          (n.visible = !1),
          (t.joints[e.jointName] = n),
          t.add(n));
      }
      return t.joints[e.jointName];
    }
  };
var bs = class extends be {
  constructor() {
    (super(),
      (this.isScene = !0),
      (this.type = "Scene"),
      (this.background = null),
      (this.environment = null),
      (this.fog = null),
      (this.backgroundBlurriness = 0),
      (this.backgroundIntensity = 1),
      (this.backgroundRotation = new tn()),
      (this.environmentIntensity = 1),
      (this.environmentRotation = new tn()),
      (this.overrideMaterial = null),
      typeof __THREE_DEVTOOLS__ < "u" &&
        __THREE_DEVTOOLS__.dispatchEvent(
          new CustomEvent("observe", { detail: this }),
        ));
  }
  copy(t, e) {
    return (
      super.copy(t, e),
      t.background !== null && (this.background = t.background.clone()),
      t.environment !== null && (this.environment = t.environment.clone()),
      t.fog !== null && (this.fog = t.fog.clone()),
      (this.backgroundBlurriness = t.backgroundBlurriness),
      (this.backgroundIntensity = t.backgroundIntensity),
      this.backgroundRotation.copy(t.backgroundRotation),
      (this.environmentIntensity = t.environmentIntensity),
      this.environmentRotation.copy(t.environmentRotation),
      t.overrideMaterial !== null &&
        (this.overrideMaterial = t.overrideMaterial.clone()),
      (this.matrixAutoUpdate = t.matrixAutoUpdate),
      this
    );
  }
  toJSON(t) {
    let e = super.toJSON(t);
    return (
      this.fog !== null && (e.object.fog = this.fog.toJSON()),
      this.backgroundBlurriness > 0 &&
        (e.object.backgroundBlurriness = this.backgroundBlurriness),
      this.backgroundIntensity !== 1 &&
        (e.object.backgroundIntensity = this.backgroundIntensity),
      (e.object.backgroundRotation = this.backgroundRotation.toArray()),
      this.environmentIntensity !== 1 &&
        (e.object.environmentIntensity = this.environmentIntensity),
      (e.object.environmentRotation = this.environmentRotation.toArray()),
      e
    );
  }
};
var Ma = new D(),
  Au = new D(),
  Ru = new zt(),
  We = class {
    constructor(t = new D(1, 0, 0), e = 0) {
      ((this.isPlane = !0), (this.normal = t), (this.constant = e));
    }
    set(t, e) {
      return (this.normal.copy(t), (this.constant = e), this);
    }
    setComponents(t, e, n, s) {
      return (this.normal.set(t, e, n), (this.constant = s), this);
    }
    setFromNormalAndCoplanarPoint(t, e) {
      return (this.normal.copy(t), (this.constant = -e.dot(this.normal)), this);
    }
    setFromCoplanarPoints(t, e, n) {
      let s = Ma.subVectors(n, e).cross(Au.subVectors(t, e)).normalize();
      return (this.setFromNormalAndCoplanarPoint(s, t), this);
    }
    copy(t) {
      return (this.normal.copy(t.normal), (this.constant = t.constant), this);
    }
    normalize() {
      let t = 1 / this.normal.length();
      return (this.normal.multiplyScalar(t), (this.constant *= t), this);
    }
    negate() {
      return ((this.constant *= -1), this.normal.negate(), this);
    }
    distanceToPoint(t) {
      return this.normal.dot(t) + this.constant;
    }
    distanceToSphere(t) {
      return this.distanceToPoint(t.center) - t.radius;
    }
    projectPoint(t, e) {
      return e.copy(t).addScaledVector(this.normal, -this.distanceToPoint(t));
    }
    intersectLine(t, e) {
      let n = t.delta(Ma),
        s = this.normal.dot(n);
      if (s === 0)
        return this.distanceToPoint(t.start) === 0 ? e.copy(t.start) : null;
      let r = -(t.start.dot(this.normal) + this.constant) / s;
      return r < 0 || r > 1 ? null : e.copy(t.start).addScaledVector(n, r);
    }
    intersectsLine(t) {
      let e = this.distanceToPoint(t.start),
        n = this.distanceToPoint(t.end);
      return (e < 0 && n > 0) || (n < 0 && e > 0);
    }
    intersectsBox(t) {
      return t.intersectsPlane(this);
    }
    intersectsSphere(t) {
      return t.intersectsPlane(this);
    }
    coplanarPoint(t) {
      return t.copy(this.normal).multiplyScalar(-this.constant);
    }
    applyMatrix4(t, e) {
      let n = e || Ru.getNormalMatrix(t),
        s = this.coplanarPoint(Ma).applyMatrix4(t),
        r = this.normal.applyMatrix3(n).normalize();
      return ((this.constant = -s.dot(r)), this);
    }
    translate(t) {
      return ((this.constant -= t.dot(this.normal)), this);
    }
    equals(t) {
      return t.normal.equals(this.normal) && t.constant === this.constant;
    }
    clone() {
      return new this.constructor().copy(this);
    }
  },
  Jn = new Ni(),
  Cu = new lt(0.5, 0.5),
  mr = new D(),
  Bi = class {
    constructor(
      t = new We(),
      e = new We(),
      n = new We(),
      s = new We(),
      r = new We(),
      o = new We(),
    ) {
      this.planes = [t, e, n, s, r, o];
    }
    set(t, e, n, s, r, o) {
      let a = this.planes;
      return (
        a[0].copy(t),
        a[1].copy(e),
        a[2].copy(n),
        a[3].copy(s),
        a[4].copy(r),
        a[5].copy(o),
        this
      );
    }
    copy(t) {
      let e = this.planes;
      for (let n = 0; n < 6; n++) e[n].copy(t.planes[n]);
      return this;
    }
    setFromProjectionMatrix(t, e = je, n = !1) {
      let s = this.planes,
        r = t.elements,
        o = r[0],
        a = r[1],
        c = r[2],
        l = r[3],
        h = r[4],
        u = r[5],
        d = r[6],
        f = r[7],
        g = r[8],
        y = r[9],
        m = r[10],
        p = r[11],
        A = r[12],
        E = r[13],
        x = r[14],
        M = r[15];
      if (
        (s[0].setComponents(l - o, f - h, p - g, M - A).normalize(),
        s[1].setComponents(l + o, f + h, p + g, M + A).normalize(),
        s[2].setComponents(l + a, f + u, p + y, M + E).normalize(),
        s[3].setComponents(l - a, f - u, p - y, M - E).normalize(),
        n)
      )
        (s[4].setComponents(c, d, m, x).normalize(),
          s[5].setComponents(l - c, f - d, p - m, M - x).normalize());
      else if (
        (s[4].setComponents(l - c, f - d, p - m, M - x).normalize(), e === je)
      )
        s[5].setComponents(l + c, f + d, p + m, M + x).normalize();
      else if (e === ps) s[5].setComponents(c, d, m, x).normalize();
      else
        throw new Error(
          "THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: " +
            e,
        );
      return this;
    }
    intersectsObject(t) {
      if (t.boundingSphere !== void 0)
        (t.boundingSphere === null && t.computeBoundingSphere(),
          Jn.copy(t.boundingSphere).applyMatrix4(t.matrixWorld));
      else {
        let e = t.geometry;
        (e.boundingSphere === null && e.computeBoundingSphere(),
          Jn.copy(e.boundingSphere).applyMatrix4(t.matrixWorld));
      }
      return this.intersectsSphere(Jn);
    }
    intersectsSprite(t) {
      Jn.center.set(0, 0, 0);
      let e = Cu.distanceTo(t.center);
      return (
        (Jn.radius = 0.7071067811865476 + e),
        Jn.applyMatrix4(t.matrixWorld),
        this.intersectsSphere(Jn)
      );
    }
    intersectsSphere(t) {
      let e = this.planes,
        n = t.center,
        s = -t.radius;
      for (let r = 0; r < 6; r++) if (e[r].distanceToPoint(n) < s) return !1;
      return !0;
    }
    intersectsBox(t) {
      let e = this.planes;
      for (let n = 0; n < 6; n++) {
        let s = e[n];
        if (
          ((mr.x = s.normal.x > 0 ? t.max.x : t.min.x),
          (mr.y = s.normal.y > 0 ? t.max.y : t.min.y),
          (mr.z = s.normal.z > 0 ? t.max.z : t.min.z),
          s.distanceToPoint(mr) < 0)
        )
          return !1;
      }
      return !0;
    }
    containsPoint(t) {
      let e = this.planes;
      for (let n = 0; n < 6; n++) if (e[n].distanceToPoint(t) < 0) return !1;
      return !0;
    }
    clone() {
      return new this.constructor().copy(this);
    }
  };
var Es = class extends De {
    constructor(t, e, n, s, r, o, a, c, l) {
      (super(t, e, n, s, r, o, a, c, l),
        (this.isCanvasTexture = !0),
        (this.needsUpdate = !0));
    }
  },
  Ts = class extends De {
    constructor(t, e, n = Gn, s, r, o, a = Xe, c = Xe, l, h = Pi, u = 1) {
      if (h !== Pi && h !== Ji)
        throw new Error(
          "DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat",
        );
      let d = { width: t, height: e, depth: u };
      (super(d, s, r, o, a, c, h, n, l),
        (this.isDepthTexture = !0),
        (this.flipY = !1),
        (this.generateMipmaps = !1),
        (this.compareFunction = null));
    }
    copy(t) {
      return (
        super.copy(t),
        (this.source = new Ui(Object.assign({}, t.image))),
        (this.compareFunction = t.compareFunction),
        this
      );
    }
    toJSON(t) {
      let e = super.toJSON(t);
      return (
        this.compareFunction !== null &&
          (e.compareFunction = this.compareFunction),
        e
      );
    }
  },
  ws = class extends De {
    constructor(t = null) {
      (super(), (this.sourceTexture = t), (this.isExternalTexture = !0));
    }
    copy(t) {
      return (super.copy(t), (this.sourceTexture = t.sourceTexture), this);
    }
  };
var As = class i extends Le {
  constructor(
    t = 1,
    e = 1,
    n = 1,
    s = 32,
    r = 1,
    o = !1,
    a = 0,
    c = Math.PI * 2,
  ) {
    (super(),
      (this.type = "CylinderGeometry"),
      (this.parameters = {
        radiusTop: t,
        radiusBottom: e,
        height: n,
        radialSegments: s,
        heightSegments: r,
        openEnded: o,
        thetaStart: a,
        thetaLength: c,
      }));
    let l = this;
    ((s = Math.floor(s)), (r = Math.floor(r)));
    let h = [],
      u = [],
      d = [],
      f = [],
      g = 0,
      y = [],
      m = n / 2,
      p = 0;
    (A(),
      o === !1 && (t > 0 && E(!0), e > 0 && E(!1)),
      this.setIndex(h),
      this.setAttribute("position", new de(u, 3)),
      this.setAttribute("normal", new de(d, 3)),
      this.setAttribute("uv", new de(f, 2)));
    function A() {
      let x = new D(),
        M = new D(),
        R = 0,
        I = (e - t) / n;
      for (let U = 0; U <= r; U++) {
        let b = [],
          v = U / r,
          P = v * (e - t) + t;
        for (let V = 0; V <= s; V++) {
          let G = V / s,
            $ = G * c + a,
            Y = Math.sin($),
            q = Math.cos($);
          ((M.x = P * Y),
            (M.y = -v * n + m),
            (M.z = P * q),
            u.push(M.x, M.y, M.z),
            x.set(Y, I, q).normalize(),
            d.push(x.x, x.y, x.z),
            f.push(G, 1 - v),
            b.push(g++));
        }
        y.push(b);
      }
      for (let U = 0; U < s; U++)
        for (let b = 0; b < r; b++) {
          let v = y[b][U],
            P = y[b + 1][U],
            V = y[b + 1][U + 1],
            G = y[b][U + 1];
          ((t > 0 || b !== 0) && (h.push(v, P, G), (R += 3)),
            (e > 0 || b !== r - 1) && (h.push(P, V, G), (R += 3)));
        }
      (l.addGroup(p, R, 0), (p += R));
    }
    function E(x) {
      let M = g,
        R = new lt(),
        I = new D(),
        U = 0,
        b = x === !0 ? t : e,
        v = x === !0 ? 1 : -1;
      for (let V = 1; V <= s; V++)
        (u.push(0, m * v, 0), d.push(0, v, 0), f.push(0.5, 0.5), g++);
      let P = g;
      for (let V = 0; V <= s; V++) {
        let $ = (V / s) * c + a,
          Y = Math.cos($),
          q = Math.sin($);
        ((I.x = b * q),
          (I.y = m * v),
          (I.z = b * Y),
          u.push(I.x, I.y, I.z),
          d.push(0, v, 0),
          (R.x = Y * 0.5 + 0.5),
          (R.y = q * 0.5 * v + 0.5),
          f.push(R.x, R.y),
          g++);
      }
      for (let V = 0; V < s; V++) {
        let G = M + V,
          $ = P + V;
        (x === !0 ? h.push($, $ + 1, G) : h.push($ + 1, $, G), (U += 3));
      }
      (l.addGroup(p, U, x === !0 ? 1 : 2), (p += U));
    }
  }
  copy(t) {
    return (
      super.copy(t),
      (this.parameters = Object.assign({}, t.parameters)),
      this
    );
  }
  static fromJSON(t) {
    return new i(
      t.radiusTop,
      t.radiusBottom,
      t.height,
      t.radialSegments,
      t.heightSegments,
      t.openEnded,
      t.thetaStart,
      t.thetaLength,
    );
  }
};
var Ir = class i extends Le {
  constructor(t = [], e = [], n = 1, s = 0) {
    (super(),
      (this.type = "PolyhedronGeometry"),
      (this.parameters = { vertices: t, indices: e, radius: n, detail: s }));
    let r = [],
      o = [];
    (a(s),
      l(n),
      h(),
      this.setAttribute("position", new de(r, 3)),
      this.setAttribute("normal", new de(r.slice(), 3)),
      this.setAttribute("uv", new de(o, 2)),
      s === 0 ? this.computeVertexNormals() : this.normalizeNormals());
    function a(A) {
      let E = new D(),
        x = new D(),
        M = new D();
      for (let R = 0; R < e.length; R += 3)
        (f(e[R + 0], E), f(e[R + 1], x), f(e[R + 2], M), c(E, x, M, A));
    }
    function c(A, E, x, M) {
      let R = M + 1,
        I = [];
      for (let U = 0; U <= R; U++) {
        I[U] = [];
        let b = A.clone().lerp(x, U / R),
          v = E.clone().lerp(x, U / R),
          P = R - U;
        for (let V = 0; V <= P; V++)
          V === 0 && U === R
            ? (I[U][V] = b)
            : (I[U][V] = b.clone().lerp(v, V / P));
      }
      for (let U = 0; U < R; U++)
        for (let b = 0; b < 2 * (R - U) - 1; b++) {
          let v = Math.floor(b / 2);
          b % 2 === 0
            ? (d(I[U][v + 1]), d(I[U + 1][v]), d(I[U][v]))
            : (d(I[U][v + 1]), d(I[U + 1][v + 1]), d(I[U + 1][v]));
        }
    }
    function l(A) {
      let E = new D();
      for (let x = 0; x < r.length; x += 3)
        ((E.x = r[x + 0]),
          (E.y = r[x + 1]),
          (E.z = r[x + 2]),
          E.normalize().multiplyScalar(A),
          (r[x + 0] = E.x),
          (r[x + 1] = E.y),
          (r[x + 2] = E.z));
    }
    function h() {
      let A = new D();
      for (let E = 0; E < r.length; E += 3) {
        ((A.x = r[E + 0]), (A.y = r[E + 1]), (A.z = r[E + 2]));
        let x = m(A) / 2 / Math.PI + 0.5,
          M = p(A) / Math.PI + 0.5;
        o.push(x, 1 - M);
      }
      (g(), u());
    }
    function u() {
      for (let A = 0; A < o.length; A += 6) {
        let E = o[A + 0],
          x = o[A + 2],
          M = o[A + 4],
          R = Math.max(E, x, M),
          I = Math.min(E, x, M);
        R > 0.9 &&
          I < 0.1 &&
          (E < 0.2 && (o[A + 0] += 1),
          x < 0.2 && (o[A + 2] += 1),
          M < 0.2 && (o[A + 4] += 1));
      }
    }
    function d(A) {
      r.push(A.x, A.y, A.z);
    }
    function f(A, E) {
      let x = A * 3;
      ((E.x = t[x + 0]), (E.y = t[x + 1]), (E.z = t[x + 2]));
    }
    function g() {
      let A = new D(),
        E = new D(),
        x = new D(),
        M = new D(),
        R = new lt(),
        I = new lt(),
        U = new lt();
      for (let b = 0, v = 0; b < r.length; b += 9, v += 6) {
        (A.set(r[b + 0], r[b + 1], r[b + 2]),
          E.set(r[b + 3], r[b + 4], r[b + 5]),
          x.set(r[b + 6], r[b + 7], r[b + 8]),
          R.set(o[v + 0], o[v + 1]),
          I.set(o[v + 2], o[v + 3]),
          U.set(o[v + 4], o[v + 5]),
          M.copy(A).add(E).add(x).divideScalar(3));
        let P = m(M);
        (y(R, v + 0, A, P), y(I, v + 2, E, P), y(U, v + 4, x, P));
      }
    }
    function y(A, E, x, M) {
      (M < 0 && A.x === 1 && (o[E] = A.x - 1),
        x.x === 0 && x.z === 0 && (o[E] = M / 2 / Math.PI + 0.5));
    }
    function m(A) {
      return Math.atan2(A.z, -A.x);
    }
    function p(A) {
      return Math.atan2(-A.y, Math.sqrt(A.x * A.x + A.z * A.z));
    }
  }
  copy(t) {
    return (
      super.copy(t),
      (this.parameters = Object.assign({}, t.parameters)),
      this
    );
  }
  static fromJSON(t) {
    return new i(t.vertices, t.indices, t.radius, t.details);
  }
};
var ze = class {
    constructor() {
      ((this.type = "Curve"),
        (this.arcLengthDivisions = 200),
        (this.needsUpdate = !1),
        (this.cacheArcLengths = null));
    }
    getPoint() {
      console.warn("THREE.Curve: .getPoint() not implemented.");
    }
    getPointAt(t, e) {
      let n = this.getUtoTmapping(t);
      return this.getPoint(n, e);
    }
    getPoints(t = 5) {
      let e = [];
      for (let n = 0; n <= t; n++) e.push(this.getPoint(n / t));
      return e;
    }
    getSpacedPoints(t = 5) {
      let e = [];
      for (let n = 0; n <= t; n++) e.push(this.getPointAt(n / t));
      return e;
    }
    getLength() {
      let t = this.getLengths();
      return t[t.length - 1];
    }
    getLengths(t = this.arcLengthDivisions) {
      if (
        this.cacheArcLengths &&
        this.cacheArcLengths.length === t + 1 &&
        !this.needsUpdate
      )
        return this.cacheArcLengths;
      this.needsUpdate = !1;
      let e = [],
        n,
        s = this.getPoint(0),
        r = 0;
      e.push(0);
      for (let o = 1; o <= t; o++)
        ((n = this.getPoint(o / t)),
          (r += n.distanceTo(s)),
          e.push(r),
          (s = n));
      return ((this.cacheArcLengths = e), e);
    }
    updateArcLengths() {
      ((this.needsUpdate = !0), this.getLengths());
    }
    getUtoTmapping(t, e = null) {
      let n = this.getLengths(),
        s = 0,
        r = n.length,
        o;
      e ? (o = e) : (o = t * n[r - 1]);
      let a = 0,
        c = r - 1,
        l;
      for (; a <= c; )
        if (((s = Math.floor(a + (c - a) / 2)), (l = n[s] - o), l < 0))
          a = s + 1;
        else if (l > 0) c = s - 1;
        else {
          c = s;
          break;
        }
      if (((s = c), n[s] === o)) return s / (r - 1);
      let h = n[s],
        d = n[s + 1] - h,
        f = (o - h) / d;
      return (s + f) / (r - 1);
    }
    getTangent(t, e) {
      let s = t - 1e-4,
        r = t + 1e-4;
      (s < 0 && (s = 0), r > 1 && (r = 1));
      let o = this.getPoint(s),
        a = this.getPoint(r),
        c = e || (o.isVector2 ? new lt() : new D());
      return (c.copy(a).sub(o).normalize(), c);
    }
    getTangentAt(t, e) {
      let n = this.getUtoTmapping(t);
      return this.getTangent(n, e);
    }
    computeFrenetFrames(t, e = !1) {
      let n = new D(),
        s = [],
        r = [],
        o = [],
        a = new D(),
        c = new ue();
      for (let f = 0; f <= t; f++) {
        let g = f / t;
        s[f] = this.getTangentAt(g, new D());
      }
      ((r[0] = new D()), (o[0] = new D()));
      let l = Number.MAX_VALUE,
        h = Math.abs(s[0].x),
        u = Math.abs(s[0].y),
        d = Math.abs(s[0].z);
      (h <= l && ((l = h), n.set(1, 0, 0)),
        u <= l && ((l = u), n.set(0, 1, 0)),
        d <= l && n.set(0, 0, 1),
        a.crossVectors(s[0], n).normalize(),
        r[0].crossVectors(s[0], a),
        o[0].crossVectors(s[0], r[0]));
      for (let f = 1; f <= t; f++) {
        if (
          ((r[f] = r[f - 1].clone()),
          (o[f] = o[f - 1].clone()),
          a.crossVectors(s[f - 1], s[f]),
          a.length() > Number.EPSILON)
        ) {
          a.normalize();
          let g = Math.acos(Ht(s[f - 1].dot(s[f]), -1, 1));
          r[f].applyMatrix4(c.makeRotationAxis(a, g));
        }
        o[f].crossVectors(s[f], r[f]);
      }
      if (e === !0) {
        let f = Math.acos(Ht(r[0].dot(r[t]), -1, 1));
        ((f /= t), s[0].dot(a.crossVectors(r[0], r[t])) > 0 && (f = -f));
        for (let g = 1; g <= t; g++)
          (r[g].applyMatrix4(c.makeRotationAxis(s[g], f * g)),
            o[g].crossVectors(s[g], r[g]));
      }
      return { tangents: s, normals: r, binormals: o };
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(t) {
      return ((this.arcLengthDivisions = t.arcLengthDivisions), this);
    }
    toJSON() {
      let t = {
        metadata: { version: 4.7, type: "Curve", generator: "Curve.toJSON" },
      };
      return (
        (t.arcLengthDivisions = this.arcLengthDivisions),
        (t.type = this.type),
        t
      );
    }
    fromJSON(t) {
      return ((this.arcLengthDivisions = t.arcLengthDivisions), this);
    }
  },
  zi = class extends ze {
    constructor(
      t = 0,
      e = 0,
      n = 1,
      s = 1,
      r = 0,
      o = Math.PI * 2,
      a = !1,
      c = 0,
    ) {
      (super(),
        (this.isEllipseCurve = !0),
        (this.type = "EllipseCurve"),
        (this.aX = t),
        (this.aY = e),
        (this.xRadius = n),
        (this.yRadius = s),
        (this.aStartAngle = r),
        (this.aEndAngle = o),
        (this.aClockwise = a),
        (this.aRotation = c));
    }
    getPoint(t, e = new lt()) {
      let n = e,
        s = Math.PI * 2,
        r = this.aEndAngle - this.aStartAngle,
        o = Math.abs(r) < Number.EPSILON;
      for (; r < 0; ) r += s;
      for (; r > s; ) r -= s;
      (r < Number.EPSILON && (o ? (r = 0) : (r = s)),
        this.aClockwise === !0 && !o && (r === s ? (r = -s) : (r = r - s)));
      let a = this.aStartAngle + t * r,
        c = this.aX + this.xRadius * Math.cos(a),
        l = this.aY + this.yRadius * Math.sin(a);
      if (this.aRotation !== 0) {
        let h = Math.cos(this.aRotation),
          u = Math.sin(this.aRotation),
          d = c - this.aX,
          f = l - this.aY;
        ((c = d * h - f * u + this.aX), (l = d * u + f * h + this.aY));
      }
      return n.set(c, l);
    }
    copy(t) {
      return (
        super.copy(t),
        (this.aX = t.aX),
        (this.aY = t.aY),
        (this.xRadius = t.xRadius),
        (this.yRadius = t.yRadius),
        (this.aStartAngle = t.aStartAngle),
        (this.aEndAngle = t.aEndAngle),
        (this.aClockwise = t.aClockwise),
        (this.aRotation = t.aRotation),
        this
      );
    }
    toJSON() {
      let t = super.toJSON();
      return (
        (t.aX = this.aX),
        (t.aY = this.aY),
        (t.xRadius = this.xRadius),
        (t.yRadius = this.yRadius),
        (t.aStartAngle = this.aStartAngle),
        (t.aEndAngle = this.aEndAngle),
        (t.aClockwise = this.aClockwise),
        (t.aRotation = this.aRotation),
        t
      );
    }
    fromJSON(t) {
      return (
        super.fromJSON(t),
        (this.aX = t.aX),
        (this.aY = t.aY),
        (this.xRadius = t.xRadius),
        (this.yRadius = t.yRadius),
        (this.aStartAngle = t.aStartAngle),
        (this.aEndAngle = t.aEndAngle),
        (this.aClockwise = t.aClockwise),
        (this.aRotation = t.aRotation),
        this
      );
    }
  },
  Pr = class extends zi {
    constructor(t, e, n, s, r, o) {
      (super(t, e, n, n, s, r, o),
        (this.isArcCurve = !0),
        (this.type = "ArcCurve"));
    }
  };
function ol() {
  let i = 0,
    t = 0,
    e = 0,
    n = 0;
  function s(r, o, a, c) {
    ((i = r),
      (t = a),
      (e = -3 * r + 3 * o - 2 * a - c),
      (n = 2 * r - 2 * o + a + c));
  }
  return {
    initCatmullRom: function (r, o, a, c, l) {
      s(o, a, l * (a - r), l * (c - o));
    },
    initNonuniformCatmullRom: function (r, o, a, c, l, h, u) {
      let d = (o - r) / l - (a - r) / (l + h) + (a - o) / h,
        f = (a - o) / h - (c - o) / (h + u) + (c - a) / u;
      ((d *= h), (f *= h), s(o, a, d, f));
    },
    calc: function (r) {
      let o = r * r,
        a = o * r;
      return i + t * r + e * o + n * a;
    },
  };
}
var gr = new D(),
  Sa = new ol(),
  ba = new ol(),
  Ea = new ol(),
  ki = class extends ze {
    constructor(t = [], e = !1, n = "centripetal", s = 0.5) {
      (super(),
        (this.isCatmullRomCurve3 = !0),
        (this.type = "CatmullRomCurve3"),
        (this.points = t),
        (this.closed = e),
        (this.curveType = n),
        (this.tension = s));
    }
    getPoint(t, e = new D()) {
      let n = e,
        s = this.points,
        r = s.length,
        o = (r - (this.closed ? 0 : 1)) * t,
        a = Math.floor(o),
        c = o - a;
      this.closed
        ? (a += a > 0 ? 0 : (Math.floor(Math.abs(a) / r) + 1) * r)
        : c === 0 && a === r - 1 && ((a = r - 2), (c = 1));
      let l, h;
      this.closed || a > 0
        ? (l = s[(a - 1) % r])
        : (gr.subVectors(s[0], s[1]).add(s[0]), (l = gr));
      let u = s[a % r],
        d = s[(a + 1) % r];
      if (
        (this.closed || a + 2 < r
          ? (h = s[(a + 2) % r])
          : (gr.subVectors(s[r - 1], s[r - 2]).add(s[r - 1]), (h = gr)),
        this.curveType === "centripetal" || this.curveType === "chordal")
      ) {
        let f = this.curveType === "chordal" ? 0.5 : 0.25,
          g = Math.pow(l.distanceToSquared(u), f),
          y = Math.pow(u.distanceToSquared(d), f),
          m = Math.pow(d.distanceToSquared(h), f);
        (y < 1e-4 && (y = 1),
          g < 1e-4 && (g = y),
          m < 1e-4 && (m = y),
          Sa.initNonuniformCatmullRom(l.x, u.x, d.x, h.x, g, y, m),
          ba.initNonuniformCatmullRom(l.y, u.y, d.y, h.y, g, y, m),
          Ea.initNonuniformCatmullRom(l.z, u.z, d.z, h.z, g, y, m));
      } else
        this.curveType === "catmullrom" &&
          (Sa.initCatmullRom(l.x, u.x, d.x, h.x, this.tension),
          ba.initCatmullRom(l.y, u.y, d.y, h.y, this.tension),
          Ea.initCatmullRom(l.z, u.z, d.z, h.z, this.tension));
      return (n.set(Sa.calc(c), ba.calc(c), Ea.calc(c)), n);
    }
    copy(t) {
      (super.copy(t), (this.points = []));
      for (let e = 0, n = t.points.length; e < n; e++) {
        let s = t.points[e];
        this.points.push(s.clone());
      }
      return (
        (this.closed = t.closed),
        (this.curveType = t.curveType),
        (this.tension = t.tension),
        this
      );
    }
    toJSON() {
      let t = super.toJSON();
      t.points = [];
      for (let e = 0, n = this.points.length; e < n; e++) {
        let s = this.points[e];
        t.points.push(s.toArray());
      }
      return (
        (t.closed = this.closed),
        (t.curveType = this.curveType),
        (t.tension = this.tension),
        t
      );
    }
    fromJSON(t) {
      (super.fromJSON(t), (this.points = []));
      for (let e = 0, n = t.points.length; e < n; e++) {
        let s = t.points[e];
        this.points.push(new D().fromArray(s));
      }
      return (
        (this.closed = t.closed),
        (this.curveType = t.curveType),
        (this.tension = t.tension),
        this
      );
    }
  };
function tc(i, t, e, n, s) {
  let r = (n - t) * 0.5,
    o = (s - e) * 0.5,
    a = i * i,
    c = i * a;
  return (
    (2 * e - 2 * n + r + o) * c + (-3 * e + 3 * n - 2 * r - o) * a + r * i + e
  );
}
function Iu(i, t) {
  let e = 1 - i;
  return e * e * t;
}
function Pu(i, t) {
  return 2 * (1 - i) * i * t;
}
function Du(i, t) {
  return i * i * t;
}
function hs(i, t, e, n) {
  return Iu(i, t) + Pu(i, e) + Du(i, n);
}
function Lu(i, t) {
  let e = 1 - i;
  return e * e * e * t;
}
function Uu(i, t) {
  let e = 1 - i;
  return 3 * e * e * i * t;
}
function Nu(i, t) {
  return 3 * (1 - i) * i * i * t;
}
function Fu(i, t) {
  return i * i * i * t;
}
function us(i, t, e, n, s) {
  return Lu(i, t) + Uu(i, e) + Nu(i, n) + Fu(i, s);
}
var Rs = class extends ze {
    constructor(t = new lt(), e = new lt(), n = new lt(), s = new lt()) {
      (super(),
        (this.isCubicBezierCurve = !0),
        (this.type = "CubicBezierCurve"),
        (this.v0 = t),
        (this.v1 = e),
        (this.v2 = n),
        (this.v3 = s));
    }
    getPoint(t, e = new lt()) {
      let n = e,
        s = this.v0,
        r = this.v1,
        o = this.v2,
        a = this.v3;
      return (n.set(us(t, s.x, r.x, o.x, a.x), us(t, s.y, r.y, o.y, a.y)), n);
    }
    copy(t) {
      return (
        super.copy(t),
        this.v0.copy(t.v0),
        this.v1.copy(t.v1),
        this.v2.copy(t.v2),
        this.v3.copy(t.v3),
        this
      );
    }
    toJSON() {
      let t = super.toJSON();
      return (
        (t.v0 = this.v0.toArray()),
        (t.v1 = this.v1.toArray()),
        (t.v2 = this.v2.toArray()),
        (t.v3 = this.v3.toArray()),
        t
      );
    }
    fromJSON(t) {
      return (
        super.fromJSON(t),
        this.v0.fromArray(t.v0),
        this.v1.fromArray(t.v1),
        this.v2.fromArray(t.v2),
        this.v3.fromArray(t.v3),
        this
      );
    }
  },
  Dr = class extends ze {
    constructor(t = new D(), e = new D(), n = new D(), s = new D()) {
      (super(),
        (this.isCubicBezierCurve3 = !0),
        (this.type = "CubicBezierCurve3"),
        (this.v0 = t),
        (this.v1 = e),
        (this.v2 = n),
        (this.v3 = s));
    }
    getPoint(t, e = new D()) {
      let n = e,
        s = this.v0,
        r = this.v1,
        o = this.v2,
        a = this.v3;
      return (
        n.set(
          us(t, s.x, r.x, o.x, a.x),
          us(t, s.y, r.y, o.y, a.y),
          us(t, s.z, r.z, o.z, a.z),
        ),
        n
      );
    }
    copy(t) {
      return (
        super.copy(t),
        this.v0.copy(t.v0),
        this.v1.copy(t.v1),
        this.v2.copy(t.v2),
        this.v3.copy(t.v3),
        this
      );
    }
    toJSON() {
      let t = super.toJSON();
      return (
        (t.v0 = this.v0.toArray()),
        (t.v1 = this.v1.toArray()),
        (t.v2 = this.v2.toArray()),
        (t.v3 = this.v3.toArray()),
        t
      );
    }
    fromJSON(t) {
      return (
        super.fromJSON(t),
        this.v0.fromArray(t.v0),
        this.v1.fromArray(t.v1),
        this.v2.fromArray(t.v2),
        this.v3.fromArray(t.v3),
        this
      );
    }
  },
  Cs = class extends ze {
    constructor(t = new lt(), e = new lt()) {
      (super(),
        (this.isLineCurve = !0),
        (this.type = "LineCurve"),
        (this.v1 = t),
        (this.v2 = e));
    }
    getPoint(t, e = new lt()) {
      let n = e;
      return (
        t === 1
          ? n.copy(this.v2)
          : (n.copy(this.v2).sub(this.v1), n.multiplyScalar(t).add(this.v1)),
        n
      );
    }
    getPointAt(t, e) {
      return this.getPoint(t, e);
    }
    getTangent(t, e = new lt()) {
      return e.subVectors(this.v2, this.v1).normalize();
    }
    getTangentAt(t, e) {
      return this.getTangent(t, e);
    }
    copy(t) {
      return (super.copy(t), this.v1.copy(t.v1), this.v2.copy(t.v2), this);
    }
    toJSON() {
      let t = super.toJSON();
      return ((t.v1 = this.v1.toArray()), (t.v2 = this.v2.toArray()), t);
    }
    fromJSON(t) {
      return (
        super.fromJSON(t),
        this.v1.fromArray(t.v1),
        this.v2.fromArray(t.v2),
        this
      );
    }
  },
  Lr = class extends ze {
    constructor(t = new D(), e = new D()) {
      (super(),
        (this.isLineCurve3 = !0),
        (this.type = "LineCurve3"),
        (this.v1 = t),
        (this.v2 = e));
    }
    getPoint(t, e = new D()) {
      let n = e;
      return (
        t === 1
          ? n.copy(this.v2)
          : (n.copy(this.v2).sub(this.v1), n.multiplyScalar(t).add(this.v1)),
        n
      );
    }
    getPointAt(t, e) {
      return this.getPoint(t, e);
    }
    getTangent(t, e = new D()) {
      return e.subVectors(this.v2, this.v1).normalize();
    }
    getTangentAt(t, e) {
      return this.getTangent(t, e);
    }
    copy(t) {
      return (super.copy(t), this.v1.copy(t.v1), this.v2.copy(t.v2), this);
    }
    toJSON() {
      let t = super.toJSON();
      return ((t.v1 = this.v1.toArray()), (t.v2 = this.v2.toArray()), t);
    }
    fromJSON(t) {
      return (
        super.fromJSON(t),
        this.v1.fromArray(t.v1),
        this.v2.fromArray(t.v2),
        this
      );
    }
  },
  Is = class extends ze {
    constructor(t = new lt(), e = new lt(), n = new lt()) {
      (super(),
        (this.isQuadraticBezierCurve = !0),
        (this.type = "QuadraticBezierCurve"),
        (this.v0 = t),
        (this.v1 = e),
        (this.v2 = n));
    }
    getPoint(t, e = new lt()) {
      let n = e,
        s = this.v0,
        r = this.v1,
        o = this.v2;
      return (n.set(hs(t, s.x, r.x, o.x), hs(t, s.y, r.y, o.y)), n);
    }
    copy(t) {
      return (
        super.copy(t),
        this.v0.copy(t.v0),
        this.v1.copy(t.v1),
        this.v2.copy(t.v2),
        this
      );
    }
    toJSON() {
      let t = super.toJSON();
      return (
        (t.v0 = this.v0.toArray()),
        (t.v1 = this.v1.toArray()),
        (t.v2 = this.v2.toArray()),
        t
      );
    }
    fromJSON(t) {
      return (
        super.fromJSON(t),
        this.v0.fromArray(t.v0),
        this.v1.fromArray(t.v1),
        this.v2.fromArray(t.v2),
        this
      );
    }
  },
  Ur = class extends ze {
    constructor(t = new D(), e = new D(), n = new D()) {
      (super(),
        (this.isQuadraticBezierCurve3 = !0),
        (this.type = "QuadraticBezierCurve3"),
        (this.v0 = t),
        (this.v1 = e),
        (this.v2 = n));
    }
    getPoint(t, e = new D()) {
      let n = e,
        s = this.v0,
        r = this.v1,
        o = this.v2;
      return (
        n.set(hs(t, s.x, r.x, o.x), hs(t, s.y, r.y, o.y), hs(t, s.z, r.z, o.z)),
        n
      );
    }
    copy(t) {
      return (
        super.copy(t),
        this.v0.copy(t.v0),
        this.v1.copy(t.v1),
        this.v2.copy(t.v2),
        this
      );
    }
    toJSON() {
      let t = super.toJSON();
      return (
        (t.v0 = this.v0.toArray()),
        (t.v1 = this.v1.toArray()),
        (t.v2 = this.v2.toArray()),
        t
      );
    }
    fromJSON(t) {
      return (
        super.fromJSON(t),
        this.v0.fromArray(t.v0),
        this.v1.fromArray(t.v1),
        this.v2.fromArray(t.v2),
        this
      );
    }
  },
  Ps = class extends ze {
    constructor(t = []) {
      (super(),
        (this.isSplineCurve = !0),
        (this.type = "SplineCurve"),
        (this.points = t));
    }
    getPoint(t, e = new lt()) {
      let n = e,
        s = this.points,
        r = (s.length - 1) * t,
        o = Math.floor(r),
        a = r - o,
        c = s[o === 0 ? o : o - 1],
        l = s[o],
        h = s[o > s.length - 2 ? s.length - 1 : o + 1],
        u = s[o > s.length - 3 ? s.length - 1 : o + 2];
      return (n.set(tc(a, c.x, l.x, h.x, u.x), tc(a, c.y, l.y, h.y, u.y)), n);
    }
    copy(t) {
      (super.copy(t), (this.points = []));
      for (let e = 0, n = t.points.length; e < n; e++) {
        let s = t.points[e];
        this.points.push(s.clone());
      }
      return this;
    }
    toJSON() {
      let t = super.toJSON();
      t.points = [];
      for (let e = 0, n = this.points.length; e < n; e++) {
        let s = this.points[e];
        t.points.push(s.toArray());
      }
      return t;
    }
    fromJSON(t) {
      (super.fromJSON(t), (this.points = []));
      for (let e = 0, n = t.points.length; e < n; e++) {
        let s = t.points[e];
        this.points.push(new lt().fromArray(s));
      }
      return this;
    }
  },
  Pa = Object.freeze({
    __proto__: null,
    ArcCurve: Pr,
    CatmullRomCurve3: ki,
    CubicBezierCurve: Rs,
    CubicBezierCurve3: Dr,
    EllipseCurve: zi,
    LineCurve: Cs,
    LineCurve3: Lr,
    QuadraticBezierCurve: Is,
    QuadraticBezierCurve3: Ur,
    SplineCurve: Ps,
  }),
  Nr = class extends ze {
    constructor() {
      (super(),
        (this.type = "CurvePath"),
        (this.curves = []),
        (this.autoClose = !1));
    }
    add(t) {
      this.curves.push(t);
    }
    closePath() {
      let t = this.curves[0].getPoint(0),
        e = this.curves[this.curves.length - 1].getPoint(1);
      if (!t.equals(e)) {
        let n = t.isVector2 === !0 ? "LineCurve" : "LineCurve3";
        this.curves.push(new Pa[n](e, t));
      }
      return this;
    }
    getPoint(t, e) {
      let n = t * this.getLength(),
        s = this.getCurveLengths(),
        r = 0;
      for (; r < s.length; ) {
        if (s[r] >= n) {
          let o = s[r] - n,
            a = this.curves[r],
            c = a.getLength(),
            l = c === 0 ? 0 : 1 - o / c;
          return a.getPointAt(l, e);
        }
        r++;
      }
      return null;
    }
    getLength() {
      let t = this.getCurveLengths();
      return t[t.length - 1];
    }
    updateArcLengths() {
      ((this.needsUpdate = !0),
        (this.cacheLengths = null),
        this.getCurveLengths());
    }
    getCurveLengths() {
      if (this.cacheLengths && this.cacheLengths.length === this.curves.length)
        return this.cacheLengths;
      let t = [],
        e = 0;
      for (let n = 0, s = this.curves.length; n < s; n++)
        ((e += this.curves[n].getLength()), t.push(e));
      return ((this.cacheLengths = t), t);
    }
    getSpacedPoints(t = 40) {
      let e = [];
      for (let n = 0; n <= t; n++) e.push(this.getPoint(n / t));
      return (this.autoClose && e.push(e[0]), e);
    }
    getPoints(t = 12) {
      let e = [],
        n;
      for (let s = 0, r = this.curves; s < r.length; s++) {
        let o = r[s],
          a = o.isEllipseCurve
            ? t * 2
            : o.isLineCurve || o.isLineCurve3
              ? 1
              : o.isSplineCurve
                ? t * o.points.length
                : t,
          c = o.getPoints(a);
        for (let l = 0; l < c.length; l++) {
          let h = c[l];
          (n && n.equals(h)) || (e.push(h), (n = h));
        }
      }
      return (
        this.autoClose &&
          e.length > 1 &&
          !e[e.length - 1].equals(e[0]) &&
          e.push(e[0]),
        e
      );
    }
    copy(t) {
      (super.copy(t), (this.curves = []));
      for (let e = 0, n = t.curves.length; e < n; e++) {
        let s = t.curves[e];
        this.curves.push(s.clone());
      }
      return ((this.autoClose = t.autoClose), this);
    }
    toJSON() {
      let t = super.toJSON();
      ((t.autoClose = this.autoClose), (t.curves = []));
      for (let e = 0, n = this.curves.length; e < n; e++) {
        let s = this.curves[e];
        t.curves.push(s.toJSON());
      }
      return t;
    }
    fromJSON(t) {
      (super.fromJSON(t), (this.autoClose = t.autoClose), (this.curves = []));
      for (let e = 0, n = t.curves.length; e < n; e++) {
        let s = t.curves[e];
        this.curves.push(new Pa[s.type]().fromJSON(s));
      }
      return this;
    }
  },
  Ds = class extends Nr {
    constructor(t) {
      (super(),
        (this.type = "Path"),
        (this.currentPoint = new lt()),
        t && this.setFromPoints(t));
    }
    setFromPoints(t) {
      this.moveTo(t[0].x, t[0].y);
      for (let e = 1, n = t.length; e < n; e++) this.lineTo(t[e].x, t[e].y);
      return this;
    }
    moveTo(t, e) {
      return (this.currentPoint.set(t, e), this);
    }
    lineTo(t, e) {
      let n = new Cs(this.currentPoint.clone(), new lt(t, e));
      return (this.curves.push(n), this.currentPoint.set(t, e), this);
    }
    quadraticCurveTo(t, e, n, s) {
      let r = new Is(this.currentPoint.clone(), new lt(t, e), new lt(n, s));
      return (this.curves.push(r), this.currentPoint.set(n, s), this);
    }
    bezierCurveTo(t, e, n, s, r, o) {
      let a = new Rs(
        this.currentPoint.clone(),
        new lt(t, e),
        new lt(n, s),
        new lt(r, o),
      );
      return (this.curves.push(a), this.currentPoint.set(r, o), this);
    }
    splineThru(t) {
      let e = [this.currentPoint.clone()].concat(t),
        n = new Ps(e);
      return (
        this.curves.push(n),
        this.currentPoint.copy(t[t.length - 1]),
        this
      );
    }
    arc(t, e, n, s, r, o) {
      let a = this.currentPoint.x,
        c = this.currentPoint.y;
      return (this.absarc(t + a, e + c, n, s, r, o), this);
    }
    absarc(t, e, n, s, r, o) {
      return (this.absellipse(t, e, n, n, s, r, o), this);
    }
    ellipse(t, e, n, s, r, o, a, c) {
      let l = this.currentPoint.x,
        h = this.currentPoint.y;
      return (this.absellipse(t + l, e + h, n, s, r, o, a, c), this);
    }
    absellipse(t, e, n, s, r, o, a, c) {
      let l = new zi(t, e, n, s, r, o, a, c);
      if (this.curves.length > 0) {
        let u = l.getPoint(0);
        u.equals(this.currentPoint) || this.lineTo(u.x, u.y);
      }
      this.curves.push(l);
      let h = l.getPoint(1);
      return (this.currentPoint.copy(h), this);
    }
    copy(t) {
      return (super.copy(t), this.currentPoint.copy(t.currentPoint), this);
    }
    toJSON() {
      let t = super.toJSON();
      return ((t.currentPoint = this.currentPoint.toArray()), t);
    }
    fromJSON(t) {
      return (
        super.fromJSON(t),
        this.currentPoint.fromArray(t.currentPoint),
        this
      );
    }
  },
  ni = class extends Ds {
    constructor(t) {
      (super(t), (this.uuid = ci()), (this.type = "Shape"), (this.holes = []));
    }
    getPointsHoles(t) {
      let e = [];
      for (let n = 0, s = this.holes.length; n < s; n++)
        e[n] = this.holes[n].getPoints(t);
      return e;
    }
    extractPoints(t) {
      return { shape: this.getPoints(t), holes: this.getPointsHoles(t) };
    }
    copy(t) {
      (super.copy(t), (this.holes = []));
      for (let e = 0, n = t.holes.length; e < n; e++) {
        let s = t.holes[e];
        this.holes.push(s.clone());
      }
      return this;
    }
    toJSON() {
      let t = super.toJSON();
      ((t.uuid = this.uuid), (t.holes = []));
      for (let e = 0, n = this.holes.length; e < n; e++) {
        let s = this.holes[e];
        t.holes.push(s.toJSON());
      }
      return t;
    }
    fromJSON(t) {
      (super.fromJSON(t), (this.uuid = t.uuid), (this.holes = []));
      for (let e = 0, n = t.holes.length; e < n; e++) {
        let s = t.holes[e];
        this.holes.push(new Ds().fromJSON(s));
      }
      return this;
    }
  };
function Ou(i, t, e = 2) {
  let n = t && t.length,
    s = n ? t[0] * e : i.length,
    r = Jc(i, 0, s, e, !0),
    o = [];
  if (!r || r.next === r.prev) return o;
  let a, c, l;
  if ((n && (r = Hu(i, t, r, e)), i.length > 80 * e)) {
    ((a = 1 / 0), (c = 1 / 0));
    let h = -1 / 0,
      u = -1 / 0;
    for (let d = e; d < s; d += e) {
      let f = i[d],
        g = i[d + 1];
      (f < a && (a = f), g < c && (c = g), f > h && (h = f), g > u && (u = g));
    }
    ((l = Math.max(h - a, u - c)), (l = l !== 0 ? 32767 / l : 0));
  }
  return (Ls(r, o, e, a, c, l, 0), o);
}
function Jc(i, t, e, n, s) {
  let r;
  if (s === Qu(i, t, e, n) > 0)
    for (let o = t; o < e; o += n) r = ec((o / n) | 0, i[o], i[o + 1], r);
  else
    for (let o = e - n; o >= t; o -= n) r = ec((o / n) | 0, i[o], i[o + 1], r);
  return (r && Vi(r, r.next) && (Ns(r), (r = r.next)), r);
}
function ii(i, t) {
  if (!i) return i;
  t || (t = i);
  let e = i,
    n;
  do
    if (
      ((n = !1), !e.steiner && (Vi(e, e.next) || le(e.prev, e, e.next) === 0))
    ) {
      if ((Ns(e), (e = t = e.prev), e === e.next)) break;
      n = !0;
    } else e = e.next;
  while (n || e !== t);
  return t;
}
function Ls(i, t, e, n, s, r, o) {
  if (!i) return;
  !o && r && Yu(i, n, s, r);
  let a = i;
  for (; i.prev !== i.next; ) {
    let c = i.prev,
      l = i.next;
    if (r ? zu(i, n, s, r) : Bu(i)) {
      (t.push(c.i, i.i, l.i), Ns(i), (i = l.next), (a = l.next));
      continue;
    }
    if (((i = l), i === a)) {
      o
        ? o === 1
          ? ((i = ku(ii(i), t)), Ls(i, t, e, n, s, r, 2))
          : o === 2 && Vu(i, t, e, n, s, r)
        : Ls(ii(i), t, e, n, s, r, 1);
      break;
    }
  }
}
function Bu(i) {
  let t = i.prev,
    e = i,
    n = i.next;
  if (le(t, e, n) >= 0) return !1;
  let s = t.x,
    r = e.x,
    o = n.x,
    a = t.y,
    c = e.y,
    l = n.y,
    h = Math.min(s, r, o),
    u = Math.min(a, c, l),
    d = Math.max(s, r, o),
    f = Math.max(a, c, l),
    g = n.next;
  for (; g !== t; ) {
    if (
      g.x >= h &&
      g.x <= d &&
      g.y >= u &&
      g.y <= f &&
      as(s, a, r, c, o, l, g.x, g.y) &&
      le(g.prev, g, g.next) >= 0
    )
      return !1;
    g = g.next;
  }
  return !0;
}
function zu(i, t, e, n) {
  let s = i.prev,
    r = i,
    o = i.next;
  if (le(s, r, o) >= 0) return !1;
  let a = s.x,
    c = r.x,
    l = o.x,
    h = s.y,
    u = r.y,
    d = o.y,
    f = Math.min(a, c, l),
    g = Math.min(h, u, d),
    y = Math.max(a, c, l),
    m = Math.max(h, u, d),
    p = Da(f, g, t, e, n),
    A = Da(y, m, t, e, n),
    E = i.prevZ,
    x = i.nextZ;
  for (; E && E.z >= p && x && x.z <= A; ) {
    if (
      (E.x >= f &&
        E.x <= y &&
        E.y >= g &&
        E.y <= m &&
        E !== s &&
        E !== o &&
        as(a, h, c, u, l, d, E.x, E.y) &&
        le(E.prev, E, E.next) >= 0) ||
      ((E = E.prevZ),
      x.x >= f &&
        x.x <= y &&
        x.y >= g &&
        x.y <= m &&
        x !== s &&
        x !== o &&
        as(a, h, c, u, l, d, x.x, x.y) &&
        le(x.prev, x, x.next) >= 0)
    )
      return !1;
    x = x.nextZ;
  }
  for (; E && E.z >= p; ) {
    if (
      E.x >= f &&
      E.x <= y &&
      E.y >= g &&
      E.y <= m &&
      E !== s &&
      E !== o &&
      as(a, h, c, u, l, d, E.x, E.y) &&
      le(E.prev, E, E.next) >= 0
    )
      return !1;
    E = E.prevZ;
  }
  for (; x && x.z <= A; ) {
    if (
      x.x >= f &&
      x.x <= y &&
      x.y >= g &&
      x.y <= m &&
      x !== s &&
      x !== o &&
      as(a, h, c, u, l, d, x.x, x.y) &&
      le(x.prev, x, x.next) >= 0
    )
      return !1;
    x = x.nextZ;
  }
  return !0;
}
function ku(i, t) {
  let e = i;
  do {
    let n = e.prev,
      s = e.next.next;
    (!Vi(n, s) &&
      Kc(n, e, e.next, s) &&
      Us(n, s) &&
      Us(s, n) &&
      (t.push(n.i, e.i, s.i), Ns(e), Ns(e.next), (e = i = s)),
      (e = e.next));
  } while (e !== i);
  return ii(e);
}
function Vu(i, t, e, n, s, r) {
  let o = i;
  do {
    let a = o.next.next;
    for (; a !== o.prev; ) {
      if (o.i !== a.i && $u(o, a)) {
        let c = jc(o, a);
        ((o = ii(o, o.next)),
          (c = ii(c, c.next)),
          Ls(o, t, e, n, s, r, 0),
          Ls(c, t, e, n, s, r, 0));
        return;
      }
      a = a.next;
    }
    o = o.next;
  } while (o !== i);
}
function Hu(i, t, e, n) {
  let s = [];
  for (let r = 0, o = t.length; r < o; r++) {
    let a = t[r] * n,
      c = r < o - 1 ? t[r + 1] * n : i.length,
      l = Jc(i, a, c, n, !1);
    (l === l.next && (l.steiner = !0), s.push(Ju(l)));
  }
  s.sort(Gu);
  for (let r = 0; r < s.length; r++) e = Wu(s[r], e);
  return e;
}
function Gu(i, t) {
  let e = i.x - t.x;
  if (e === 0 && ((e = i.y - t.y), e === 0)) {
    let n = (i.next.y - i.y) / (i.next.x - i.x),
      s = (t.next.y - t.y) / (t.next.x - t.x);
    e = n - s;
  }
  return e;
}
function Wu(i, t) {
  let e = Xu(i, t);
  if (!e) return t;
  let n = jc(e, i);
  return (ii(n, n.next), ii(e, e.next));
}
function Xu(i, t) {
  let e = t,
    n = i.x,
    s = i.y,
    r = -1 / 0,
    o;
  if (Vi(i, e)) return e;
  do {
    if (Vi(i, e.next)) return e.next;
    if (s <= e.y && s >= e.next.y && e.next.y !== e.y) {
      let u = e.x + ((s - e.y) * (e.next.x - e.x)) / (e.next.y - e.y);
      if (
        u <= n &&
        u > r &&
        ((r = u), (o = e.x < e.next.x ? e : e.next), u === n)
      )
        return o;
    }
    e = e.next;
  } while (e !== t);
  if (!o) return null;
  let a = o,
    c = o.x,
    l = o.y,
    h = 1 / 0;
  e = o;
  do {
    if (
      n >= e.x &&
      e.x >= c &&
      n !== e.x &&
      $c(s < l ? n : r, s, c, l, s < l ? r : n, s, e.x, e.y)
    ) {
      let u = Math.abs(s - e.y) / (n - e.x);
      Us(e, i) &&
        (u < h || (u === h && (e.x > o.x || (e.x === o.x && qu(o, e))))) &&
        ((o = e), (h = u));
    }
    e = e.next;
  } while (e !== a);
  return o;
}
function qu(i, t) {
  return le(i.prev, i, t.prev) < 0 && le(t.next, i, i.next) < 0;
}
function Yu(i, t, e, n) {
  let s = i;
  do
    (s.z === 0 && (s.z = Da(s.x, s.y, t, e, n)),
      (s.prevZ = s.prev),
      (s.nextZ = s.next),
      (s = s.next));
  while (s !== i);
  ((s.prevZ.nextZ = null), (s.prevZ = null), Zu(s));
}
function Zu(i) {
  let t,
    e = 1;
  do {
    let n = i,
      s;
    i = null;
    let r = null;
    for (t = 0; n; ) {
      t++;
      let o = n,
        a = 0;
      for (let l = 0; l < e && (a++, (o = o.nextZ), !!o); l++);
      let c = e;
      for (; a > 0 || (c > 0 && o); )
        (a !== 0 && (c === 0 || !o || n.z <= o.z)
          ? ((s = n), (n = n.nextZ), a--)
          : ((s = o), (o = o.nextZ), c--),
          r ? (r.nextZ = s) : (i = s),
          (s.prevZ = r),
          (r = s));
      n = o;
    }
    ((r.nextZ = null), (e *= 2));
  } while (t > 1);
  return i;
}
function Da(i, t, e, n, s) {
  return (
    (i = ((i - e) * s) | 0),
    (t = ((t - n) * s) | 0),
    (i = (i | (i << 8)) & 16711935),
    (i = (i | (i << 4)) & 252645135),
    (i = (i | (i << 2)) & 858993459),
    (i = (i | (i << 1)) & 1431655765),
    (t = (t | (t << 8)) & 16711935),
    (t = (t | (t << 4)) & 252645135),
    (t = (t | (t << 2)) & 858993459),
    (t = (t | (t << 1)) & 1431655765),
    i | (t << 1)
  );
}
function Ju(i) {
  let t = i,
    e = i;
  do ((t.x < e.x || (t.x === e.x && t.y < e.y)) && (e = t), (t = t.next));
  while (t !== i);
  return e;
}
function $c(i, t, e, n, s, r, o, a) {
  return (
    (s - o) * (t - a) >= (i - o) * (r - a) &&
    (i - o) * (n - a) >= (e - o) * (t - a) &&
    (e - o) * (r - a) >= (s - o) * (n - a)
  );
}
function as(i, t, e, n, s, r, o, a) {
  return !(i === o && t === a) && $c(i, t, e, n, s, r, o, a);
}
function $u(i, t) {
  return (
    i.next.i !== t.i &&
    i.prev.i !== t.i &&
    !Ku(i, t) &&
    ((Us(i, t) &&
      Us(t, i) &&
      ju(i, t) &&
      (le(i.prev, i, t.prev) || le(i, t.prev, t))) ||
      (Vi(i, t) && le(i.prev, i, i.next) > 0 && le(t.prev, t, t.next) > 0))
  );
}
function le(i, t, e) {
  return (t.y - i.y) * (e.x - t.x) - (t.x - i.x) * (e.y - t.y);
}
function Vi(i, t) {
  return i.x === t.x && i.y === t.y;
}
function Kc(i, t, e, n) {
  let s = xr(le(i, t, e)),
    r = xr(le(i, t, n)),
    o = xr(le(e, n, i)),
    a = xr(le(e, n, t));
  return !!(
    (s !== r && o !== a) ||
    (s === 0 && _r(i, e, t)) ||
    (r === 0 && _r(i, n, t)) ||
    (o === 0 && _r(e, i, n)) ||
    (a === 0 && _r(e, t, n))
  );
}
function _r(i, t, e) {
  return (
    t.x <= Math.max(i.x, e.x) &&
    t.x >= Math.min(i.x, e.x) &&
    t.y <= Math.max(i.y, e.y) &&
    t.y >= Math.min(i.y, e.y)
  );
}
function xr(i) {
  return i > 0 ? 1 : i < 0 ? -1 : 0;
}
function Ku(i, t) {
  let e = i;
  do {
    if (
      e.i !== i.i &&
      e.next.i !== i.i &&
      e.i !== t.i &&
      e.next.i !== t.i &&
      Kc(e, e.next, i, t)
    )
      return !0;
    e = e.next;
  } while (e !== i);
  return !1;
}
function Us(i, t) {
  return le(i.prev, i, i.next) < 0
    ? le(i, t, i.next) >= 0 && le(i, i.prev, t) >= 0
    : le(i, t, i.prev) < 0 || le(i, i.next, t) < 0;
}
function ju(i, t) {
  let e = i,
    n = !1,
    s = (i.x + t.x) / 2,
    r = (i.y + t.y) / 2;
  do
    (e.y > r != e.next.y > r &&
      e.next.y !== e.y &&
      s < ((e.next.x - e.x) * (r - e.y)) / (e.next.y - e.y) + e.x &&
      (n = !n),
      (e = e.next));
  while (e !== i);
  return n;
}
function jc(i, t) {
  let e = La(i.i, i.x, i.y),
    n = La(t.i, t.x, t.y),
    s = i.next,
    r = t.prev;
  return (
    (i.next = t),
    (t.prev = i),
    (e.next = s),
    (s.prev = e),
    (n.next = e),
    (e.prev = n),
    (r.next = n),
    (n.prev = r),
    n
  );
}
function ec(i, t, e, n) {
  let s = La(i, t, e);
  return (
    n
      ? ((s.next = n.next), (s.prev = n), (n.next.prev = s), (n.next = s))
      : ((s.prev = s), (s.next = s)),
    s
  );
}
function Ns(i) {
  ((i.next.prev = i.prev),
    (i.prev.next = i.next),
    i.prevZ && (i.prevZ.nextZ = i.nextZ),
    i.nextZ && (i.nextZ.prevZ = i.prevZ));
}
function La(i, t, e) {
  return {
    i,
    x: t,
    y: e,
    prev: null,
    next: null,
    z: 0,
    prevZ: null,
    nextZ: null,
    steiner: !1,
  };
}
function Qu(i, t, e, n) {
  let s = 0;
  for (let r = t, o = e - n; r < e; r += n)
    ((s += (i[o] - i[r]) * (i[r + 1] + i[o + 1])), (o = r));
  return s;
}
var Ua = class {
    static triangulate(t, e, n = 2) {
      return Ou(t, e, n);
    }
  },
  Kn = class i {
    static area(t) {
      let e = t.length,
        n = 0;
      for (let s = e - 1, r = 0; r < e; s = r++)
        n += t[s].x * t[r].y - t[r].x * t[s].y;
      return n * 0.5;
    }
    static isClockWise(t) {
      return i.area(t) < 0;
    }
    static triangulateShape(t, e) {
      let n = [],
        s = [],
        r = [];
      (nc(t), ic(n, t));
      let o = t.length;
      e.forEach(nc);
      for (let c = 0; c < e.length; c++)
        (s.push(o), (o += e[c].length), ic(n, e[c]));
      let a = Ua.triangulate(n, s);
      for (let c = 0; c < a.length; c += 3) r.push(a.slice(c, c + 3));
      return r;
    }
  };
function nc(i) {
  let t = i.length;
  t > 2 && i[t - 1].equals(i[0]) && i.pop();
}
function ic(i, t) {
  for (let e = 0; e < t.length; e++) (i.push(t[e].x), i.push(t[e].y));
}
var Hi = class i extends Le {
    constructor(
      t = new ni([
        new lt(0.5, 0.5),
        new lt(-0.5, 0.5),
        new lt(-0.5, -0.5),
        new lt(0.5, -0.5),
      ]),
      e = {},
    ) {
      (super(),
        (this.type = "ExtrudeGeometry"),
        (this.parameters = { shapes: t, options: e }),
        (t = Array.isArray(t) ? t : [t]));
      let n = this,
        s = [],
        r = [];
      for (let a = 0, c = t.length; a < c; a++) {
        let l = t[a];
        o(l);
      }
      (this.setAttribute("position", new de(s, 3)),
        this.setAttribute("uv", new de(r, 2)),
        this.computeVertexNormals());
      function o(a) {
        let c = [],
          l = e.curveSegments !== void 0 ? e.curveSegments : 12,
          h = e.steps !== void 0 ? e.steps : 1,
          u = e.depth !== void 0 ? e.depth : 1,
          d = e.bevelEnabled !== void 0 ? e.bevelEnabled : !0,
          f = e.bevelThickness !== void 0 ? e.bevelThickness : 0.2,
          g = e.bevelSize !== void 0 ? e.bevelSize : f - 0.1,
          y = e.bevelOffset !== void 0 ? e.bevelOffset : 0,
          m = e.bevelSegments !== void 0 ? e.bevelSegments : 3,
          p = e.extrudePath,
          A = e.UVGenerator !== void 0 ? e.UVGenerator : td,
          E,
          x = !1,
          M,
          R,
          I,
          U;
        (p &&
          ((E = p.getSpacedPoints(h)),
          (x = !0),
          (d = !1),
          (M = p.computeFrenetFrames(h, !1)),
          (R = new D()),
          (I = new D()),
          (U = new D())),
          d || ((m = 0), (f = 0), (g = 0), (y = 0)));
        let b = a.extractPoints(l),
          v = b.shape,
          P = b.holes;
        if (!Kn.isClockWise(v)) {
          v = v.reverse();
          for (let T = 0, L = P.length; T < L; T++) {
            let B = P[T];
            Kn.isClockWise(B) && (P[T] = B.reverse());
          }
        }
        function G(T) {
          let B = 10000000000000001e-36,
            z = T[0];
          for (let K = 1; K <= T.length; K++) {
            let H = K % T.length,
              tt = T[H],
              mt = tt.x - z.x,
              wt = tt.y - z.y,
              w = mt * mt + wt * wt,
              _ = Math.max(
                Math.abs(tt.x),
                Math.abs(tt.y),
                Math.abs(z.x),
                Math.abs(z.y),
              ),
              k = B * _ * _;
            if (w <= k) {
              (T.splice(H, 1), K--);
              continue;
            }
            z = tt;
          }
        }
        (G(v), P.forEach(G));
        let $ = P.length,
          Y = v;
        for (let T = 0; T < $; T++) {
          let L = P[T];
          v = v.concat(L);
        }
        function q(T, L, B) {
          return (
            L || console.error("THREE.ExtrudeGeometry: vec does not exist"),
            T.clone().addScaledVector(L, B)
          );
        }
        let st = v.length;
        function Z(T, L, B) {
          let z,
            K,
            H,
            tt = T.x - L.x,
            mt = T.y - L.y,
            wt = B.x - T.x,
            w = B.y - T.y,
            _ = tt * tt + mt * mt,
            k = tt * w - mt * wt;
          if (Math.abs(k) > Number.EPSILON) {
            let J = Math.sqrt(_),
              it = Math.sqrt(wt * wt + w * w),
              j = L.x - mt / J,
              It = L.y + tt / J,
              ht = B.x - w / it,
              At = B.y + wt / it,
              Rt = ((ht - j) * w - (At - It) * wt) / (tt * w - mt * wt);
            ((z = j + tt * Rt - T.x), (K = It + mt * Rt - T.y));
            let rt = z * z + K * K;
            if (rt <= 2) return new lt(z, K);
            H = Math.sqrt(rt / 2);
          } else {
            let J = !1;
            (tt > Number.EPSILON
              ? wt > Number.EPSILON && (J = !0)
              : tt < -Number.EPSILON
                ? wt < -Number.EPSILON && (J = !0)
                : Math.sign(mt) === Math.sign(w) && (J = !0),
              J
                ? ((z = -mt), (K = tt), (H = Math.sqrt(_)))
                : ((z = tt), (K = mt), (H = Math.sqrt(_ / 2))));
          }
          return new lt(z / H, K / H);
        }
        let ut = [];
        for (
          let T = 0, L = Y.length, B = L - 1, z = T + 1;
          T < L;
          T++, B++, z++
        )
          (B === L && (B = 0),
            z === L && (z = 0),
            (ut[T] = Z(Y[T], Y[B], Y[z])));
        let pt = [],
          vt,
          Ut = ut.concat();
        for (let T = 0, L = $; T < L; T++) {
          let B = P[T];
          vt = [];
          for (
            let z = 0, K = B.length, H = K - 1, tt = z + 1;
            z < K;
            z++, H++, tt++
          )
            (H === K && (H = 0),
              tt === K && (tt = 0),
              (vt[z] = Z(B[z], B[H], B[tt])));
          (pt.push(vt), (Ut = Ut.concat(vt)));
        }
        let kt;
        if (m === 0) kt = Kn.triangulateShape(Y, P);
        else {
          let T = [],
            L = [];
          for (let B = 0; B < m; B++) {
            let z = B / m,
              K = f * Math.cos((z * Math.PI) / 2),
              H = g * Math.sin((z * Math.PI) / 2) + y;
            for (let tt = 0, mt = Y.length; tt < mt; tt++) {
              let wt = q(Y[tt], ut[tt], H);
              (Et(wt.x, wt.y, -K), z === 0 && T.push(wt));
            }
            for (let tt = 0, mt = $; tt < mt; tt++) {
              let wt = P[tt];
              vt = pt[tt];
              let w = [];
              for (let _ = 0, k = wt.length; _ < k; _++) {
                let J = q(wt[_], vt[_], H);
                (Et(J.x, J.y, -K), z === 0 && w.push(J));
              }
              z === 0 && L.push(w);
            }
          }
          kt = Kn.triangulateShape(T, L);
        }
        let Zt = kt.length,
          Yt = g + y;
        for (let T = 0; T < st; T++) {
          let L = d ? q(v[T], Ut[T], Yt) : v[T];
          x
            ? (I.copy(M.normals[0]).multiplyScalar(L.x),
              R.copy(M.binormals[0]).multiplyScalar(L.y),
              U.copy(E[0]).add(I).add(R),
              Et(U.x, U.y, U.z))
            : Et(L.x, L.y, 0);
        }
        for (let T = 1; T <= h; T++)
          for (let L = 0; L < st; L++) {
            let B = d ? q(v[L], Ut[L], Yt) : v[L];
            x
              ? (I.copy(M.normals[T]).multiplyScalar(B.x),
                R.copy(M.binormals[T]).multiplyScalar(B.y),
                U.copy(E[T]).add(I).add(R),
                Et(U.x, U.y, U.z))
              : Et(B.x, B.y, (u / h) * T);
          }
        for (let T = m - 1; T >= 0; T--) {
          let L = T / m,
            B = f * Math.cos((L * Math.PI) / 2),
            z = g * Math.sin((L * Math.PI) / 2) + y;
          for (let K = 0, H = Y.length; K < H; K++) {
            let tt = q(Y[K], ut[K], z);
            Et(tt.x, tt.y, u + B);
          }
          for (let K = 0, H = P.length; K < H; K++) {
            let tt = P[K];
            vt = pt[K];
            for (let mt = 0, wt = tt.length; mt < wt; mt++) {
              let w = q(tt[mt], vt[mt], z);
              x
                ? Et(w.x, w.y + E[h - 1].y, E[h - 1].x + B)
                : Et(w.x, w.y, u + B);
            }
          }
        }
        (Q(), nt());
        function Q() {
          let T = s.length / 3;
          if (d) {
            let L = 0,
              B = st * L;
            for (let z = 0; z < Zt; z++) {
              let K = kt[z];
              St(K[2] + B, K[1] + B, K[0] + B);
            }
            ((L = h + m * 2), (B = st * L));
            for (let z = 0; z < Zt; z++) {
              let K = kt[z];
              St(K[0] + B, K[1] + B, K[2] + B);
            }
          } else {
            for (let L = 0; L < Zt; L++) {
              let B = kt[L];
              St(B[2], B[1], B[0]);
            }
            for (let L = 0; L < Zt; L++) {
              let B = kt[L];
              St(B[0] + st * h, B[1] + st * h, B[2] + st * h);
            }
          }
          n.addGroup(T, s.length / 3 - T, 0);
        }
        function nt() {
          let T = s.length / 3,
            L = 0;
          (yt(Y, L), (L += Y.length));
          for (let B = 0, z = P.length; B < z; B++) {
            let K = P[B];
            (yt(K, L), (L += K.length));
          }
          n.addGroup(T, s.length / 3 - T, 1);
        }
        function yt(T, L) {
          let B = T.length;
          for (; --B >= 0; ) {
            let z = B,
              K = B - 1;
            K < 0 && (K = T.length - 1);
            for (let H = 0, tt = h + m * 2; H < tt; H++) {
              let mt = st * H,
                wt = st * (H + 1),
                w = L + z + mt,
                _ = L + K + mt,
                k = L + K + wt,
                J = L + z + wt;
              Wt(w, _, k, J);
            }
          }
        }
        function Et(T, L, B) {
          (c.push(T), c.push(L), c.push(B));
        }
        function St(T, L, B) {
          (Qt(T), Qt(L), Qt(B));
          let z = s.length / 3,
            K = A.generateTopUV(n, s, z - 3, z - 2, z - 1);
          (C(K[0]), C(K[1]), C(K[2]));
        }
        function Wt(T, L, B, z) {
          (Qt(T), Qt(L), Qt(z), Qt(L), Qt(B), Qt(z));
          let K = s.length / 3,
            H = A.generateSideWallUV(n, s, K - 6, K - 3, K - 2, K - 1);
          (C(H[0]), C(H[1]), C(H[3]), C(H[1]), C(H[2]), C(H[3]));
        }
        function Qt(T) {
          (s.push(c[T * 3 + 0]), s.push(c[T * 3 + 1]), s.push(c[T * 3 + 2]));
        }
        function C(T) {
          (r.push(T.x), r.push(T.y));
        }
      }
    }
    copy(t) {
      return (
        super.copy(t),
        (this.parameters = Object.assign({}, t.parameters)),
        this
      );
    }
    toJSON() {
      let t = super.toJSON(),
        e = this.parameters.shapes,
        n = this.parameters.options;
      return ed(e, n, t);
    }
    static fromJSON(t, e) {
      let n = [];
      for (let r = 0, o = t.shapes.length; r < o; r++) {
        let a = e[t.shapes[r]];
        n.push(a);
      }
      let s = t.options.extrudePath;
      return (
        s !== void 0 && (t.options.extrudePath = new Pa[s.type]().fromJSON(s)),
        new i(n, t.options)
      );
    }
  },
  td = {
    generateTopUV: function (i, t, e, n, s) {
      let r = t[e * 3],
        o = t[e * 3 + 1],
        a = t[n * 3],
        c = t[n * 3 + 1],
        l = t[s * 3],
        h = t[s * 3 + 1];
      return [new lt(r, o), new lt(a, c), new lt(l, h)];
    },
    generateSideWallUV: function (i, t, e, n, s, r) {
      let o = t[e * 3],
        a = t[e * 3 + 1],
        c = t[e * 3 + 2],
        l = t[n * 3],
        h = t[n * 3 + 1],
        u = t[n * 3 + 2],
        d = t[s * 3],
        f = t[s * 3 + 1],
        g = t[s * 3 + 2],
        y = t[r * 3],
        m = t[r * 3 + 1],
        p = t[r * 3 + 2];
      return Math.abs(a - h) < Math.abs(o - l)
        ? [
            new lt(o, 1 - c),
            new lt(l, 1 - u),
            new lt(d, 1 - g),
            new lt(y, 1 - p),
          ]
        : [
            new lt(a, 1 - c),
            new lt(h, 1 - u),
            new lt(f, 1 - g),
            new lt(m, 1 - p),
          ];
    },
  };
function ed(i, t, e) {
  if (((e.shapes = []), Array.isArray(i)))
    for (let n = 0, s = i.length; n < s; n++) {
      let r = i[n];
      e.shapes.push(r.uuid);
    }
  else e.shapes.push(i.uuid);
  return (
    (e.options = Object.assign({}, t)),
    t.extrudePath !== void 0 &&
      (e.options.extrudePath = t.extrudePath.toJSON()),
    e
  );
}
var Gi = class i extends Ir {
  constructor(t = 1, e = 0) {
    let n = (1 + Math.sqrt(5)) / 2,
      s = [
        -1,
        n,
        0,
        1,
        n,
        0,
        -1,
        -n,
        0,
        1,
        -n,
        0,
        0,
        -1,
        n,
        0,
        1,
        n,
        0,
        -1,
        -n,
        0,
        1,
        -n,
        n,
        0,
        -1,
        n,
        0,
        1,
        -n,
        0,
        -1,
        -n,
        0,
        1,
      ],
      r = [
        0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11,
        10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
        4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
      ];
    (super(s, r, t, e),
      (this.type = "IcosahedronGeometry"),
      (this.parameters = { radius: t, detail: e }));
  }
  static fromJSON(t) {
    return new i(t.radius, t.detail);
  }
};
var si = class i extends Le {
  constructor(t = 1, e = 1, n = 1, s = 1) {
    (super(),
      (this.type = "PlaneGeometry"),
      (this.parameters = {
        width: t,
        height: e,
        widthSegments: n,
        heightSegments: s,
      }));
    let r = t / 2,
      o = e / 2,
      a = Math.floor(n),
      c = Math.floor(s),
      l = a + 1,
      h = c + 1,
      u = t / a,
      d = e / c,
      f = [],
      g = [],
      y = [],
      m = [];
    for (let p = 0; p < h; p++) {
      let A = p * d - o;
      for (let E = 0; E < l; E++) {
        let x = E * u - r;
        (g.push(x, -A, 0), y.push(0, 0, 1), m.push(E / a), m.push(1 - p / c));
      }
    }
    for (let p = 0; p < c; p++)
      for (let A = 0; A < a; A++) {
        let E = A + l * p,
          x = A + l * (p + 1),
          M = A + 1 + l * (p + 1),
          R = A + 1 + l * p;
        (f.push(E, x, R), f.push(x, M, R));
      }
    (this.setIndex(f),
      this.setAttribute("position", new de(g, 3)),
      this.setAttribute("normal", new de(y, 3)),
      this.setAttribute("uv", new de(m, 2)));
  }
  copy(t) {
    return (
      super.copy(t),
      (this.parameters = Object.assign({}, t.parameters)),
      this
    );
  }
  static fromJSON(t) {
    return new i(t.width, t.height, t.widthSegments, t.heightSegments);
  }
};
var Wi = class i extends Le {
  constructor(t = 1, e = 0.4, n = 12, s = 48, r = Math.PI * 2) {
    (super(),
      (this.type = "TorusGeometry"),
      (this.parameters = {
        radius: t,
        tube: e,
        radialSegments: n,
        tubularSegments: s,
        arc: r,
      }),
      (n = Math.floor(n)),
      (s = Math.floor(s)));
    let o = [],
      a = [],
      c = [],
      l = [],
      h = new D(),
      u = new D(),
      d = new D();
    for (let f = 0; f <= n; f++)
      for (let g = 0; g <= s; g++) {
        let y = (g / s) * r,
          m = (f / n) * Math.PI * 2;
        ((u.x = (t + e * Math.cos(m)) * Math.cos(y)),
          (u.y = (t + e * Math.cos(m)) * Math.sin(y)),
          (u.z = e * Math.sin(m)),
          a.push(u.x, u.y, u.z),
          (h.x = t * Math.cos(y)),
          (h.y = t * Math.sin(y)),
          d.subVectors(u, h).normalize(),
          c.push(d.x, d.y, d.z),
          l.push(g / s),
          l.push(f / n));
      }
    for (let f = 1; f <= n; f++)
      for (let g = 1; g <= s; g++) {
        let y = (s + 1) * f + g - 1,
          m = (s + 1) * (f - 1) + g - 1,
          p = (s + 1) * (f - 1) + g,
          A = (s + 1) * f + g;
        (o.push(y, m, A), o.push(m, p, A));
      }
    (this.setIndex(o),
      this.setAttribute("position", new de(a, 3)),
      this.setAttribute("normal", new de(c, 3)),
      this.setAttribute("uv", new de(l, 2)));
  }
  copy(t) {
    return (
      super.copy(t),
      (this.parameters = Object.assign({}, t.parameters)),
      this
    );
  }
  static fromJSON(t) {
    return new i(t.radius, t.tube, t.radialSegments, t.tubularSegments, t.arc);
  }
};
var Fs = class extends Sn {
  constructor(t) {
    (super(),
      (this.isShadowMaterial = !0),
      (this.type = "ShadowMaterial"),
      (this.color = new qt(0)),
      (this.transparent = !0),
      (this.fog = !0),
      this.setValues(t));
  }
  copy(t) {
    return (super.copy(t), this.color.copy(t.color), (this.fog = t.fog), this);
  }
};
var Os = class extends Sn {
  constructor(t) {
    (super(),
      (this.isMeshStandardMaterial = !0),
      (this.type = "MeshStandardMaterial"),
      (this.defines = { STANDARD: "" }),
      (this.color = new qt(16777215)),
      (this.roughness = 1),
      (this.metalness = 0),
      (this.map = null),
      (this.lightMap = null),
      (this.lightMapIntensity = 1),
      (this.aoMap = null),
      (this.aoMapIntensity = 1),
      (this.emissive = new qt(0)),
      (this.emissiveIntensity = 1),
      (this.emissiveMap = null),
      (this.bumpMap = null),
      (this.bumpScale = 1),
      (this.normalMap = null),
      (this.normalMapType = Qa),
      (this.normalScale = new lt(1, 1)),
      (this.displacementMap = null),
      (this.displacementScale = 1),
      (this.displacementBias = 0),
      (this.roughnessMap = null),
      (this.metalnessMap = null),
      (this.alphaMap = null),
      (this.envMap = null),
      (this.envMapRotation = new tn()),
      (this.envMapIntensity = 1),
      (this.wireframe = !1),
      (this.wireframeLinewidth = 1),
      (this.wireframeLinecap = "round"),
      (this.wireframeLinejoin = "round"),
      (this.flatShading = !1),
      (this.fog = !0),
      this.setValues(t));
  }
  copy(t) {
    return (
      super.copy(t),
      (this.defines = { STANDARD: "" }),
      this.color.copy(t.color),
      (this.roughness = t.roughness),
      (this.metalness = t.metalness),
      (this.map = t.map),
      (this.lightMap = t.lightMap),
      (this.lightMapIntensity = t.lightMapIntensity),
      (this.aoMap = t.aoMap),
      (this.aoMapIntensity = t.aoMapIntensity),
      this.emissive.copy(t.emissive),
      (this.emissiveMap = t.emissiveMap),
      (this.emissiveIntensity = t.emissiveIntensity),
      (this.bumpMap = t.bumpMap),
      (this.bumpScale = t.bumpScale),
      (this.normalMap = t.normalMap),
      (this.normalMapType = t.normalMapType),
      this.normalScale.copy(t.normalScale),
      (this.displacementMap = t.displacementMap),
      (this.displacementScale = t.displacementScale),
      (this.displacementBias = t.displacementBias),
      (this.roughnessMap = t.roughnessMap),
      (this.metalnessMap = t.metalnessMap),
      (this.alphaMap = t.alphaMap),
      (this.envMap = t.envMap),
      this.envMapRotation.copy(t.envMapRotation),
      (this.envMapIntensity = t.envMapIntensity),
      (this.wireframe = t.wireframe),
      (this.wireframeLinewidth = t.wireframeLinewidth),
      (this.wireframeLinecap = t.wireframeLinecap),
      (this.wireframeLinejoin = t.wireframeLinejoin),
      (this.flatShading = t.flatShading),
      (this.fog = t.fog),
      this
    );
  }
};
var Fr = class extends Sn {
    constructor(t) {
      (super(),
        (this.isMeshDepthMaterial = !0),
        (this.type = "MeshDepthMaterial"),
        (this.depthPacking = Nc),
        (this.map = null),
        (this.alphaMap = null),
        (this.displacementMap = null),
        (this.displacementScale = 1),
        (this.displacementBias = 0),
        (this.wireframe = !1),
        (this.wireframeLinewidth = 1),
        this.setValues(t));
    }
    copy(t) {
      return (
        super.copy(t),
        (this.depthPacking = t.depthPacking),
        (this.map = t.map),
        (this.alphaMap = t.alphaMap),
        (this.displacementMap = t.displacementMap),
        (this.displacementScale = t.displacementScale),
        (this.displacementBias = t.displacementBias),
        (this.wireframe = t.wireframe),
        (this.wireframeLinewidth = t.wireframeLinewidth),
        this
      );
    }
  },
  Or = class extends Sn {
    constructor(t) {
      (super(),
        (this.isMeshDistanceMaterial = !0),
        (this.type = "MeshDistanceMaterial"),
        (this.map = null),
        (this.alphaMap = null),
        (this.displacementMap = null),
        (this.displacementScale = 1),
        (this.displacementBias = 0),
        this.setValues(t));
    }
    copy(t) {
      return (
        super.copy(t),
        (this.map = t.map),
        (this.alphaMap = t.alphaMap),
        (this.displacementMap = t.displacementMap),
        (this.displacementScale = t.displacementScale),
        (this.displacementBias = t.displacementBias),
        this
      );
    }
  };
function yr(i, t) {
  return !i || i.constructor === t
    ? i
    : typeof t.BYTES_PER_ELEMENT == "number"
      ? new t(i)
      : Array.prototype.slice.call(i);
}
function nd(i) {
  return ArrayBuffer.isView(i) && !(i instanceof DataView);
}
var ri = class {
    constructor(t, e, n, s) {
      ((this.parameterPositions = t),
        (this._cachedIndex = 0),
        (this.resultBuffer = s !== void 0 ? s : new e.constructor(n)),
        (this.sampleValues = e),
        (this.valueSize = n),
        (this.settings = null),
        (this.DefaultSettings_ = {}));
    }
    evaluate(t) {
      let e = this.parameterPositions,
        n = this._cachedIndex,
        s = e[n],
        r = e[n - 1];
      n: {
        t: {
          let o;
          e: {
            i: if (!(t < s)) {
              for (let a = n + 2; ; ) {
                if (s === void 0) {
                  if (t < r) break i;
                  return (
                    (n = e.length),
                    (this._cachedIndex = n),
                    this.copySampleValue_(n - 1)
                  );
                }
                if (n === a) break;
                if (((r = s), (s = e[++n]), t < s)) break t;
              }
              o = e.length;
              break e;
            }
            if (!(t >= r)) {
              let a = e[1];
              t < a && ((n = 2), (r = a));
              for (let c = n - 2; ; ) {
                if (r === void 0)
                  return ((this._cachedIndex = 0), this.copySampleValue_(0));
                if (n === c) break;
                if (((s = r), (r = e[--n - 1]), t >= r)) break t;
              }
              ((o = n), (n = 0));
              break e;
            }
            break n;
          }
          for (; n < o; ) {
            let a = (n + o) >>> 1;
            t < e[a] ? (o = a) : (n = a + 1);
          }
          if (((s = e[n]), (r = e[n - 1]), r === void 0))
            return ((this._cachedIndex = 0), this.copySampleValue_(0));
          if (s === void 0)
            return (
              (n = e.length),
              (this._cachedIndex = n),
              this.copySampleValue_(n - 1)
            );
        }
        ((this._cachedIndex = n), this.intervalChanged_(n, r, s));
      }
      return this.interpolate_(n, r, t, s);
    }
    getSettings_() {
      return this.settings || this.DefaultSettings_;
    }
    copySampleValue_(t) {
      let e = this.resultBuffer,
        n = this.sampleValues,
        s = this.valueSize,
        r = t * s;
      for (let o = 0; o !== s; ++o) e[o] = n[r + o];
      return e;
    }
    interpolate_() {
      throw new Error("call to abstract method");
    }
    intervalChanged_() {}
  },
  Br = class extends ri {
    constructor(t, e, n, s) {
      (super(t, e, n, s),
        (this._weightPrev = -0),
        (this._offsetPrev = -0),
        (this._weightNext = -0),
        (this._offsetNext = -0),
        (this.DefaultSettings_ = { endingStart: wa, endingEnd: wa }));
    }
    intervalChanged_(t, e, n) {
      let s = this.parameterPositions,
        r = t - 2,
        o = t + 1,
        a = s[r],
        c = s[o];
      if (a === void 0)
        switch (this.getSettings_().endingStart) {
          case Aa:
            ((r = t), (a = 2 * e - n));
            break;
          case Ra:
            ((r = s.length - 2), (a = e + s[r] - s[r + 1]));
            break;
          default:
            ((r = t), (a = n));
        }
      if (c === void 0)
        switch (this.getSettings_().endingEnd) {
          case Aa:
            ((o = t), (c = 2 * n - e));
            break;
          case Ra:
            ((o = 1), (c = n + s[1] - s[0]));
            break;
          default:
            ((o = t - 1), (c = e));
        }
      let l = (n - e) * 0.5,
        h = this.valueSize;
      ((this._weightPrev = l / (e - a)),
        (this._weightNext = l / (c - n)),
        (this._offsetPrev = r * h),
        (this._offsetNext = o * h));
    }
    interpolate_(t, e, n, s) {
      let r = this.resultBuffer,
        o = this.sampleValues,
        a = this.valueSize,
        c = t * a,
        l = c - a,
        h = this._offsetPrev,
        u = this._offsetNext,
        d = this._weightPrev,
        f = this._weightNext,
        g = (n - e) / (s - e),
        y = g * g,
        m = y * g,
        p = -d * m + 2 * d * y - d * g,
        A = (1 + d) * m + (-1.5 - 2 * d) * y + (-0.5 + d) * g + 1,
        E = (-1 - f) * m + (1.5 + f) * y + 0.5 * g,
        x = f * m - f * y;
      for (let M = 0; M !== a; ++M)
        r[M] = p * o[h + M] + A * o[l + M] + E * o[c + M] + x * o[u + M];
      return r;
    }
  },
  zr = class extends ri {
    constructor(t, e, n, s) {
      super(t, e, n, s);
    }
    interpolate_(t, e, n, s) {
      let r = this.resultBuffer,
        o = this.sampleValues,
        a = this.valueSize,
        c = t * a,
        l = c - a,
        h = (n - e) / (s - e),
        u = 1 - h;
      for (let d = 0; d !== a; ++d) r[d] = o[l + d] * u + o[c + d] * h;
      return r;
    }
  },
  kr = class extends ri {
    constructor(t, e, n, s) {
      super(t, e, n, s);
    }
    interpolate_(t) {
      return this.copySampleValue_(t - 1);
    }
  },
  ke = class {
    constructor(t, e, n, s) {
      if (t === void 0)
        throw new Error("THREE.KeyframeTrack: track name is undefined");
      if (e === void 0 || e.length === 0)
        throw new Error(
          "THREE.KeyframeTrack: no keyframes in track named " + t,
        );
      ((this.name = t),
        (this.times = yr(e, this.TimeBufferType)),
        (this.values = yr(n, this.ValueBufferType)),
        this.setInterpolation(s || this.DefaultInterpolation));
    }
    static toJSON(t) {
      let e = t.constructor,
        n;
      if (e.toJSON !== this.toJSON) n = e.toJSON(t);
      else {
        n = {
          name: t.name,
          times: yr(t.times, Array),
          values: yr(t.values, Array),
        };
        let s = t.getInterpolation();
        s !== t.DefaultInterpolation && (n.interpolation = s);
      }
      return ((n.type = t.ValueTypeName), n);
    }
    InterpolantFactoryMethodDiscrete(t) {
      return new kr(this.times, this.values, this.getValueSize(), t);
    }
    InterpolantFactoryMethodLinear(t) {
      return new zr(this.times, this.values, this.getValueSize(), t);
    }
    InterpolantFactoryMethodSmooth(t) {
      return new Br(this.times, this.values, this.getValueSize(), t);
    }
    setInterpolation(t) {
      let e;
      switch (t) {
        case ds:
          e = this.InterpolantFactoryMethodDiscrete;
          break;
        case Er:
          e = this.InterpolantFactoryMethodLinear;
          break;
        case vr:
          e = this.InterpolantFactoryMethodSmooth;
          break;
      }
      if (e === void 0) {
        let n =
          "unsupported interpolation for " +
          this.ValueTypeName +
          " keyframe track named " +
          this.name;
        if (this.createInterpolant === void 0)
          if (t !== this.DefaultInterpolation)
            this.setInterpolation(this.DefaultInterpolation);
          else throw new Error(n);
        return (console.warn("THREE.KeyframeTrack:", n), this);
      }
      return ((this.createInterpolant = e), this);
    }
    getInterpolation() {
      switch (this.createInterpolant) {
        case this.InterpolantFactoryMethodDiscrete:
          return ds;
        case this.InterpolantFactoryMethodLinear:
          return Er;
        case this.InterpolantFactoryMethodSmooth:
          return vr;
      }
    }
    getValueSize() {
      return this.values.length / this.times.length;
    }
    shift(t) {
      if (t !== 0) {
        let e = this.times;
        for (let n = 0, s = e.length; n !== s; ++n) e[n] += t;
      }
      return this;
    }
    scale(t) {
      if (t !== 1) {
        let e = this.times;
        for (let n = 0, s = e.length; n !== s; ++n) e[n] *= t;
      }
      return this;
    }
    trim(t, e) {
      let n = this.times,
        s = n.length,
        r = 0,
        o = s - 1;
      for (; r !== s && n[r] < t; ) ++r;
      for (; o !== -1 && n[o] > e; ) --o;
      if ((++o, r !== 0 || o !== s)) {
        r >= o && ((o = Math.max(o, 1)), (r = o - 1));
        let a = this.getValueSize();
        ((this.times = n.slice(r, o)),
          (this.values = this.values.slice(r * a, o * a)));
      }
      return this;
    }
    validate() {
      let t = !0,
        e = this.getValueSize();
      e - Math.floor(e) !== 0 &&
        (console.error(
          "THREE.KeyframeTrack: Invalid value size in track.",
          this,
        ),
        (t = !1));
      let n = this.times,
        s = this.values,
        r = n.length;
      r === 0 &&
        (console.error("THREE.KeyframeTrack: Track is empty.", this), (t = !1));
      let o = null;
      for (let a = 0; a !== r; a++) {
        let c = n[a];
        if (typeof c == "number" && isNaN(c)) {
          (console.error(
            "THREE.KeyframeTrack: Time is not a valid number.",
            this,
            a,
            c,
          ),
            (t = !1));
          break;
        }
        if (o !== null && o > c) {
          (console.error(
            "THREE.KeyframeTrack: Out of order keys.",
            this,
            a,
            c,
            o,
          ),
            (t = !1));
          break;
        }
        o = c;
      }
      if (s !== void 0 && nd(s))
        for (let a = 0, c = s.length; a !== c; ++a) {
          let l = s[a];
          if (isNaN(l)) {
            (console.error(
              "THREE.KeyframeTrack: Value is not a valid number.",
              this,
              a,
              l,
            ),
              (t = !1));
            break;
          }
        }
      return t;
    }
    optimize() {
      let t = this.times.slice(),
        e = this.values.slice(),
        n = this.getValueSize(),
        s = this.getInterpolation() === vr,
        r = t.length - 1,
        o = 1;
      for (let a = 1; a < r; ++a) {
        let c = !1,
          l = t[a],
          h = t[a + 1];
        if (l !== h && (a !== 1 || l !== t[0]))
          if (s) c = !0;
          else {
            let u = a * n,
              d = u - n,
              f = u + n;
            for (let g = 0; g !== n; ++g) {
              let y = e[u + g];
              if (y !== e[d + g] || y !== e[f + g]) {
                c = !0;
                break;
              }
            }
          }
        if (c) {
          if (a !== o) {
            t[o] = t[a];
            let u = a * n,
              d = o * n;
            for (let f = 0; f !== n; ++f) e[d + f] = e[u + f];
          }
          ++o;
        }
      }
      if (r > 0) {
        t[o] = t[r];
        for (let a = r * n, c = o * n, l = 0; l !== n; ++l) e[c + l] = e[a + l];
        ++o;
      }
      return (
        o !== t.length
          ? ((this.times = t.slice(0, o)), (this.values = e.slice(0, o * n)))
          : ((this.times = t), (this.values = e)),
        this
      );
    }
    clone() {
      let t = this.times.slice(),
        e = this.values.slice(),
        n = this.constructor,
        s = new n(this.name, t, e);
      return ((s.createInterpolant = this.createInterpolant), s);
    }
  };
ke.prototype.ValueTypeName = "";
ke.prototype.TimeBufferType = Float32Array;
ke.prototype.ValueBufferType = Float32Array;
ke.prototype.DefaultInterpolation = Er;
var On = class extends ke {
  constructor(t, e, n) {
    super(t, e, n);
  }
};
On.prototype.ValueTypeName = "bool";
On.prototype.ValueBufferType = Array;
On.prototype.DefaultInterpolation = ds;
On.prototype.InterpolantFactoryMethodLinear = void 0;
On.prototype.InterpolantFactoryMethodSmooth = void 0;
var Vr = class extends ke {
  constructor(t, e, n, s) {
    super(t, e, n, s);
  }
};
Vr.prototype.ValueTypeName = "color";
var Hr = class extends ke {
  constructor(t, e, n, s) {
    super(t, e, n, s);
  }
};
Hr.prototype.ValueTypeName = "number";
var Gr = class extends ri {
    constructor(t, e, n, s) {
      super(t, e, n, s);
    }
    interpolate_(t, e, n, s) {
      let r = this.resultBuffer,
        o = this.sampleValues,
        a = this.valueSize,
        c = (n - e) / (s - e),
        l = t * a;
      for (let h = l + a; l !== h; l += 4)
        qe.slerpFlat(r, 0, o, l - a, o, l, c);
      return r;
    }
  },
  Bs = class extends ke {
    constructor(t, e, n, s) {
      super(t, e, n, s);
    }
    InterpolantFactoryMethodLinear(t) {
      return new Gr(this.times, this.values, this.getValueSize(), t);
    }
  };
Bs.prototype.ValueTypeName = "quaternion";
Bs.prototype.InterpolantFactoryMethodSmooth = void 0;
var Bn = class extends ke {
  constructor(t, e, n) {
    super(t, e, n);
  }
};
Bn.prototype.ValueTypeName = "string";
Bn.prototype.ValueBufferType = Array;
Bn.prototype.DefaultInterpolation = ds;
Bn.prototype.InterpolantFactoryMethodLinear = void 0;
Bn.prototype.InterpolantFactoryMethodSmooth = void 0;
var Wr = class extends ke {
  constructor(t, e, n, s) {
    super(t, e, n, s);
  }
};
Wr.prototype.ValueTypeName = "vector";
var Xr = class {
    constructor(t, e, n) {
      let s = this,
        r = !1,
        o = 0,
        a = 0,
        c,
        l = [];
      ((this.onStart = void 0),
        (this.onLoad = t),
        (this.onProgress = e),
        (this.onError = n),
        (this.abortController = new AbortController()),
        (this.itemStart = function (h) {
          (a++,
            r === !1 && s.onStart !== void 0 && s.onStart(h, o, a),
            (r = !0));
        }),
        (this.itemEnd = function (h) {
          (o++,
            s.onProgress !== void 0 && s.onProgress(h, o, a),
            o === a && ((r = !1), s.onLoad !== void 0 && s.onLoad()));
        }),
        (this.itemError = function (h) {
          s.onError !== void 0 && s.onError(h);
        }),
        (this.resolveURL = function (h) {
          return c ? c(h) : h;
        }),
        (this.setURLModifier = function (h) {
          return ((c = h), this);
        }),
        (this.addHandler = function (h, u) {
          return (l.push(h, u), this);
        }),
        (this.removeHandler = function (h) {
          let u = l.indexOf(h);
          return (u !== -1 && l.splice(u, 2), this);
        }),
        (this.getHandler = function (h) {
          for (let u = 0, d = l.length; u < d; u += 2) {
            let f = l[u],
              g = l[u + 1];
            if ((f.global && (f.lastIndex = 0), f.test(h))) return g;
          }
          return null;
        }),
        (this.abort = function () {
          return (
            this.abortController.abort(),
            (this.abortController = new AbortController()),
            this
          );
        }));
    }
  },
  Qc = new Xr(),
  qr = class {
    constructor(t) {
      ((this.manager = t !== void 0 ? t : Qc),
        (this.crossOrigin = "anonymous"),
        (this.withCredentials = !1),
        (this.path = ""),
        (this.resourcePath = ""),
        (this.requestHeader = {}));
    }
    load() {}
    loadAsync(t, e) {
      let n = this;
      return new Promise(function (s, r) {
        n.load(t, s, e, r);
      });
    }
    parse() {}
    setCrossOrigin(t) {
      return ((this.crossOrigin = t), this);
    }
    setWithCredentials(t) {
      return ((this.withCredentials = t), this);
    }
    setPath(t) {
      return ((this.path = t), this);
    }
    setResourcePath(t) {
      return ((this.resourcePath = t), this);
    }
    setRequestHeader(t) {
      return ((this.requestHeader = t), this);
    }
    abort() {
      return this;
    }
  };
qr.DEFAULT_MATERIAL_NAME = "__DEFAULT";
var zs = class extends be {
    constructor(t, e = 1) {
      (super(),
        (this.isLight = !0),
        (this.type = "Light"),
        (this.color = new qt(t)),
        (this.intensity = e));
    }
    dispose() {}
    copy(t, e) {
      return (
        super.copy(t, e),
        this.color.copy(t.color),
        (this.intensity = t.intensity),
        this
      );
    }
    toJSON(t) {
      let e = super.toJSON(t);
      return (
        (e.object.color = this.color.getHex()),
        (e.object.intensity = this.intensity),
        this.groundColor !== void 0 &&
          (e.object.groundColor = this.groundColor.getHex()),
        this.distance !== void 0 && (e.object.distance = this.distance),
        this.angle !== void 0 && (e.object.angle = this.angle),
        this.decay !== void 0 && (e.object.decay = this.decay),
        this.penumbra !== void 0 && (e.object.penumbra = this.penumbra),
        this.shadow !== void 0 && (e.object.shadow = this.shadow.toJSON()),
        this.target !== void 0 && (e.object.target = this.target.uuid),
        e
      );
    }
  },
  ks = class extends zs {
    constructor(t, e, n) {
      (super(t, n),
        (this.isHemisphereLight = !0),
        (this.type = "HemisphereLight"),
        this.position.copy(be.DEFAULT_UP),
        this.updateMatrix(),
        (this.groundColor = new qt(e)));
    }
    copy(t, e) {
      return (super.copy(t, e), this.groundColor.copy(t.groundColor), this);
    }
  },
  Ta = new ue(),
  sc = new D(),
  rc = new D(),
  Na = class {
    constructor(t) {
      ((this.camera = t),
        (this.intensity = 1),
        (this.bias = 0),
        (this.normalBias = 0),
        (this.radius = 1),
        (this.blurSamples = 8),
        (this.mapSize = new lt(512, 512)),
        (this.mapType = nn),
        (this.map = null),
        (this.mapPass = null),
        (this.matrix = new ue()),
        (this.autoUpdate = !0),
        (this.needsUpdate = !1),
        (this._frustum = new Bi()),
        (this._frameExtents = new lt(1, 1)),
        (this._viewportCount = 1),
        (this._viewports = [new ce(0, 0, 1, 1)]));
    }
    getViewportCount() {
      return this._viewportCount;
    }
    getFrustum() {
      return this._frustum;
    }
    updateMatrices(t) {
      let e = this.camera,
        n = this.matrix;
      (sc.setFromMatrixPosition(t.matrixWorld),
        e.position.copy(sc),
        rc.setFromMatrixPosition(t.target.matrixWorld),
        e.lookAt(rc),
        e.updateMatrixWorld(),
        Ta.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse),
        this._frustum.setFromProjectionMatrix(
          Ta,
          e.coordinateSystem,
          e.reversedDepth,
        ),
        e.reversedDepth
          ? n.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1)
          : n.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
        n.multiply(Ta));
    }
    getViewport(t) {
      return this._viewports[t];
    }
    getFrameExtents() {
      return this._frameExtents;
    }
    dispose() {
      (this.map && this.map.dispose(), this.mapPass && this.mapPass.dispose());
    }
    copy(t) {
      return (
        (this.camera = t.camera.clone()),
        (this.intensity = t.intensity),
        (this.bias = t.bias),
        (this.radius = t.radius),
        (this.autoUpdate = t.autoUpdate),
        (this.needsUpdate = t.needsUpdate),
        (this.normalBias = t.normalBias),
        (this.blurSamples = t.blurSamples),
        this.mapSize.copy(t.mapSize),
        this
      );
    }
    clone() {
      return new this.constructor().copy(this);
    }
    toJSON() {
      let t = {};
      return (
        this.intensity !== 1 && (t.intensity = this.intensity),
        this.bias !== 0 && (t.bias = this.bias),
        this.normalBias !== 0 && (t.normalBias = this.normalBias),
        this.radius !== 1 && (t.radius = this.radius),
        (this.mapSize.x !== 512 || this.mapSize.y !== 512) &&
          (t.mapSize = this.mapSize.toArray()),
        (t.camera = this.camera.toJSON(!1).object),
        delete t.camera.matrix,
        t
      );
    }
  };
var oi = class extends Ms {
    constructor(t = -1, e = 1, n = 1, s = -1, r = 0.1, o = 2e3) {
      (super(),
        (this.isOrthographicCamera = !0),
        (this.type = "OrthographicCamera"),
        (this.zoom = 1),
        (this.view = null),
        (this.left = t),
        (this.right = e),
        (this.top = n),
        (this.bottom = s),
        (this.near = r),
        (this.far = o),
        this.updateProjectionMatrix());
    }
    copy(t, e) {
      return (
        super.copy(t, e),
        (this.left = t.left),
        (this.right = t.right),
        (this.top = t.top),
        (this.bottom = t.bottom),
        (this.near = t.near),
        (this.far = t.far),
        (this.zoom = t.zoom),
        (this.view = t.view === null ? null : Object.assign({}, t.view)),
        this
      );
    }
    setViewOffset(t, e, n, s, r, o) {
      (this.view === null &&
        (this.view = {
          enabled: !0,
          fullWidth: 1,
          fullHeight: 1,
          offsetX: 0,
          offsetY: 0,
          width: 1,
          height: 1,
        }),
        (this.view.enabled = !0),
        (this.view.fullWidth = t),
        (this.view.fullHeight = e),
        (this.view.offsetX = n),
        (this.view.offsetY = s),
        (this.view.width = r),
        (this.view.height = o),
        this.updateProjectionMatrix());
    }
    clearViewOffset() {
      (this.view !== null && (this.view.enabled = !1),
        this.updateProjectionMatrix());
    }
    updateProjectionMatrix() {
      let t = (this.right - this.left) / (2 * this.zoom),
        e = (this.top - this.bottom) / (2 * this.zoom),
        n = (this.right + this.left) / 2,
        s = (this.top + this.bottom) / 2,
        r = n - t,
        o = n + t,
        a = s + e,
        c = s - e;
      if (this.view !== null && this.view.enabled) {
        let l = (this.right - this.left) / this.view.fullWidth / this.zoom,
          h = (this.top - this.bottom) / this.view.fullHeight / this.zoom;
        ((r += l * this.view.offsetX),
          (o = r + l * this.view.width),
          (a -= h * this.view.offsetY),
          (c = a - h * this.view.height));
      }
      (this.projectionMatrix.makeOrthographic(
        r,
        o,
        a,
        c,
        this.near,
        this.far,
        this.coordinateSystem,
        this.reversedDepth,
      ),
        this.projectionMatrixInverse.copy(this.projectionMatrix).invert());
    }
    toJSON(t) {
      let e = super.toJSON(t);
      return (
        (e.object.zoom = this.zoom),
        (e.object.left = this.left),
        (e.object.right = this.right),
        (e.object.top = this.top),
        (e.object.bottom = this.bottom),
        (e.object.near = this.near),
        (e.object.far = this.far),
        this.view !== null && (e.object.view = Object.assign({}, this.view)),
        e
      );
    }
  },
  Fa = class extends Na {
    constructor() {
      (super(new oi(-5, 5, 5, -5, 0.5, 500)),
        (this.isDirectionalLightShadow = !0));
    }
  },
  Xi = class extends zs {
    constructor(t, e) {
      (super(t, e),
        (this.isDirectionalLight = !0),
        (this.type = "DirectionalLight"),
        this.position.copy(be.DEFAULT_UP),
        this.updateMatrix(),
        (this.target = new be()),
        (this.shadow = new Fa()));
    }
    dispose() {
      this.shadow.dispose();
    }
    copy(t) {
      return (
        super.copy(t),
        (this.target = t.target.clone()),
        (this.shadow = t.shadow.clone()),
        this
      );
    }
  };
var Yr = class extends Ie {
  constructor(t = []) {
    (super(),
      (this.isArrayCamera = !0),
      (this.isMultiViewCamera = !1),
      (this.cameras = t));
  }
};
var al = "\\[\\]\\.:\\/",
  id = new RegExp("[" + al + "]", "g"),
  ll = "[^" + al + "]",
  sd = "[^" + al.replace("\\.", "") + "]",
  rd = /((?:WC+[\/:])*)/.source.replace("WC", ll),
  od = /(WCOD+)?/.source.replace("WCOD", sd),
  ad = /(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC", ll),
  ld = /\.(WC+)(?:\[(.+)\])?/.source.replace("WC", ll),
  cd = new RegExp("^" + rd + od + ad + ld + "$"),
  hd = ["material", "materials", "bones", "map"],
  Oa = class {
    constructor(t, e, n) {
      let s = n || re.parseTrackName(e);
      ((this._targetGroup = t), (this._bindings = t.subscribe_(e, s)));
    }
    getValue(t, e) {
      this.bind();
      let n = this._targetGroup.nCachedObjects_,
        s = this._bindings[n];
      s !== void 0 && s.getValue(t, e);
    }
    setValue(t, e) {
      let n = this._bindings;
      for (
        let s = this._targetGroup.nCachedObjects_, r = n.length;
        s !== r;
        ++s
      )
        n[s].setValue(t, e);
    }
    bind() {
      let t = this._bindings;
      for (
        let e = this._targetGroup.nCachedObjects_, n = t.length;
        e !== n;
        ++e
      )
        t[e].bind();
    }
    unbind() {
      let t = this._bindings;
      for (
        let e = this._targetGroup.nCachedObjects_, n = t.length;
        e !== n;
        ++e
      )
        t[e].unbind();
    }
  },
  re = class i {
    constructor(t, e, n) {
      ((this.path = e),
        (this.parsedPath = n || i.parseTrackName(e)),
        (this.node = i.findNode(t, this.parsedPath.nodeName)),
        (this.rootNode = t),
        (this.getValue = this._getValue_unbound),
        (this.setValue = this._setValue_unbound));
    }
    static create(t, e, n) {
      return t && t.isAnimationObjectGroup
        ? new i.Composite(t, e, n)
        : new i(t, e, n);
    }
    static sanitizeNodeName(t) {
      return t.replace(/\s/g, "_").replace(id, "");
    }
    static parseTrackName(t) {
      let e = cd.exec(t);
      if (e === null)
        throw new Error("PropertyBinding: Cannot parse trackName: " + t);
      let n = {
          nodeName: e[2],
          objectName: e[3],
          objectIndex: e[4],
          propertyName: e[5],
          propertyIndex: e[6],
        },
        s = n.nodeName && n.nodeName.lastIndexOf(".");
      if (s !== void 0 && s !== -1) {
        let r = n.nodeName.substring(s + 1);
        hd.indexOf(r) !== -1 &&
          ((n.nodeName = n.nodeName.substring(0, s)), (n.objectName = r));
      }
      if (n.propertyName === null || n.propertyName.length === 0)
        throw new Error(
          "PropertyBinding: can not parse propertyName from trackName: " + t,
        );
      return n;
    }
    static findNode(t, e) {
      if (
        e === void 0 ||
        e === "" ||
        e === "." ||
        e === -1 ||
        e === t.name ||
        e === t.uuid
      )
        return t;
      if (t.skeleton) {
        let n = t.skeleton.getBoneByName(e);
        if (n !== void 0) return n;
      }
      if (t.children) {
        let n = function (r) {
            for (let o = 0; o < r.length; o++) {
              let a = r[o];
              if (a.name === e || a.uuid === e) return a;
              let c = n(a.children);
              if (c) return c;
            }
            return null;
          },
          s = n(t.children);
        if (s) return s;
      }
      return null;
    }
    _getValue_unavailable() {}
    _setValue_unavailable() {}
    _getValue_direct(t, e) {
      t[e] = this.targetObject[this.propertyName];
    }
    _getValue_array(t, e) {
      let n = this.resolvedProperty;
      for (let s = 0, r = n.length; s !== r; ++s) t[e++] = n[s];
    }
    _getValue_arrayElement(t, e) {
      t[e] = this.resolvedProperty[this.propertyIndex];
    }
    _getValue_toArray(t, e) {
      this.resolvedProperty.toArray(t, e);
    }
    _setValue_direct(t, e) {
      this.targetObject[this.propertyName] = t[e];
    }
    _setValue_direct_setNeedsUpdate(t, e) {
      ((this.targetObject[this.propertyName] = t[e]),
        (this.targetObject.needsUpdate = !0));
    }
    _setValue_direct_setMatrixWorldNeedsUpdate(t, e) {
      ((this.targetObject[this.propertyName] = t[e]),
        (this.targetObject.matrixWorldNeedsUpdate = !0));
    }
    _setValue_array(t, e) {
      let n = this.resolvedProperty;
      for (let s = 0, r = n.length; s !== r; ++s) n[s] = t[e++];
    }
    _setValue_array_setNeedsUpdate(t, e) {
      let n = this.resolvedProperty;
      for (let s = 0, r = n.length; s !== r; ++s) n[s] = t[e++];
      this.targetObject.needsUpdate = !0;
    }
    _setValue_array_setMatrixWorldNeedsUpdate(t, e) {
      let n = this.resolvedProperty;
      for (let s = 0, r = n.length; s !== r; ++s) n[s] = t[e++];
      this.targetObject.matrixWorldNeedsUpdate = !0;
    }
    _setValue_arrayElement(t, e) {
      this.resolvedProperty[this.propertyIndex] = t[e];
    }
    _setValue_arrayElement_setNeedsUpdate(t, e) {
      ((this.resolvedProperty[this.propertyIndex] = t[e]),
        (this.targetObject.needsUpdate = !0));
    }
    _setValue_arrayElement_setMatrixWorldNeedsUpdate(t, e) {
      ((this.resolvedProperty[this.propertyIndex] = t[e]),
        (this.targetObject.matrixWorldNeedsUpdate = !0));
    }
    _setValue_fromArray(t, e) {
      this.resolvedProperty.fromArray(t, e);
    }
    _setValue_fromArray_setNeedsUpdate(t, e) {
      (this.resolvedProperty.fromArray(t, e),
        (this.targetObject.needsUpdate = !0));
    }
    _setValue_fromArray_setMatrixWorldNeedsUpdate(t, e) {
      (this.resolvedProperty.fromArray(t, e),
        (this.targetObject.matrixWorldNeedsUpdate = !0));
    }
    _getValue_unbound(t, e) {
      (this.bind(), this.getValue(t, e));
    }
    _setValue_unbound(t, e) {
      (this.bind(), this.setValue(t, e));
    }
    bind() {
      let t = this.node,
        e = this.parsedPath,
        n = e.objectName,
        s = e.propertyName,
        r = e.propertyIndex;
      if (
        (t || ((t = i.findNode(this.rootNode, e.nodeName)), (this.node = t)),
        (this.getValue = this._getValue_unavailable),
        (this.setValue = this._setValue_unavailable),
        !t)
      ) {
        console.warn(
          "THREE.PropertyBinding: No target node found for track: " +
            this.path +
            ".",
        );
        return;
      }
      if (n) {
        let l = e.objectIndex;
        switch (n) {
          case "materials":
            if (!t.material) {
              console.error(
                "THREE.PropertyBinding: Can not bind to material as node does not have a material.",
                this,
              );
              return;
            }
            if (!t.material.materials) {
              console.error(
                "THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",
                this,
              );
              return;
            }
            t = t.material.materials;
            break;
          case "bones":
            if (!t.skeleton) {
              console.error(
                "THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",
                this,
              );
              return;
            }
            t = t.skeleton.bones;
            for (let h = 0; h < t.length; h++)
              if (t[h].name === l) {
                l = h;
                break;
              }
            break;
          case "map":
            if ("map" in t) {
              t = t.map;
              break;
            }
            if (!t.material) {
              console.error(
                "THREE.PropertyBinding: Can not bind to material as node does not have a material.",
                this,
              );
              return;
            }
            if (!t.material.map) {
              console.error(
                "THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",
                this,
              );
              return;
            }
            t = t.material.map;
            break;
          default:
            if (t[n] === void 0) {
              console.error(
                "THREE.PropertyBinding: Can not bind to objectName of node undefined.",
                this,
              );
              return;
            }
            t = t[n];
        }
        if (l !== void 0) {
          if (t[l] === void 0) {
            console.error(
              "THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",
              this,
              t,
            );
            return;
          }
          t = t[l];
        }
      }
      let o = t[s];
      if (o === void 0) {
        let l = e.nodeName;
        console.error(
          "THREE.PropertyBinding: Trying to update property for track: " +
            l +
            "." +
            s +
            " but it wasn't found.",
          t,
        );
        return;
      }
      let a = this.Versioning.None;
      ((this.targetObject = t),
        t.isMaterial === !0
          ? (a = this.Versioning.NeedsUpdate)
          : t.isObject3D === !0 &&
            (a = this.Versioning.MatrixWorldNeedsUpdate));
      let c = this.BindingType.Direct;
      if (r !== void 0) {
        if (s === "morphTargetInfluences") {
          if (!t.geometry) {
            console.error(
              "THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",
              this,
            );
            return;
          }
          if (!t.geometry.morphAttributes) {
            console.error(
              "THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",
              this,
            );
            return;
          }
          t.morphTargetDictionary[r] !== void 0 &&
            (r = t.morphTargetDictionary[r]);
        }
        ((c = this.BindingType.ArrayElement),
          (this.resolvedProperty = o),
          (this.propertyIndex = r));
      } else
        o.fromArray !== void 0 && o.toArray !== void 0
          ? ((c = this.BindingType.HasFromToArray), (this.resolvedProperty = o))
          : Array.isArray(o)
            ? ((c = this.BindingType.EntireArray), (this.resolvedProperty = o))
            : (this.propertyName = s);
      ((this.getValue = this.GetterByBindingType[c]),
        (this.setValue = this.SetterByBindingTypeAndVersioning[c][a]));
    }
    unbind() {
      ((this.node = null),
        (this.getValue = this._getValue_unbound),
        (this.setValue = this._setValue_unbound));
    }
  };
re.Composite = Oa;
re.prototype.BindingType = {
  Direct: 0,
  EntireArray: 1,
  ArrayElement: 2,
  HasFromToArray: 3,
};
re.prototype.Versioning = {
  None: 0,
  NeedsUpdate: 1,
  MatrixWorldNeedsUpdate: 2,
};
re.prototype.GetterByBindingType = [
  re.prototype._getValue_direct,
  re.prototype._getValue_array,
  re.prototype._getValue_arrayElement,
  re.prototype._getValue_toArray,
];
re.prototype.SetterByBindingTypeAndVersioning = [
  [
    re.prototype._setValue_direct,
    re.prototype._setValue_direct_setNeedsUpdate,
    re.prototype._setValue_direct_setMatrixWorldNeedsUpdate,
  ],
  [
    re.prototype._setValue_array,
    re.prototype._setValue_array_setNeedsUpdate,
    re.prototype._setValue_array_setMatrixWorldNeedsUpdate,
  ],
  [
    re.prototype._setValue_arrayElement,
    re.prototype._setValue_arrayElement_setNeedsUpdate,
    re.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate,
  ],
  [
    re.prototype._setValue_fromArray,
    re.prototype._setValue_fromArray_setNeedsUpdate,
    re.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate,
  ],
];
var h0 = new Float32Array(1);
var zn = class {
  constructor(t = 1, e = 0, n = 0) {
    ((this.radius = t), (this.phi = e), (this.theta = n));
  }
  set(t, e, n) {
    return ((this.radius = t), (this.phi = e), (this.theta = n), this);
  }
  copy(t) {
    return (
      (this.radius = t.radius),
      (this.phi = t.phi),
      (this.theta = t.theta),
      this
    );
  }
  makeSafe() {
    return ((this.phi = Ht(this.phi, 1e-6, Math.PI - 1e-6)), this);
  }
  setFromVector3(t) {
    return this.setFromCartesianCoords(t.x, t.y, t.z);
  }
  setFromCartesianCoords(t, e, n) {
    return (
      (this.radius = Math.sqrt(t * t + e * e + n * n)),
      this.radius === 0
        ? ((this.theta = 0), (this.phi = 0))
        : ((this.theta = Math.atan2(t, n)),
          (this.phi = Math.acos(Ht(e / this.radius, -1, 1)))),
      this
    );
  }
  clone() {
    return new this.constructor().copy(this);
  }
};
var Vs = class extends on {
  constructor(t, e = null) {
    (super(),
      (this.object = t),
      (this.domElement = e),
      (this.enabled = !0),
      (this.state = -1),
      (this.keys = {}),
      (this.mouseButtons = { LEFT: null, MIDDLE: null, RIGHT: null }),
      (this.touches = { ONE: null, TWO: null }));
  }
  connect(t) {
    if (t === void 0) {
      console.warn("THREE.Controls: connect() now requires an element.");
      return;
    }
    (this.domElement !== null && this.disconnect(), (this.domElement = t));
  }
  disconnect() {}
  dispose() {}
  update() {}
};
function cl(i, t, e, n) {
  let s = ud(n);
  switch (e) {
    case Ja:
      return i * t;
    case Ka:
      return ((i * t) / s.components) * s.byteLength;
    case co:
      return ((i * t) / s.components) * s.byteLength;
    case ja:
      return ((i * t * 2) / s.components) * s.byteLength;
    case ho:
      return ((i * t * 2) / s.components) * s.byteLength;
    case $a:
      return ((i * t * 3) / s.components) * s.byteLength;
    case Ye:
      return ((i * t * 4) / s.components) * s.byteLength;
    case uo:
      return ((i * t * 4) / s.components) * s.byteLength;
    case Ws:
    case Xs:
      return Math.floor((i + 3) / 4) * Math.floor((t + 3) / 4) * 8;
    case qs:
    case Ys:
      return Math.floor((i + 3) / 4) * Math.floor((t + 3) / 4) * 16;
    case po:
    case go:
      return (Math.max(i, 16) * Math.max(t, 8)) / 4;
    case fo:
    case mo:
      return (Math.max(i, 8) * Math.max(t, 8)) / 2;
    case _o:
    case xo:
      return Math.floor((i + 3) / 4) * Math.floor((t + 3) / 4) * 8;
    case yo:
      return Math.floor((i + 3) / 4) * Math.floor((t + 3) / 4) * 16;
    case vo:
      return Math.floor((i + 3) / 4) * Math.floor((t + 3) / 4) * 16;
    case Mo:
      return Math.floor((i + 4) / 5) * Math.floor((t + 3) / 4) * 16;
    case So:
      return Math.floor((i + 4) / 5) * Math.floor((t + 4) / 5) * 16;
    case bo:
      return Math.floor((i + 5) / 6) * Math.floor((t + 4) / 5) * 16;
    case Eo:
      return Math.floor((i + 5) / 6) * Math.floor((t + 5) / 6) * 16;
    case To:
      return Math.floor((i + 7) / 8) * Math.floor((t + 4) / 5) * 16;
    case wo:
      return Math.floor((i + 7) / 8) * Math.floor((t + 5) / 6) * 16;
    case Ao:
      return Math.floor((i + 7) / 8) * Math.floor((t + 7) / 8) * 16;
    case Ro:
      return Math.floor((i + 9) / 10) * Math.floor((t + 4) / 5) * 16;
    case Co:
      return Math.floor((i + 9) / 10) * Math.floor((t + 5) / 6) * 16;
    case Io:
      return Math.floor((i + 9) / 10) * Math.floor((t + 7) / 8) * 16;
    case Po:
      return Math.floor((i + 9) / 10) * Math.floor((t + 9) / 10) * 16;
    case Do:
      return Math.floor((i + 11) / 12) * Math.floor((t + 9) / 10) * 16;
    case Lo:
      return Math.floor((i + 11) / 12) * Math.floor((t + 11) / 12) * 16;
    case Uo:
    case No:
    case Fo:
      return Math.ceil(i / 4) * Math.ceil(t / 4) * 16;
    case Oo:
    case Bo:
      return Math.ceil(i / 4) * Math.ceil(t / 4) * 8;
    case zo:
    case ko:
      return Math.ceil(i / 4) * Math.ceil(t / 4) * 16;
  }
  throw new Error(`Unable to determine texture byte length for ${e} format.`);
}
function ud(i) {
  switch (i) {
    case nn:
    case Xa:
      return { byteLength: 1, components: 1 };
    case qi:
    case qa:
    case Yi:
      return { byteLength: 2, components: 1 };
    case ao:
    case lo:
      return { byteLength: 2, components: 4 };
    case Gn:
    case oo:
    case hn:
      return { byteLength: 4, components: 1 };
    case Ya:
    case Za:
      return { byteLength: 4, components: 3 };
  }
  throw new Error(`Unknown texture type ${i}.`);
}
typeof __THREE_DEVTOOLS__ < "u" &&
  __THREE_DEVTOOLS__.dispatchEvent(
    new CustomEvent("register", { detail: { revision: "180" } }),
  );
typeof window < "u" &&
  (window.__THREE__
    ? console.warn("WARNING: Multiple instances of Three.js being imported.")
    : (window.__THREE__ = "180"));
function bh() {
  let i = null,
    t = !1,
    e = null,
    n = null;
  function s(r, o) {
    (e(r, o), (n = i.requestAnimationFrame(s)));
  }
  return {
    start: function () {
      t !== !0 && e !== null && ((n = i.requestAnimationFrame(s)), (t = !0));
    },
    stop: function () {
      (i.cancelAnimationFrame(n), (t = !1));
    },
    setAnimationLoop: function (r) {
      e = r;
    },
    setContext: function (r) {
      i = r;
    },
  };
}
function yd(i) {
  let t = new WeakMap();
  function e(a, c) {
    let l = a.array,
      h = a.usage,
      u = l.byteLength,
      d = i.createBuffer();
    (i.bindBuffer(c, d), i.bufferData(c, l, h), a.onUploadCallback());
    let f;
    if (l instanceof Float32Array) f = i.FLOAT;
    else if (typeof Float16Array < "u" && l instanceof Float16Array)
      f = i.HALF_FLOAT;
    else if (l instanceof Uint16Array)
      a.isFloat16BufferAttribute ? (f = i.HALF_FLOAT) : (f = i.UNSIGNED_SHORT);
    else if (l instanceof Int16Array) f = i.SHORT;
    else if (l instanceof Uint32Array) f = i.UNSIGNED_INT;
    else if (l instanceof Int32Array) f = i.INT;
    else if (l instanceof Int8Array) f = i.BYTE;
    else if (l instanceof Uint8Array) f = i.UNSIGNED_BYTE;
    else if (l instanceof Uint8ClampedArray) f = i.UNSIGNED_BYTE;
    else
      throw new Error(
        "THREE.WebGLAttributes: Unsupported buffer data format: " + l,
      );
    return {
      buffer: d,
      type: f,
      bytesPerElement: l.BYTES_PER_ELEMENT,
      version: a.version,
      size: u,
    };
  }
  function n(a, c, l) {
    let h = c.array,
      u = c.updateRanges;
    if ((i.bindBuffer(l, a), u.length === 0)) i.bufferSubData(l, 0, h);
    else {
      u.sort((f, g) => f.start - g.start);
      let d = 0;
      for (let f = 1; f < u.length; f++) {
        let g = u[d],
          y = u[f];
        y.start <= g.start + g.count + 1
          ? (g.count = Math.max(g.count, y.start + y.count - g.start))
          : (++d, (u[d] = y));
      }
      u.length = d + 1;
      for (let f = 0, g = u.length; f < g; f++) {
        let y = u[f];
        i.bufferSubData(l, y.start * h.BYTES_PER_ELEMENT, h, y.start, y.count);
      }
      c.clearUpdateRanges();
    }
    c.onUploadCallback();
  }
  function s(a) {
    return (a.isInterleavedBufferAttribute && (a = a.data), t.get(a));
  }
  function r(a) {
    a.isInterleavedBufferAttribute && (a = a.data);
    let c = t.get(a);
    c && (i.deleteBuffer(c.buffer), t.delete(a));
  }
  function o(a, c) {
    if (
      (a.isInterleavedBufferAttribute && (a = a.data), a.isGLBufferAttribute)
    ) {
      let h = t.get(a);
      (!h || h.version < a.version) &&
        t.set(a, {
          buffer: a.buffer,
          type: a.type,
          bytesPerElement: a.elementSize,
          version: a.version,
        });
      return;
    }
    let l = t.get(a);
    if (l === void 0) t.set(a, e(a, c));
    else if (l.version < a.version) {
      if (l.size !== a.array.byteLength)
        throw new Error(
          "THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.",
        );
      (n(l.buffer, a, c), (l.version = a.version));
    }
  }
  return { get: s, remove: r, update: o };
}
var vd = `#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,
  Md = `#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,
  Sd = `#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,
  bd = `#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,
  Ed = `#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,
  Td = `#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,
  wd = `#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT )
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN )
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,
  Ad = `#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,
  Rd = `#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,
  Cd = `#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,
  Id = `vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,
  Pd = `vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,
  Dd = `float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,
  Ld = `#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,
  Ud = `#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,
  Nd = `#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,
  Fd = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,
  Od = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,
  Bd = `#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,
  zd = `#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,
  kd = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,
  Vd = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,
  Hd = `#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,
  Gd = `#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,
  Wd = `#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,
  Xd = `vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,
  qd = `#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,
  Yd = `#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,
  Zd = `#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,
  Jd = `#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,
  $d = "gl_FragColor = linearToOutputTexel( gl_FragColor );",
  Kd = `vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,
  jd = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,
  Qd = `#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif

#endif`,
  tf = `#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,
  ef = `#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS

		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,
  nf = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,
  sf = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,
  rf = `#ifdef USE_FOG
	varying float vFogDepth;
#endif`,
  of = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,
  af = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,
  lf = `#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,
  cf = `#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,
  hf = `LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,
  uf = `varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,
  df = `uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,
  ff = `#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,
  pf = `ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,
  mf = `varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,
  gf = `BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,
  _f = `varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,
  xf = `PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,
  yf = `struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,
  vf = `
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,
  Mf = `#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,
  Sf = `#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,
  bf = `#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,
  Ef = `#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,
  Tf = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,
  wf = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,
  Af = `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,
  Rf = `#ifdef USE_MAP
	uniform sampler2D map;
#endif`,
  Cf = `#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,
  If = `#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,
  Pf = `float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,
  Df = `#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,
  Lf = `#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,
  Uf = `#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,
  Nf = `#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,
  Ff = `#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,
  Of = `#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,
  Bf = `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,
  zf = `#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,
  kf = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,
  Vf = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,
  Hf = `#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,
  Gf = `#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,
  Wf = `#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,
  Xf = `#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,
  qf = `#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,
  Yf = `#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,
  Zf = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,
  Jf = `vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,
  $f = `#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,
  Kf = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,
  jf = `#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,
  Qf = `#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,
  tp = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,
  ep = `#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,
  np = `#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;

		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,
  ip = `#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,
  sp = `#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,
  rp = `float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,
  op = `#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,
  ap = `#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,
  lp = `#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,
  cp = `#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,
  hp = `float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,
  up = `#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,
  dp = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,
  fp = `#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,
  pp = `#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,
  mp = `#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,
  gp = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,
  _p = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,
  xp = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,
  yp = `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,
  vp = `varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,
  Mp = `uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  Sp = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,
  bp = `#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  Ep = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,
  Tp = `uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  wp = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,
  Ap = `#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,
  Rp = `#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,
  Cp = `#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,
  Ip = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,
  Pp = `uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  Dp = `uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
  Lp = `uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
  Up = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,
  Np = `uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  Fp = `#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
  Op = `#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  Bp = `#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,
  zp = `#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  kp = `#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,
  Vp = `#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,
  Hp = `#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
  Gp = `#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  Wp = `#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,
  Xp = `#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  qp = `#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
  Yp = `#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
  Zp = `uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,
  Jp = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
  $p = `#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
  Kp = `uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,
  jp = `uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
  Qp = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,
  Gt = {
    alphahash_fragment: vd,
    alphahash_pars_fragment: Md,
    alphamap_fragment: Sd,
    alphamap_pars_fragment: bd,
    alphatest_fragment: Ed,
    alphatest_pars_fragment: Td,
    aomap_fragment: wd,
    aomap_pars_fragment: Ad,
    batching_pars_vertex: Rd,
    batching_vertex: Cd,
    begin_vertex: Id,
    beginnormal_vertex: Pd,
    bsdfs: Dd,
    iridescence_fragment: Ld,
    bumpmap_pars_fragment: Ud,
    clipping_planes_fragment: Nd,
    clipping_planes_pars_fragment: Fd,
    clipping_planes_pars_vertex: Od,
    clipping_planes_vertex: Bd,
    color_fragment: zd,
    color_pars_fragment: kd,
    color_pars_vertex: Vd,
    color_vertex: Hd,
    common: Gd,
    cube_uv_reflection_fragment: Wd,
    defaultnormal_vertex: Xd,
    displacementmap_pars_vertex: qd,
    displacementmap_vertex: Yd,
    emissivemap_fragment: Zd,
    emissivemap_pars_fragment: Jd,
    colorspace_fragment: $d,
    colorspace_pars_fragment: Kd,
    envmap_fragment: jd,
    envmap_common_pars_fragment: Qd,
    envmap_pars_fragment: tf,
    envmap_pars_vertex: ef,
    envmap_physical_pars_fragment: ff,
    envmap_vertex: nf,
    fog_vertex: sf,
    fog_pars_vertex: rf,
    fog_fragment: of,
    fog_pars_fragment: af,
    gradientmap_pars_fragment: lf,
    lightmap_pars_fragment: cf,
    lights_lambert_fragment: hf,
    lights_lambert_pars_fragment: uf,
    lights_pars_begin: df,
    lights_toon_fragment: pf,
    lights_toon_pars_fragment: mf,
    lights_phong_fragment: gf,
    lights_phong_pars_fragment: _f,
    lights_physical_fragment: xf,
    lights_physical_pars_fragment: yf,
    lights_fragment_begin: vf,
    lights_fragment_maps: Mf,
    lights_fragment_end: Sf,
    logdepthbuf_fragment: bf,
    logdepthbuf_pars_fragment: Ef,
    logdepthbuf_pars_vertex: Tf,
    logdepthbuf_vertex: wf,
    map_fragment: Af,
    map_pars_fragment: Rf,
    map_particle_fragment: Cf,
    map_particle_pars_fragment: If,
    metalnessmap_fragment: Pf,
    metalnessmap_pars_fragment: Df,
    morphinstance_vertex: Lf,
    morphcolor_vertex: Uf,
    morphnormal_vertex: Nf,
    morphtarget_pars_vertex: Ff,
    morphtarget_vertex: Of,
    normal_fragment_begin: Bf,
    normal_fragment_maps: zf,
    normal_pars_fragment: kf,
    normal_pars_vertex: Vf,
    normal_vertex: Hf,
    normalmap_pars_fragment: Gf,
    clearcoat_normal_fragment_begin: Wf,
    clearcoat_normal_fragment_maps: Xf,
    clearcoat_pars_fragment: qf,
    iridescence_pars_fragment: Yf,
    opaque_fragment: Zf,
    packing: Jf,
    premultiplied_alpha_fragment: $f,
    project_vertex: Kf,
    dithering_fragment: jf,
    dithering_pars_fragment: Qf,
    roughnessmap_fragment: tp,
    roughnessmap_pars_fragment: ep,
    shadowmap_pars_fragment: np,
    shadowmap_pars_vertex: ip,
    shadowmap_vertex: sp,
    shadowmask_pars_fragment: rp,
    skinbase_vertex: op,
    skinning_pars_vertex: ap,
    skinning_vertex: lp,
    skinnormal_vertex: cp,
    specularmap_fragment: hp,
    specularmap_pars_fragment: up,
    tonemapping_fragment: dp,
    tonemapping_pars_fragment: fp,
    transmission_fragment: pp,
    transmission_pars_fragment: mp,
    uv_pars_fragment: gp,
    uv_pars_vertex: _p,
    uv_vertex: xp,
    worldpos_vertex: yp,
    background_vert: vp,
    background_frag: Mp,
    backgroundCube_vert: Sp,
    backgroundCube_frag: bp,
    cube_vert: Ep,
    cube_frag: Tp,
    depth_vert: wp,
    depth_frag: Ap,
    distanceRGBA_vert: Rp,
    distanceRGBA_frag: Cp,
    equirect_vert: Ip,
    equirect_frag: Pp,
    linedashed_vert: Dp,
    linedashed_frag: Lp,
    meshbasic_vert: Up,
    meshbasic_frag: Np,
    meshlambert_vert: Fp,
    meshlambert_frag: Op,
    meshmatcap_vert: Bp,
    meshmatcap_frag: zp,
    meshnormal_vert: kp,
    meshnormal_frag: Vp,
    meshphong_vert: Hp,
    meshphong_frag: Gp,
    meshphysical_vert: Wp,
    meshphysical_frag: Xp,
    meshtoon_vert: qp,
    meshtoon_frag: Yp,
    points_vert: Zp,
    points_frag: Jp,
    shadow_vert: $p,
    shadow_frag: Kp,
    sprite_vert: jp,
    sprite_frag: Qp,
  },
  ft = {
    common: {
      diffuse: { value: new qt(16777215) },
      opacity: { value: 1 },
      map: { value: null },
      mapTransform: { value: new zt() },
      alphaMap: { value: null },
      alphaMapTransform: { value: new zt() },
      alphaTest: { value: 0 },
    },
    specularmap: {
      specularMap: { value: null },
      specularMapTransform: { value: new zt() },
    },
    envmap: {
      envMap: { value: null },
      envMapRotation: { value: new zt() },
      flipEnvMap: { value: -1 },
      reflectivity: { value: 1 },
      ior: { value: 1.5 },
      refractionRatio: { value: 0.98 },
    },
    aomap: {
      aoMap: { value: null },
      aoMapIntensity: { value: 1 },
      aoMapTransform: { value: new zt() },
    },
    lightmap: {
      lightMap: { value: null },
      lightMapIntensity: { value: 1 },
      lightMapTransform: { value: new zt() },
    },
    bumpmap: {
      bumpMap: { value: null },
      bumpMapTransform: { value: new zt() },
      bumpScale: { value: 1 },
    },
    normalmap: {
      normalMap: { value: null },
      normalMapTransform: { value: new zt() },
      normalScale: { value: new lt(1, 1) },
    },
    displacementmap: {
      displacementMap: { value: null },
      displacementMapTransform: { value: new zt() },
      displacementScale: { value: 1 },
      displacementBias: { value: 0 },
    },
    emissivemap: {
      emissiveMap: { value: null },
      emissiveMapTransform: { value: new zt() },
    },
    metalnessmap: {
      metalnessMap: { value: null },
      metalnessMapTransform: { value: new zt() },
    },
    roughnessmap: {
      roughnessMap: { value: null },
      roughnessMapTransform: { value: new zt() },
    },
    gradientmap: { gradientMap: { value: null } },
    fog: {
      fogDensity: { value: 25e-5 },
      fogNear: { value: 1 },
      fogFar: { value: 2e3 },
      fogColor: { value: new qt(16777215) },
    },
    lights: {
      ambientLightColor: { value: [] },
      lightProbe: { value: [] },
      directionalLights: {
        value: [],
        properties: { direction: {}, color: {} },
      },
      directionalLightShadows: {
        value: [],
        properties: {
          shadowIntensity: 1,
          shadowBias: {},
          shadowNormalBias: {},
          shadowRadius: {},
          shadowMapSize: {},
        },
      },
      directionalShadowMap: { value: [] },
      directionalShadowMatrix: { value: [] },
      spotLights: {
        value: [],
        properties: {
          color: {},
          position: {},
          direction: {},
          distance: {},
          coneCos: {},
          penumbraCos: {},
          decay: {},
        },
      },
      spotLightShadows: {
        value: [],
        properties: {
          shadowIntensity: 1,
          shadowBias: {},
          shadowNormalBias: {},
          shadowRadius: {},
          shadowMapSize: {},
        },
      },
      spotLightMap: { value: [] },
      spotShadowMap: { value: [] },
      spotLightMatrix: { value: [] },
      pointLights: {
        value: [],
        properties: { color: {}, position: {}, decay: {}, distance: {} },
      },
      pointLightShadows: {
        value: [],
        properties: {
          shadowIntensity: 1,
          shadowBias: {},
          shadowNormalBias: {},
          shadowRadius: {},
          shadowMapSize: {},
          shadowCameraNear: {},
          shadowCameraFar: {},
        },
      },
      pointShadowMap: { value: [] },
      pointShadowMatrix: { value: [] },
      hemisphereLights: {
        value: [],
        properties: { direction: {}, skyColor: {}, groundColor: {} },
      },
      rectAreaLights: {
        value: [],
        properties: { color: {}, position: {}, width: {}, height: {} },
      },
      ltc_1: { value: null },
      ltc_2: { value: null },
    },
    points: {
      diffuse: { value: new qt(16777215) },
      opacity: { value: 1 },
      size: { value: 1 },
      scale: { value: 1 },
      map: { value: null },
      alphaMap: { value: null },
      alphaMapTransform: { value: new zt() },
      alphaTest: { value: 0 },
      uvTransform: { value: new zt() },
    },
    sprite: {
      diffuse: { value: new qt(16777215) },
      opacity: { value: 1 },
      center: { value: new lt(0.5, 0.5) },
      rotation: { value: 0 },
      map: { value: null },
      mapTransform: { value: new zt() },
      alphaMap: { value: null },
      alphaMapTransform: { value: new zt() },
      alphaTest: { value: 0 },
    },
  },
  un = {
    basic: {
      uniforms: Ee([
        ft.common,
        ft.specularmap,
        ft.envmap,
        ft.aomap,
        ft.lightmap,
        ft.fog,
      ]),
      vertexShader: Gt.meshbasic_vert,
      fragmentShader: Gt.meshbasic_frag,
    },
    lambert: {
      uniforms: Ee([
        ft.common,
        ft.specularmap,
        ft.envmap,
        ft.aomap,
        ft.lightmap,
        ft.emissivemap,
        ft.bumpmap,
        ft.normalmap,
        ft.displacementmap,
        ft.fog,
        ft.lights,
        { emissive: { value: new qt(0) } },
      ]),
      vertexShader: Gt.meshlambert_vert,
      fragmentShader: Gt.meshlambert_frag,
    },
    phong: {
      uniforms: Ee([
        ft.common,
        ft.specularmap,
        ft.envmap,
        ft.aomap,
        ft.lightmap,
        ft.emissivemap,
        ft.bumpmap,
        ft.normalmap,
        ft.displacementmap,
        ft.fog,
        ft.lights,
        {
          emissive: { value: new qt(0) },
          specular: { value: new qt(1118481) },
          shininess: { value: 30 },
        },
      ]),
      vertexShader: Gt.meshphong_vert,
      fragmentShader: Gt.meshphong_frag,
    },
    standard: {
      uniforms: Ee([
        ft.common,
        ft.envmap,
        ft.aomap,
        ft.lightmap,
        ft.emissivemap,
        ft.bumpmap,
        ft.normalmap,
        ft.displacementmap,
        ft.roughnessmap,
        ft.metalnessmap,
        ft.fog,
        ft.lights,
        {
          emissive: { value: new qt(0) },
          roughness: { value: 1 },
          metalness: { value: 0 },
          envMapIntensity: { value: 1 },
        },
      ]),
      vertexShader: Gt.meshphysical_vert,
      fragmentShader: Gt.meshphysical_frag,
    },
    toon: {
      uniforms: Ee([
        ft.common,
        ft.aomap,
        ft.lightmap,
        ft.emissivemap,
        ft.bumpmap,
        ft.normalmap,
        ft.displacementmap,
        ft.gradientmap,
        ft.fog,
        ft.lights,
        { emissive: { value: new qt(0) } },
      ]),
      vertexShader: Gt.meshtoon_vert,
      fragmentShader: Gt.meshtoon_frag,
    },
    matcap: {
      uniforms: Ee([
        ft.common,
        ft.bumpmap,
        ft.normalmap,
        ft.displacementmap,
        ft.fog,
        { matcap: { value: null } },
      ]),
      vertexShader: Gt.meshmatcap_vert,
      fragmentShader: Gt.meshmatcap_frag,
    },
    points: {
      uniforms: Ee([ft.points, ft.fog]),
      vertexShader: Gt.points_vert,
      fragmentShader: Gt.points_frag,
    },
    dashed: {
      uniforms: Ee([
        ft.common,
        ft.fog,
        {
          scale: { value: 1 },
          dashSize: { value: 1 },
          totalSize: { value: 2 },
        },
      ]),
      vertexShader: Gt.linedashed_vert,
      fragmentShader: Gt.linedashed_frag,
    },
    depth: {
      uniforms: Ee([ft.common, ft.displacementmap]),
      vertexShader: Gt.depth_vert,
      fragmentShader: Gt.depth_frag,
    },
    normal: {
      uniforms: Ee([
        ft.common,
        ft.bumpmap,
        ft.normalmap,
        ft.displacementmap,
        { opacity: { value: 1 } },
      ]),
      vertexShader: Gt.meshnormal_vert,
      fragmentShader: Gt.meshnormal_frag,
    },
    sprite: {
      uniforms: Ee([ft.sprite, ft.fog]),
      vertexShader: Gt.sprite_vert,
      fragmentShader: Gt.sprite_frag,
    },
    background: {
      uniforms: {
        uvTransform: { value: new zt() },
        t2D: { value: null },
        backgroundIntensity: { value: 1 },
      },
      vertexShader: Gt.background_vert,
      fragmentShader: Gt.background_frag,
    },
    backgroundCube: {
      uniforms: {
        envMap: { value: null },
        flipEnvMap: { value: -1 },
        backgroundBlurriness: { value: 0 },
        backgroundIntensity: { value: 1 },
        backgroundRotation: { value: new zt() },
      },
      vertexShader: Gt.backgroundCube_vert,
      fragmentShader: Gt.backgroundCube_frag,
    },
    cube: {
      uniforms: {
        tCube: { value: null },
        tFlip: { value: -1 },
        opacity: { value: 1 },
      },
      vertexShader: Gt.cube_vert,
      fragmentShader: Gt.cube_frag,
    },
    equirect: {
      uniforms: { tEquirect: { value: null } },
      vertexShader: Gt.equirect_vert,
      fragmentShader: Gt.equirect_frag,
    },
    distanceRGBA: {
      uniforms: Ee([
        ft.common,
        ft.displacementmap,
        {
          referencePosition: { value: new D() },
          nearDistance: { value: 1 },
          farDistance: { value: 1e3 },
        },
      ]),
      vertexShader: Gt.distanceRGBA_vert,
      fragmentShader: Gt.distanceRGBA_frag,
    },
    shadow: {
      uniforms: Ee([
        ft.lights,
        ft.fog,
        { color: { value: new qt(0) }, opacity: { value: 1 } },
      ]),
      vertexShader: Gt.shadow_vert,
      fragmentShader: Gt.shadow_frag,
    },
  };
un.physical = {
  uniforms: Ee([
    un.standard.uniforms,
    {
      clearcoat: { value: 0 },
      clearcoatMap: { value: null },
      clearcoatMapTransform: { value: new zt() },
      clearcoatNormalMap: { value: null },
      clearcoatNormalMapTransform: { value: new zt() },
      clearcoatNormalScale: { value: new lt(1, 1) },
      clearcoatRoughness: { value: 0 },
      clearcoatRoughnessMap: { value: null },
      clearcoatRoughnessMapTransform: { value: new zt() },
      dispersion: { value: 0 },
      iridescence: { value: 0 },
      iridescenceMap: { value: null },
      iridescenceMapTransform: { value: new zt() },
      iridescenceIOR: { value: 1.3 },
      iridescenceThicknessMinimum: { value: 100 },
      iridescenceThicknessMaximum: { value: 400 },
      iridescenceThicknessMap: { value: null },
      iridescenceThicknessMapTransform: { value: new zt() },
      sheen: { value: 0 },
      sheenColor: { value: new qt(0) },
      sheenColorMap: { value: null },
      sheenColorMapTransform: { value: new zt() },
      sheenRoughness: { value: 1 },
      sheenRoughnessMap: { value: null },
      sheenRoughnessMapTransform: { value: new zt() },
      transmission: { value: 0 },
      transmissionMap: { value: null },
      transmissionMapTransform: { value: new zt() },
      transmissionSamplerSize: { value: new lt() },
      transmissionSamplerMap: { value: null },
      thickness: { value: 0 },
      thicknessMap: { value: null },
      thicknessMapTransform: { value: new zt() },
      attenuationDistance: { value: 0 },
      attenuationColor: { value: new qt(0) },
      specularColor: { value: new qt(1, 1, 1) },
      specularColorMap: { value: null },
      specularColorMapTransform: { value: new zt() },
      specularIntensity: { value: 1 },
      specularIntensityMap: { value: null },
      specularIntensityMapTransform: { value: new zt() },
      anisotropyVector: { value: new lt() },
      anisotropyMap: { value: null },
      anisotropyMapTransform: { value: new zt() },
    },
  ]),
  vertexShader: Gt.meshphysical_vert,
  fragmentShader: Gt.meshphysical_frag,
};
var Vo = { r: 0, b: 0, g: 0 },
  ui = new tn(),
  tm = new ue();
function em(i, t, e, n, s, r, o) {
  let a = new qt(0),
    c = r === !0 ? 0 : 1,
    l,
    h,
    u = null,
    d = 0,
    f = null;
  function g(E) {
    let x = E.isScene === !0 ? E.background : null;
    return (
      x && x.isTexture && (x = (E.backgroundBlurriness > 0 ? e : t).get(x)),
      x
    );
  }
  function y(E) {
    let x = !1,
      M = g(E);
    M === null ? p(a, c) : M && M.isColor && (p(M, 1), (x = !0));
    let R = i.xr.getEnvironmentBlendMode();
    (R === "additive"
      ? n.buffers.color.setClear(0, 0, 0, 1, o)
      : R === "alpha-blend" && n.buffers.color.setClear(0, 0, 0, 0, o),
      (i.autoClear || x) &&
        (n.buffers.depth.setTest(!0),
        n.buffers.depth.setMask(!0),
        n.buffers.color.setMask(!0),
        i.clear(i.autoClearColor, i.autoClearDepth, i.autoClearStencil)));
  }
  function m(E, x) {
    let M = g(x);
    M && (M.isCubeTexture || M.mapping === Hs)
      ? (h === void 0 &&
          ((h = new ve(
            new Fn(1, 1, 1),
            new en({
              name: "BackgroundCubeMaterial",
              uniforms: hi(un.backgroundCube.uniforms),
              vertexShader: un.backgroundCube.vertexShader,
              fragmentShader: un.backgroundCube.fragmentShader,
              side: Re,
              depthTest: !1,
              depthWrite: !1,
              fog: !1,
              allowOverride: !1,
            }),
          )),
          h.geometry.deleteAttribute("normal"),
          h.geometry.deleteAttribute("uv"),
          (h.onBeforeRender = function (R, I, U) {
            this.matrixWorld.copyPosition(U.matrixWorld);
          }),
          Object.defineProperty(h.material, "envMap", {
            get: function () {
              return this.uniforms.envMap.value;
            },
          }),
          s.update(h)),
        ui.copy(x.backgroundRotation),
        (ui.x *= -1),
        (ui.y *= -1),
        (ui.z *= -1),
        M.isCubeTexture &&
          M.isRenderTargetTexture === !1 &&
          ((ui.y *= -1), (ui.z *= -1)),
        (h.material.uniforms.envMap.value = M),
        (h.material.uniforms.flipEnvMap.value =
          M.isCubeTexture && M.isRenderTargetTexture === !1 ? -1 : 1),
        (h.material.uniforms.backgroundBlurriness.value =
          x.backgroundBlurriness),
        (h.material.uniforms.backgroundIntensity.value = x.backgroundIntensity),
        h.material.uniforms.backgroundRotation.value.setFromMatrix4(
          tm.makeRotationFromEuler(ui),
        ),
        (h.material.toneMapped = Jt.getTransfer(M.colorSpace) !== jt),
        (u !== M || d !== M.version || f !== i.toneMapping) &&
          ((h.material.needsUpdate = !0),
          (u = M),
          (d = M.version),
          (f = i.toneMapping)),
        h.layers.enableAll(),
        E.unshift(h, h.geometry, h.material, 0, 0, null))
      : M &&
        M.isTexture &&
        (l === void 0 &&
          ((l = new ve(
            new si(2, 2),
            new en({
              name: "BackgroundMaterial",
              uniforms: hi(un.background.uniforms),
              vertexShader: un.background.vertexShader,
              fragmentShader: un.background.fragmentShader,
              side: Mn,
              depthTest: !1,
              depthWrite: !1,
              fog: !1,
              allowOverride: !1,
            }),
          )),
          l.geometry.deleteAttribute("normal"),
          Object.defineProperty(l.material, "map", {
            get: function () {
              return this.uniforms.t2D.value;
            },
          }),
          s.update(l)),
        (l.material.uniforms.t2D.value = M),
        (l.material.uniforms.backgroundIntensity.value = x.backgroundIntensity),
        (l.material.toneMapped = Jt.getTransfer(M.colorSpace) !== jt),
        M.matrixAutoUpdate === !0 && M.updateMatrix(),
        l.material.uniforms.uvTransform.value.copy(M.matrix),
        (u !== M || d !== M.version || f !== i.toneMapping) &&
          ((l.material.needsUpdate = !0),
          (u = M),
          (d = M.version),
          (f = i.toneMapping)),
        l.layers.enableAll(),
        E.unshift(l, l.geometry, l.material, 0, 0, null));
  }
  function p(E, x) {
    (E.getRGB(Vo, rl(i)), n.buffers.color.setClear(Vo.r, Vo.g, Vo.b, x, o));
  }
  function A() {
    (h !== void 0 && (h.geometry.dispose(), h.material.dispose(), (h = void 0)),
      l !== void 0 &&
        (l.geometry.dispose(), l.material.dispose(), (l = void 0)));
  }
  return {
    getClearColor: function () {
      return a;
    },
    setClearColor: function (E, x = 1) {
      (a.set(E), (c = x), p(a, c));
    },
    getClearAlpha: function () {
      return c;
    },
    setClearAlpha: function (E) {
      ((c = E), p(a, c));
    },
    render: y,
    addToRenderList: m,
    dispose: A,
  };
}
function nm(i, t) {
  let e = i.getParameter(i.MAX_VERTEX_ATTRIBS),
    n = {},
    s = d(null),
    r = s,
    o = !1;
  function a(v, P, V, G, $) {
    let Y = !1,
      q = u(G, V, P);
    (r !== q && ((r = q), l(r.object)),
      (Y = f(v, G, V, $)),
      Y && g(v, G, V, $),
      $ !== null && t.update($, i.ELEMENT_ARRAY_BUFFER),
      (Y || o) &&
        ((o = !1),
        x(v, P, V, G),
        $ !== null && i.bindBuffer(i.ELEMENT_ARRAY_BUFFER, t.get($).buffer)));
  }
  function c() {
    return i.createVertexArray();
  }
  function l(v) {
    return i.bindVertexArray(v);
  }
  function h(v) {
    return i.deleteVertexArray(v);
  }
  function u(v, P, V) {
    let G = V.wireframe === !0,
      $ = n[v.id];
    $ === void 0 && (($ = {}), (n[v.id] = $));
    let Y = $[P.id];
    Y === void 0 && ((Y = {}), ($[P.id] = Y));
    let q = Y[G];
    return (q === void 0 && ((q = d(c())), (Y[G] = q)), q);
  }
  function d(v) {
    let P = [],
      V = [],
      G = [];
    for (let $ = 0; $ < e; $++) ((P[$] = 0), (V[$] = 0), (G[$] = 0));
    return {
      geometry: null,
      program: null,
      wireframe: !1,
      newAttributes: P,
      enabledAttributes: V,
      attributeDivisors: G,
      object: v,
      attributes: {},
      index: null,
    };
  }
  function f(v, P, V, G) {
    let $ = r.attributes,
      Y = P.attributes,
      q = 0,
      st = V.getAttributes();
    for (let Z in st)
      if (st[Z].location >= 0) {
        let pt = $[Z],
          vt = Y[Z];
        if (
          (vt === void 0 &&
            (Z === "instanceMatrix" &&
              v.instanceMatrix &&
              (vt = v.instanceMatrix),
            Z === "instanceColor" && v.instanceColor && (vt = v.instanceColor)),
          pt === void 0 || pt.attribute !== vt || (vt && pt.data !== vt.data))
        )
          return !0;
        q++;
      }
    return r.attributesNum !== q || r.index !== G;
  }
  function g(v, P, V, G) {
    let $ = {},
      Y = P.attributes,
      q = 0,
      st = V.getAttributes();
    for (let Z in st)
      if (st[Z].location >= 0) {
        let pt = Y[Z];
        pt === void 0 &&
          (Z === "instanceMatrix" &&
            v.instanceMatrix &&
            (pt = v.instanceMatrix),
          Z === "instanceColor" && v.instanceColor && (pt = v.instanceColor));
        let vt = {};
        ((vt.attribute = pt),
          pt && pt.data && (vt.data = pt.data),
          ($[Z] = vt),
          q++);
      }
    ((r.attributes = $), (r.attributesNum = q), (r.index = G));
  }
  function y() {
    let v = r.newAttributes;
    for (let P = 0, V = v.length; P < V; P++) v[P] = 0;
  }
  function m(v) {
    p(v, 0);
  }
  function p(v, P) {
    let V = r.newAttributes,
      G = r.enabledAttributes,
      $ = r.attributeDivisors;
    ((V[v] = 1),
      G[v] === 0 && (i.enableVertexAttribArray(v), (G[v] = 1)),
      $[v] !== P && (i.vertexAttribDivisor(v, P), ($[v] = P)));
  }
  function A() {
    let v = r.newAttributes,
      P = r.enabledAttributes;
    for (let V = 0, G = P.length; V < G; V++)
      P[V] !== v[V] && (i.disableVertexAttribArray(V), (P[V] = 0));
  }
  function E(v, P, V, G, $, Y, q) {
    q === !0
      ? i.vertexAttribIPointer(v, P, V, $, Y)
      : i.vertexAttribPointer(v, P, V, G, $, Y);
  }
  function x(v, P, V, G) {
    y();
    let $ = G.attributes,
      Y = V.getAttributes(),
      q = P.defaultAttributeValues;
    for (let st in Y) {
      let Z = Y[st];
      if (Z.location >= 0) {
        let ut = $[st];
        if (
          (ut === void 0 &&
            (st === "instanceMatrix" &&
              v.instanceMatrix &&
              (ut = v.instanceMatrix),
            st === "instanceColor" &&
              v.instanceColor &&
              (ut = v.instanceColor)),
          ut !== void 0)
        ) {
          let pt = ut.normalized,
            vt = ut.itemSize,
            Ut = t.get(ut);
          if (Ut === void 0) continue;
          let kt = Ut.buffer,
            Zt = Ut.type,
            Yt = Ut.bytesPerElement,
            Q = Zt === i.INT || Zt === i.UNSIGNED_INT || ut.gpuType === oo;
          if (ut.isInterleavedBufferAttribute) {
            let nt = ut.data,
              yt = nt.stride,
              Et = ut.offset;
            if (nt.isInstancedInterleavedBuffer) {
              for (let St = 0; St < Z.locationSize; St++)
                p(Z.location + St, nt.meshPerAttribute);
              v.isInstancedMesh !== !0 &&
                G._maxInstanceCount === void 0 &&
                (G._maxInstanceCount = nt.meshPerAttribute * nt.count);
            } else
              for (let St = 0; St < Z.locationSize; St++) m(Z.location + St);
            i.bindBuffer(i.ARRAY_BUFFER, kt);
            for (let St = 0; St < Z.locationSize; St++)
              E(
                Z.location + St,
                vt / Z.locationSize,
                Zt,
                pt,
                yt * Yt,
                (Et + (vt / Z.locationSize) * St) * Yt,
                Q,
              );
          } else {
            if (ut.isInstancedBufferAttribute) {
              for (let nt = 0; nt < Z.locationSize; nt++)
                p(Z.location + nt, ut.meshPerAttribute);
              v.isInstancedMesh !== !0 &&
                G._maxInstanceCount === void 0 &&
                (G._maxInstanceCount = ut.meshPerAttribute * ut.count);
            } else
              for (let nt = 0; nt < Z.locationSize; nt++) m(Z.location + nt);
            i.bindBuffer(i.ARRAY_BUFFER, kt);
            for (let nt = 0; nt < Z.locationSize; nt++)
              E(
                Z.location + nt,
                vt / Z.locationSize,
                Zt,
                pt,
                vt * Yt,
                (vt / Z.locationSize) * nt * Yt,
                Q,
              );
          }
        } else if (q !== void 0) {
          let pt = q[st];
          if (pt !== void 0)
            switch (pt.length) {
              case 2:
                i.vertexAttrib2fv(Z.location, pt);
                break;
              case 3:
                i.vertexAttrib3fv(Z.location, pt);
                break;
              case 4:
                i.vertexAttrib4fv(Z.location, pt);
                break;
              default:
                i.vertexAttrib1fv(Z.location, pt);
            }
        }
      }
    }
    A();
  }
  function M() {
    U();
    for (let v in n) {
      let P = n[v];
      for (let V in P) {
        let G = P[V];
        for (let $ in G) (h(G[$].object), delete G[$]);
        delete P[V];
      }
      delete n[v];
    }
  }
  function R(v) {
    if (n[v.id] === void 0) return;
    let P = n[v.id];
    for (let V in P) {
      let G = P[V];
      for (let $ in G) (h(G[$].object), delete G[$]);
      delete P[V];
    }
    delete n[v.id];
  }
  function I(v) {
    for (let P in n) {
      let V = n[P];
      if (V[v.id] === void 0) continue;
      let G = V[v.id];
      for (let $ in G) (h(G[$].object), delete G[$]);
      delete V[v.id];
    }
  }
  function U() {
    (b(), (o = !0), r !== s && ((r = s), l(r.object)));
  }
  function b() {
    ((s.geometry = null), (s.program = null), (s.wireframe = !1));
  }
  return {
    setup: a,
    reset: U,
    resetDefaultState: b,
    dispose: M,
    releaseStatesOfGeometry: R,
    releaseStatesOfProgram: I,
    initAttributes: y,
    enableAttribute: m,
    disableUnusedAttributes: A,
  };
}
function im(i, t, e) {
  let n;
  function s(l) {
    n = l;
  }
  function r(l, h) {
    (i.drawArrays(n, l, h), e.update(h, n, 1));
  }
  function o(l, h, u) {
    u !== 0 && (i.drawArraysInstanced(n, l, h, u), e.update(h, n, u));
  }
  function a(l, h, u) {
    if (u === 0) return;
    t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n, l, 0, h, 0, u);
    let f = 0;
    for (let g = 0; g < u; g++) f += h[g];
    e.update(f, n, 1);
  }
  function c(l, h, u, d) {
    if (u === 0) return;
    let f = t.get("WEBGL_multi_draw");
    if (f === null) for (let g = 0; g < l.length; g++) o(l[g], h[g], d[g]);
    else {
      f.multiDrawArraysInstancedWEBGL(n, l, 0, h, 0, d, 0, u);
      let g = 0;
      for (let y = 0; y < u; y++) g += h[y] * d[y];
      e.update(g, n, 1);
    }
  }
  ((this.setMode = s),
    (this.render = r),
    (this.renderInstances = o),
    (this.renderMultiDraw = a),
    (this.renderMultiDrawInstances = c));
}
function sm(i, t, e, n) {
  let s;
  function r() {
    if (s !== void 0) return s;
    if (t.has("EXT_texture_filter_anisotropic") === !0) {
      let I = t.get("EXT_texture_filter_anisotropic");
      s = i.getParameter(I.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    } else s = 0;
    return s;
  }
  function o(I) {
    return !(
      I !== Ye &&
      n.convert(I) !== i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT)
    );
  }
  function a(I) {
    let U =
      I === Yi &&
      (t.has("EXT_color_buffer_half_float") || t.has("EXT_color_buffer_float"));
    return !(
      I !== nn &&
      n.convert(I) !== i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE) &&
      I !== hn &&
      !U
    );
  }
  function c(I) {
    if (I === "highp") {
      if (
        i.getShaderPrecisionFormat(i.VERTEX_SHADER, i.HIGH_FLOAT).precision >
          0 &&
        i.getShaderPrecisionFormat(i.FRAGMENT_SHADER, i.HIGH_FLOAT).precision >
          0
      )
        return "highp";
      I = "mediump";
    }
    return I === "mediump" &&
      i.getShaderPrecisionFormat(i.VERTEX_SHADER, i.MEDIUM_FLOAT).precision >
        0 &&
      i.getShaderPrecisionFormat(i.FRAGMENT_SHADER, i.MEDIUM_FLOAT).precision >
        0
      ? "mediump"
      : "lowp";
  }
  let l = e.precision !== void 0 ? e.precision : "highp",
    h = c(l);
  h !== l &&
    (console.warn(
      "THREE.WebGLRenderer:",
      l,
      "not supported, using",
      h,
      "instead.",
    ),
    (l = h));
  let u = e.logarithmicDepthBuffer === !0,
    d = e.reversedDepthBuffer === !0 && t.has("EXT_clip_control"),
    f = i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),
    g = i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
    y = i.getParameter(i.MAX_TEXTURE_SIZE),
    m = i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),
    p = i.getParameter(i.MAX_VERTEX_ATTRIBS),
    A = i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),
    E = i.getParameter(i.MAX_VARYING_VECTORS),
    x = i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),
    M = g > 0,
    R = i.getParameter(i.MAX_SAMPLES);
  return {
    isWebGL2: !0,
    getMaxAnisotropy: r,
    getMaxPrecision: c,
    textureFormatReadable: o,
    textureTypeReadable: a,
    precision: l,
    logarithmicDepthBuffer: u,
    reversedDepthBuffer: d,
    maxTextures: f,
    maxVertexTextures: g,
    maxTextureSize: y,
    maxCubemapSize: m,
    maxAttributes: p,
    maxVertexUniforms: A,
    maxVaryings: E,
    maxFragmentUniforms: x,
    vertexTextures: M,
    maxSamples: R,
  };
}
function rm(i) {
  let t = this,
    e = null,
    n = 0,
    s = !1,
    r = !1,
    o = new We(),
    a = new zt(),
    c = { value: null, needsUpdate: !1 };
  ((this.uniform = c),
    (this.numPlanes = 0),
    (this.numIntersection = 0),
    (this.init = function (u, d) {
      let f = u.length !== 0 || d || n !== 0 || s;
      return ((s = d), (n = u.length), f);
    }),
    (this.beginShadows = function () {
      ((r = !0), h(null));
    }),
    (this.endShadows = function () {
      r = !1;
    }),
    (this.setGlobalState = function (u, d) {
      e = h(u, d, 0);
    }),
    (this.setState = function (u, d, f) {
      let g = u.clippingPlanes,
        y = u.clipIntersection,
        m = u.clipShadows,
        p = i.get(u);
      if (!s || g === null || g.length === 0 || (r && !m)) r ? h(null) : l();
      else {
        let A = r ? 0 : n,
          E = A * 4,
          x = p.clippingState || null;
        ((c.value = x), (x = h(g, d, E, f)));
        for (let M = 0; M !== E; ++M) x[M] = e[M];
        ((p.clippingState = x),
          (this.numIntersection = y ? this.numPlanes : 0),
          (this.numPlanes += A));
      }
    }));
  function l() {
    (c.value !== e && ((c.value = e), (c.needsUpdate = n > 0)),
      (t.numPlanes = n),
      (t.numIntersection = 0));
  }
  function h(u, d, f, g) {
    let y = u !== null ? u.length : 0,
      m = null;
    if (y !== 0) {
      if (((m = c.value), g !== !0 || m === null)) {
        let p = f + y * 4,
          A = d.matrixWorldInverse;
        (a.getNormalMatrix(A),
          (m === null || m.length < p) && (m = new Float32Array(p)));
        for (let E = 0, x = f; E !== y; ++E, x += 4)
          (o.copy(u[E]).applyMatrix4(A, a),
            o.normal.toArray(m, x),
            (m[x + 3] = o.constant));
      }
      ((c.value = m), (c.needsUpdate = !0));
    }
    return ((t.numPlanes = y), (t.numIntersection = 0), m);
  }
}
function om(i) {
  let t = new WeakMap();
  function e(o, a) {
    return (a === io ? (o.mapping = ai) : a === so && (o.mapping = li), o);
  }
  function n(o) {
    if (o && o.isTexture) {
      let a = o.mapping;
      if (a === io || a === so)
        if (t.has(o)) {
          let c = t.get(o).texture;
          return e(c, o.mapping);
        } else {
          let c = o.image;
          if (c && c.height > 0) {
            let l = new Cr(c.height);
            return (
              l.fromEquirectangularTexture(i, o),
              t.set(o, l),
              o.addEventListener("dispose", s),
              e(l.texture, o.mapping)
            );
          } else return null;
        }
    }
    return o;
  }
  function s(o) {
    let a = o.target;
    a.removeEventListener("dispose", s);
    let c = t.get(a);
    c !== void 0 && (t.delete(a), c.dispose());
  }
  function r() {
    t = new WeakMap();
  }
  return { get: n, dispose: r };
}
var Ki = 4,
  th = [0.125, 0.215, 0.35, 0.446, 0.526, 0.582],
  pi = 20,
  hl = new oi(),
  eh = new qt(),
  ul = null,
  dl = 0,
  fl = 0,
  pl = !1,
  fi = (1 + Math.sqrt(5)) / 2,
  $i = 1 / fi,
  nh = [
    new D(-fi, $i, 0),
    new D(fi, $i, 0),
    new D(-$i, 0, fi),
    new D($i, 0, fi),
    new D(0, fi, -$i),
    new D(0, fi, $i),
    new D(-1, 1, -1),
    new D(1, 1, -1),
    new D(-1, 1, 1),
    new D(1, 1, 1),
  ],
  am = new D(),
  Wo = class {
    constructor(t) {
      ((this._renderer = t),
        (this._pingPongRenderTarget = null),
        (this._lodMax = 0),
        (this._cubeSize = 0),
        (this._lodPlanes = []),
        (this._sizeLods = []),
        (this._sigmas = []),
        (this._blurMaterial = null),
        (this._cubemapMaterial = null),
        (this._equirectMaterial = null),
        this._compileMaterial(this._blurMaterial));
    }
    fromScene(t, e = 0, n = 0.1, s = 100, r = {}) {
      let { size: o = 256, position: a = am } = r;
      ((ul = this._renderer.getRenderTarget()),
        (dl = this._renderer.getActiveCubeFace()),
        (fl = this._renderer.getActiveMipmapLevel()),
        (pl = this._renderer.xr.enabled),
        (this._renderer.xr.enabled = !1),
        this._setSize(o));
      let c = this._allocateTargets();
      return (
        (c.depthBuffer = !0),
        this._sceneToCubeUV(t, n, s, c, a),
        e > 0 && this._blur(c, 0, 0, e),
        this._applyPMREM(c),
        this._cleanup(c),
        c
      );
    }
    fromEquirectangular(t, e = null) {
      return this._fromTexture(t, e);
    }
    fromCubemap(t, e = null) {
      return this._fromTexture(t, e);
    }
    compileCubemapShader() {
      this._cubemapMaterial === null &&
        ((this._cubemapMaterial = rh()),
        this._compileMaterial(this._cubemapMaterial));
    }
    compileEquirectangularShader() {
      this._equirectMaterial === null &&
        ((this._equirectMaterial = sh()),
        this._compileMaterial(this._equirectMaterial));
    }
    dispose() {
      (this._dispose(),
        this._cubemapMaterial !== null && this._cubemapMaterial.dispose(),
        this._equirectMaterial !== null && this._equirectMaterial.dispose());
    }
    _setSize(t) {
      ((this._lodMax = Math.floor(Math.log2(t))),
        (this._cubeSize = Math.pow(2, this._lodMax)));
    }
    _dispose() {
      (this._blurMaterial !== null && this._blurMaterial.dispose(),
        this._pingPongRenderTarget !== null &&
          this._pingPongRenderTarget.dispose());
      for (let t = 0; t < this._lodPlanes.length; t++)
        this._lodPlanes[t].dispose();
    }
    _cleanup(t) {
      (this._renderer.setRenderTarget(ul, dl, fl),
        (this._renderer.xr.enabled = pl),
        (t.scissorTest = !1),
        Ho(t, 0, 0, t.width, t.height));
    }
    _fromTexture(t, e) {
      (t.mapping === ai || t.mapping === li
        ? this._setSize(
            t.image.length === 0
              ? 16
              : t.image[0].width || t.image[0].image.width,
          )
        : this._setSize(t.image.width / 4),
        (ul = this._renderer.getRenderTarget()),
        (dl = this._renderer.getActiveCubeFace()),
        (fl = this._renderer.getActiveMipmapLevel()),
        (pl = this._renderer.xr.enabled),
        (this._renderer.xr.enabled = !1));
      let n = e || this._allocateTargets();
      return (
        this._textureToCubeUV(t, n),
        this._applyPMREM(n),
        this._cleanup(n),
        n
      );
    }
    _allocateTargets() {
      let t = 3 * Math.max(this._cubeSize, 112),
        e = 4 * this._cubeSize,
        n = {
          magFilter: Qe,
          minFilter: Qe,
          generateMipmaps: !1,
          type: Yi,
          format: Ye,
          colorSpace: ei,
          depthBuffer: !1,
        },
        s = ih(t, e, n);
      if (
        this._pingPongRenderTarget === null ||
        this._pingPongRenderTarget.width !== t ||
        this._pingPongRenderTarget.height !== e
      ) {
        (this._pingPongRenderTarget !== null && this._dispose(),
          (this._pingPongRenderTarget = ih(t, e, n)));
        let { _lodMax: r } = this;
        (({
          sizeLods: this._sizeLods,
          lodPlanes: this._lodPlanes,
          sigmas: this._sigmas,
        } = lm(r)),
          (this._blurMaterial = cm(r, t, e)));
      }
      return s;
    }
    _compileMaterial(t) {
      let e = new ve(this._lodPlanes[0], t);
      this._renderer.compile(e, hl);
    }
    _sceneToCubeUV(t, e, n, s, r) {
      let c = new Ie(90, 1, e, n),
        l = [1, -1, 1, 1, 1, 1],
        h = [1, 1, 1, -1, -1, -1],
        u = this._renderer,
        d = u.autoClear,
        f = u.toneMapping;
      (u.getClearColor(eh),
        (u.toneMapping = En),
        (u.autoClear = !1),
        u.state.buffers.depth.getReversed() &&
          (u.setRenderTarget(s), u.clearDepth(), u.setRenderTarget(null)));
      let y = new xs({
          name: "PMREM.Background",
          side: Re,
          depthWrite: !1,
          depthTest: !1,
        }),
        m = new ve(new Fn(), y),
        p = !1,
        A = t.background;
      A
        ? A.isColor && (y.color.copy(A), (t.background = null), (p = !0))
        : (y.color.copy(eh), (p = !0));
      for (let E = 0; E < 6; E++) {
        let x = E % 3;
        x === 0
          ? (c.up.set(0, l[E], 0),
            c.position.set(r.x, r.y, r.z),
            c.lookAt(r.x + h[E], r.y, r.z))
          : x === 1
            ? (c.up.set(0, 0, l[E]),
              c.position.set(r.x, r.y, r.z),
              c.lookAt(r.x, r.y + h[E], r.z))
            : (c.up.set(0, l[E], 0),
              c.position.set(r.x, r.y, r.z),
              c.lookAt(r.x, r.y, r.z + h[E]));
        let M = this._cubeSize;
        (Ho(s, x * M, E > 2 ? M : 0, M, M),
          u.setRenderTarget(s),
          p && u.render(m, c),
          u.render(t, c));
      }
      (m.geometry.dispose(),
        m.material.dispose(),
        (u.toneMapping = f),
        (u.autoClear = d),
        (t.background = A));
    }
    _textureToCubeUV(t, e) {
      let n = this._renderer,
        s = t.mapping === ai || t.mapping === li;
      s
        ? (this._cubemapMaterial === null && (this._cubemapMaterial = rh()),
          (this._cubemapMaterial.uniforms.flipEnvMap.value =
            t.isRenderTargetTexture === !1 ? -1 : 1))
        : this._equirectMaterial === null && (this._equirectMaterial = sh());
      let r = s ? this._cubemapMaterial : this._equirectMaterial,
        o = new ve(this._lodPlanes[0], r),
        a = r.uniforms;
      a.envMap.value = t;
      let c = this._cubeSize;
      (Ho(e, 0, 0, 3 * c, 2 * c), n.setRenderTarget(e), n.render(o, hl));
    }
    _applyPMREM(t) {
      let e = this._renderer,
        n = e.autoClear;
      e.autoClear = !1;
      let s = this._lodPlanes.length;
      for (let r = 1; r < s; r++) {
        let o = Math.sqrt(
            this._sigmas[r] * this._sigmas[r] -
              this._sigmas[r - 1] * this._sigmas[r - 1],
          ),
          a = nh[(s - r - 1) % nh.length];
        this._blur(t, r - 1, r, o, a);
      }
      e.autoClear = n;
    }
    _blur(t, e, n, s, r) {
      let o = this._pingPongRenderTarget;
      (this._halfBlur(t, o, e, n, s, "latitudinal", r),
        this._halfBlur(o, t, n, n, s, "longitudinal", r));
    }
    _halfBlur(t, e, n, s, r, o, a) {
      let c = this._renderer,
        l = this._blurMaterial;
      o !== "latitudinal" &&
        o !== "longitudinal" &&
        console.error(
          "blur direction must be either latitudinal or longitudinal!",
        );
      let h = 3,
        u = new ve(this._lodPlanes[s], l),
        d = l.uniforms,
        f = this._sizeLods[n] - 1,
        g = isFinite(r) ? Math.PI / (2 * f) : (2 * Math.PI) / (2 * pi - 1),
        y = r / g,
        m = isFinite(r) ? 1 + Math.floor(h * y) : pi;
      m > pi &&
        console.warn(
          `sigmaRadians, ${r}, is too large and will clip, as it requested ${m} samples when the maximum is set to ${pi}`,
        );
      let p = [],
        A = 0;
      for (let I = 0; I < pi; ++I) {
        let U = I / y,
          b = Math.exp((-U * U) / 2);
        (p.push(b), I === 0 ? (A += b) : I < m && (A += 2 * b));
      }
      for (let I = 0; I < p.length; I++) p[I] = p[I] / A;
      ((d.envMap.value = t.texture),
        (d.samples.value = m),
        (d.weights.value = p),
        (d.latitudinal.value = o === "latitudinal"),
        a && (d.poleAxis.value = a));
      let { _lodMax: E } = this;
      ((d.dTheta.value = g), (d.mipInt.value = E - n));
      let x = this._sizeLods[s],
        M = 3 * x * (s > E - Ki ? s - E + Ki : 0),
        R = 4 * (this._cubeSize - x);
      (Ho(e, M, R, 3 * x, 2 * x), c.setRenderTarget(e), c.render(u, hl));
    }
  };
function lm(i) {
  let t = [],
    e = [],
    n = [],
    s = i,
    r = i - Ki + 1 + th.length;
  for (let o = 0; o < r; o++) {
    let a = Math.pow(2, s);
    e.push(a);
    let c = 1 / a;
    (o > i - Ki ? (c = th[o - i + Ki - 1]) : o === 0 && (c = 0), n.push(c));
    let l = 1 / (a - 2),
      h = -l,
      u = 1 + l,
      d = [h, h, u, h, u, u, h, h, u, u, h, u],
      f = 6,
      g = 6,
      y = 3,
      m = 2,
      p = 1,
      A = new Float32Array(y * g * f),
      E = new Float32Array(m * g * f),
      x = new Float32Array(p * g * f);
    for (let R = 0; R < f; R++) {
      let I = ((R % 3) * 2) / 3 - 1,
        U = R > 2 ? 0 : -1,
        b = [
          I,
          U,
          0,
          I + 2 / 3,
          U,
          0,
          I + 2 / 3,
          U + 1,
          0,
          I,
          U,
          0,
          I + 2 / 3,
          U + 1,
          0,
          I,
          U + 1,
          0,
        ];
      (A.set(b, y * g * R), E.set(d, m * g * R));
      let v = [R, R, R, R, R, R];
      x.set(v, p * g * R);
    }
    let M = new Le();
    (M.setAttribute("position", new Ae(A, y)),
      M.setAttribute("uv", new Ae(E, m)),
      M.setAttribute("faceIndex", new Ae(x, p)),
      t.push(M),
      s > Ki && s--);
  }
  return { lodPlanes: t, sizeLods: e, sigmas: n };
}
function ih(i, t, e) {
  let n = new an(i, t, e);
  return (
    (n.texture.mapping = Hs),
    (n.texture.name = "PMREM.cubeUv"),
    (n.scissorTest = !0),
    n
  );
}
function Ho(i, t, e, n, s) {
  (i.viewport.set(t, e, n, s), i.scissor.set(t, e, n, s));
}
function cm(i, t, e) {
  let n = new Float32Array(pi),
    s = new D(0, 1, 0);
  return new en({
    name: "SphericalGaussianBlur",
    defines: {
      n: pi,
      CUBEUV_TEXEL_WIDTH: 1 / t,
      CUBEUV_TEXEL_HEIGHT: 1 / e,
      CUBEUV_MAX_MIP: `${i}.0`,
    },
    uniforms: {
      envMap: { value: null },
      samples: { value: 1 },
      weights: { value: n },
      latitudinal: { value: !1 },
      dTheta: { value: 0 },
      mipInt: { value: 0 },
      poleAxis: { value: s },
    },
    vertexShader: El(),
    fragmentShader: `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,
    blending: bn,
    depthTest: !1,
    depthWrite: !1,
  });
}
function sh() {
  return new en({
    name: "EquirectangularToCubeUV",
    uniforms: { envMap: { value: null } },
    vertexShader: El(),
    fragmentShader: `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,
    blending: bn,
    depthTest: !1,
    depthWrite: !1,
  });
}
function rh() {
  return new en({
    name: "CubemapToCubeUV",
    uniforms: { envMap: { value: null }, flipEnvMap: { value: -1 } },
    vertexShader: El(),
    fragmentShader: `

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,
    blending: bn,
    depthTest: !1,
    depthWrite: !1,
  });
}
function El() {
  return `

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`;
}
function hm(i) {
  let t = new WeakMap(),
    e = null;
  function n(a) {
    if (a && a.isTexture) {
      let c = a.mapping,
        l = c === io || c === so,
        h = c === ai || c === li;
      if (l || h) {
        let u = t.get(a),
          d = u !== void 0 ? u.texture.pmremVersion : 0;
        if (a.isRenderTargetTexture && a.pmremVersion !== d)
          return (
            e === null && (e = new Wo(i)),
            (u = l ? e.fromEquirectangular(a, u) : e.fromCubemap(a, u)),
            (u.texture.pmremVersion = a.pmremVersion),
            t.set(a, u),
            u.texture
          );
        if (u !== void 0) return u.texture;
        {
          let f = a.image;
          return (l && f && f.height > 0) || (h && f && s(f))
            ? (e === null && (e = new Wo(i)),
              (u = l ? e.fromEquirectangular(a) : e.fromCubemap(a)),
              (u.texture.pmremVersion = a.pmremVersion),
              t.set(a, u),
              a.addEventListener("dispose", r),
              u.texture)
            : null;
        }
      }
    }
    return a;
  }
  function s(a) {
    let c = 0,
      l = 6;
    for (let h = 0; h < l; h++) a[h] !== void 0 && c++;
    return c === l;
  }
  function r(a) {
    let c = a.target;
    c.removeEventListener("dispose", r);
    let l = t.get(c);
    l !== void 0 && (t.delete(c), l.dispose());
  }
  function o() {
    ((t = new WeakMap()), e !== null && (e.dispose(), (e = null)));
  }
  return { get: n, dispose: o };
}
function um(i) {
  let t = {};
  function e(n) {
    if (t[n] !== void 0) return t[n];
    let s;
    switch (n) {
      case "WEBGL_depth_texture":
        s =
          i.getExtension("WEBGL_depth_texture") ||
          i.getExtension("MOZ_WEBGL_depth_texture") ||
          i.getExtension("WEBKIT_WEBGL_depth_texture");
        break;
      case "EXT_texture_filter_anisotropic":
        s =
          i.getExtension("EXT_texture_filter_anisotropic") ||
          i.getExtension("MOZ_EXT_texture_filter_anisotropic") ||
          i.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
        break;
      case "WEBGL_compressed_texture_s3tc":
        s =
          i.getExtension("WEBGL_compressed_texture_s3tc") ||
          i.getExtension("MOZ_WEBGL_compressed_texture_s3tc") ||
          i.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");
        break;
      case "WEBGL_compressed_texture_pvrtc":
        s =
          i.getExtension("WEBGL_compressed_texture_pvrtc") ||
          i.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");
        break;
      default:
        s = i.getExtension(n);
    }
    return ((t[n] = s), s);
  }
  return {
    has: function (n) {
      return e(n) !== null;
    },
    init: function () {
      (e("EXT_color_buffer_float"),
        e("WEBGL_clip_cull_distance"),
        e("OES_texture_float_linear"),
        e("EXT_color_buffer_half_float"),
        e("WEBGL_multisampled_render_to_texture"),
        e("WEBGL_render_shared_exponent"));
    },
    get: function (n) {
      let s = e(n);
      return (
        s === null &&
          Li("THREE.WebGLRenderer: " + n + " extension not supported."),
        s
      );
    },
  };
}
function dm(i, t, e, n) {
  let s = {},
    r = new WeakMap();
  function o(u) {
    let d = u.target;
    d.index !== null && t.remove(d.index);
    for (let g in d.attributes) t.remove(d.attributes[g]);
    (d.removeEventListener("dispose", o), delete s[d.id]);
    let f = r.get(d);
    (f && (t.remove(f), r.delete(d)),
      n.releaseStatesOfGeometry(d),
      d.isInstancedBufferGeometry === !0 && delete d._maxInstanceCount,
      e.memory.geometries--);
  }
  function a(u, d) {
    return (
      s[d.id] === !0 ||
        (d.addEventListener("dispose", o),
        (s[d.id] = !0),
        e.memory.geometries++),
      d
    );
  }
  function c(u) {
    let d = u.attributes;
    for (let f in d) t.update(d[f], i.ARRAY_BUFFER);
  }
  function l(u) {
    let d = [],
      f = u.index,
      g = u.attributes.position,
      y = 0;
    if (f !== null) {
      let A = f.array;
      y = f.version;
      for (let E = 0, x = A.length; E < x; E += 3) {
        let M = A[E + 0],
          R = A[E + 1],
          I = A[E + 2];
        d.push(M, R, R, I, I, M);
      }
    } else if (g !== void 0) {
      let A = g.array;
      y = g.version;
      for (let E = 0, x = A.length / 3 - 1; E < x; E += 3) {
        let M = E + 0,
          R = E + 1,
          I = E + 2;
        d.push(M, R, R, I, I, M);
      }
    } else return;
    let m = new (sl(d) ? vs : ys)(d, 1);
    m.version = y;
    let p = r.get(u);
    (p && t.remove(p), r.set(u, m));
  }
  function h(u) {
    let d = r.get(u);
    if (d) {
      let f = u.index;
      f !== null && d.version < f.version && l(u);
    } else l(u);
    return r.get(u);
  }
  return { get: a, update: c, getWireframeAttribute: h };
}
function fm(i, t, e) {
  let n;
  function s(d) {
    n = d;
  }
  let r, o;
  function a(d) {
    ((r = d.type), (o = d.bytesPerElement));
  }
  function c(d, f) {
    (i.drawElements(n, f, r, d * o), e.update(f, n, 1));
  }
  function l(d, f, g) {
    g !== 0 && (i.drawElementsInstanced(n, f, r, d * o, g), e.update(f, n, g));
  }
  function h(d, f, g) {
    if (g === 0) return;
    t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n, f, 0, r, d, 0, g);
    let m = 0;
    for (let p = 0; p < g; p++) m += f[p];
    e.update(m, n, 1);
  }
  function u(d, f, g, y) {
    if (g === 0) return;
    let m = t.get("WEBGL_multi_draw");
    if (m === null) for (let p = 0; p < d.length; p++) l(d[p] / o, f[p], y[p]);
    else {
      m.multiDrawElementsInstancedWEBGL(n, f, 0, r, d, 0, y, 0, g);
      let p = 0;
      for (let A = 0; A < g; A++) p += f[A] * y[A];
      e.update(p, n, 1);
    }
  }
  ((this.setMode = s),
    (this.setIndex = a),
    (this.render = c),
    (this.renderInstances = l),
    (this.renderMultiDraw = h),
    (this.renderMultiDrawInstances = u));
}
function pm(i) {
  let t = { geometries: 0, textures: 0 },
    e = { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 };
  function n(r, o, a) {
    switch ((e.calls++, o)) {
      case i.TRIANGLES:
        e.triangles += a * (r / 3);
        break;
      case i.LINES:
        e.lines += a * (r / 2);
        break;
      case i.LINE_STRIP:
        e.lines += a * (r - 1);
        break;
      case i.LINE_LOOP:
        e.lines += a * r;
        break;
      case i.POINTS:
        e.points += a * r;
        break;
      default:
        console.error("THREE.WebGLInfo: Unknown draw mode:", o);
        break;
    }
  }
  function s() {
    ((e.calls = 0), (e.triangles = 0), (e.points = 0), (e.lines = 0));
  }
  return {
    memory: t,
    render: e,
    programs: null,
    autoReset: !0,
    reset: s,
    update: n,
  };
}
function mm(i, t, e) {
  let n = new WeakMap(),
    s = new ce();
  function r(o, a, c) {
    let l = o.morphTargetInfluences,
      h =
        a.morphAttributes.position ||
        a.morphAttributes.normal ||
        a.morphAttributes.color,
      u = h !== void 0 ? h.length : 0,
      d = n.get(a);
    if (d === void 0 || d.count !== u) {
      let b = function () {
        (I.dispose(), n.delete(a), a.removeEventListener("dispose", b));
      };
      d !== void 0 && d.texture.dispose();
      let f = a.morphAttributes.position !== void 0,
        g = a.morphAttributes.normal !== void 0,
        y = a.morphAttributes.color !== void 0,
        m = a.morphAttributes.position || [],
        p = a.morphAttributes.normal || [],
        A = a.morphAttributes.color || [],
        E = 0;
      (f === !0 && (E = 1), g === !0 && (E = 2), y === !0 && (E = 3));
      let x = a.attributes.position.count * E,
        M = 1;
      x > t.maxTextureSize &&
        ((M = Math.ceil(x / t.maxTextureSize)), (x = t.maxTextureSize));
      let R = new Float32Array(x * M * 4 * u),
        I = new gs(R, x, M, u);
      ((I.type = hn), (I.needsUpdate = !0));
      let U = E * 4;
      for (let v = 0; v < u; v++) {
        let P = m[v],
          V = p[v],
          G = A[v],
          $ = x * M * 4 * v;
        for (let Y = 0; Y < P.count; Y++) {
          let q = Y * U;
          (f === !0 &&
            (s.fromBufferAttribute(P, Y),
            (R[$ + q + 0] = s.x),
            (R[$ + q + 1] = s.y),
            (R[$ + q + 2] = s.z),
            (R[$ + q + 3] = 0)),
            g === !0 &&
              (s.fromBufferAttribute(V, Y),
              (R[$ + q + 4] = s.x),
              (R[$ + q + 5] = s.y),
              (R[$ + q + 6] = s.z),
              (R[$ + q + 7] = 0)),
            y === !0 &&
              (s.fromBufferAttribute(G, Y),
              (R[$ + q + 8] = s.x),
              (R[$ + q + 9] = s.y),
              (R[$ + q + 10] = s.z),
              (R[$ + q + 11] = G.itemSize === 4 ? s.w : 1)));
        }
      }
      ((d = { count: u, texture: I, size: new lt(x, M) }),
        n.set(a, d),
        a.addEventListener("dispose", b));
    }
    if (o.isInstancedMesh === !0 && o.morphTexture !== null)
      c.getUniforms().setValue(i, "morphTexture", o.morphTexture, e);
    else {
      let f = 0;
      for (let y = 0; y < l.length; y++) f += l[y];
      let g = a.morphTargetsRelative ? 1 : 1 - f;
      (c.getUniforms().setValue(i, "morphTargetBaseInfluence", g),
        c.getUniforms().setValue(i, "morphTargetInfluences", l));
    }
    (c.getUniforms().setValue(i, "morphTargetsTexture", d.texture, e),
      c.getUniforms().setValue(i, "morphTargetsTextureSize", d.size));
  }
  return { update: r };
}
function gm(i, t, e, n) {
  let s = new WeakMap();
  function r(c) {
    let l = n.render.frame,
      h = c.geometry,
      u = t.get(c, h);
    if (
      (s.get(u) !== l && (t.update(u), s.set(u, l)),
      c.isInstancedMesh &&
        (c.hasEventListener("dispose", a) === !1 &&
          c.addEventListener("dispose", a),
        s.get(c) !== l &&
          (e.update(c.instanceMatrix, i.ARRAY_BUFFER),
          c.instanceColor !== null && e.update(c.instanceColor, i.ARRAY_BUFFER),
          s.set(c, l))),
      c.isSkinnedMesh)
    ) {
      let d = c.skeleton;
      s.get(d) !== l && (d.update(), s.set(d, l));
    }
    return u;
  }
  function o() {
    s = new WeakMap();
  }
  function a(c) {
    let l = c.target;
    (l.removeEventListener("dispose", a),
      e.remove(l.instanceMatrix),
      l.instanceColor !== null && e.remove(l.instanceColor));
  }
  return { update: r, dispose: o };
}
var Eh = new De(),
  oh = new Ts(1, 1),
  Th = new gs(),
  wh = new Ar(),
  Ah = new Ss(),
  ah = [],
  lh = [],
  ch = new Float32Array(16),
  hh = new Float32Array(9),
  uh = new Float32Array(4);
function Qi(i, t, e) {
  let n = i[0];
  if (n <= 0 || n > 0) return i;
  let s = t * e,
    r = ah[s];
  if ((r === void 0 && ((r = new Float32Array(s)), (ah[s] = r)), t !== 0)) {
    n.toArray(r, 0);
    for (let o = 1, a = 0; o !== t; ++o) ((a += e), i[o].toArray(r, a));
  }
  return r;
}
function me(i, t) {
  if (i.length !== t.length) return !1;
  for (let e = 0, n = i.length; e < n; e++) if (i[e] !== t[e]) return !1;
  return !0;
}
function ge(i, t) {
  for (let e = 0, n = t.length; e < n; e++) i[e] = t[e];
}
function qo(i, t) {
  let e = lh[t];
  e === void 0 && ((e = new Int32Array(t)), (lh[t] = e));
  for (let n = 0; n !== t; ++n) e[n] = i.allocateTextureUnit();
  return e;
}
function _m(i, t) {
  let e = this.cache;
  e[0] !== t && (i.uniform1f(this.addr, t), (e[0] = t));
}
function xm(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y) &&
      (i.uniform2f(this.addr, t.x, t.y), (e[0] = t.x), (e[1] = t.y));
  else {
    if (me(e, t)) return;
    (i.uniform2fv(this.addr, t), ge(e, t));
  }
}
function ym(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y || e[2] !== t.z) &&
      (i.uniform3f(this.addr, t.x, t.y, t.z),
      (e[0] = t.x),
      (e[1] = t.y),
      (e[2] = t.z));
  else if (t.r !== void 0)
    (e[0] !== t.r || e[1] !== t.g || e[2] !== t.b) &&
      (i.uniform3f(this.addr, t.r, t.g, t.b),
      (e[0] = t.r),
      (e[1] = t.g),
      (e[2] = t.b));
  else {
    if (me(e, t)) return;
    (i.uniform3fv(this.addr, t), ge(e, t));
  }
}
function vm(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y || e[2] !== t.z || e[3] !== t.w) &&
      (i.uniform4f(this.addr, t.x, t.y, t.z, t.w),
      (e[0] = t.x),
      (e[1] = t.y),
      (e[2] = t.z),
      (e[3] = t.w));
  else {
    if (me(e, t)) return;
    (i.uniform4fv(this.addr, t), ge(e, t));
  }
}
function Mm(i, t) {
  let e = this.cache,
    n = t.elements;
  if (n === void 0) {
    if (me(e, t)) return;
    (i.uniformMatrix2fv(this.addr, !1, t), ge(e, t));
  } else {
    if (me(e, n)) return;
    (uh.set(n), i.uniformMatrix2fv(this.addr, !1, uh), ge(e, n));
  }
}
function Sm(i, t) {
  let e = this.cache,
    n = t.elements;
  if (n === void 0) {
    if (me(e, t)) return;
    (i.uniformMatrix3fv(this.addr, !1, t), ge(e, t));
  } else {
    if (me(e, n)) return;
    (hh.set(n), i.uniformMatrix3fv(this.addr, !1, hh), ge(e, n));
  }
}
function bm(i, t) {
  let e = this.cache,
    n = t.elements;
  if (n === void 0) {
    if (me(e, t)) return;
    (i.uniformMatrix4fv(this.addr, !1, t), ge(e, t));
  } else {
    if (me(e, n)) return;
    (ch.set(n), i.uniformMatrix4fv(this.addr, !1, ch), ge(e, n));
  }
}
function Em(i, t) {
  let e = this.cache;
  e[0] !== t && (i.uniform1i(this.addr, t), (e[0] = t));
}
function Tm(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y) &&
      (i.uniform2i(this.addr, t.x, t.y), (e[0] = t.x), (e[1] = t.y));
  else {
    if (me(e, t)) return;
    (i.uniform2iv(this.addr, t), ge(e, t));
  }
}
function wm(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y || e[2] !== t.z) &&
      (i.uniform3i(this.addr, t.x, t.y, t.z),
      (e[0] = t.x),
      (e[1] = t.y),
      (e[2] = t.z));
  else {
    if (me(e, t)) return;
    (i.uniform3iv(this.addr, t), ge(e, t));
  }
}
function Am(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y || e[2] !== t.z || e[3] !== t.w) &&
      (i.uniform4i(this.addr, t.x, t.y, t.z, t.w),
      (e[0] = t.x),
      (e[1] = t.y),
      (e[2] = t.z),
      (e[3] = t.w));
  else {
    if (me(e, t)) return;
    (i.uniform4iv(this.addr, t), ge(e, t));
  }
}
function Rm(i, t) {
  let e = this.cache;
  e[0] !== t && (i.uniform1ui(this.addr, t), (e[0] = t));
}
function Cm(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y) &&
      (i.uniform2ui(this.addr, t.x, t.y), (e[0] = t.x), (e[1] = t.y));
  else {
    if (me(e, t)) return;
    (i.uniform2uiv(this.addr, t), ge(e, t));
  }
}
function Im(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y || e[2] !== t.z) &&
      (i.uniform3ui(this.addr, t.x, t.y, t.z),
      (e[0] = t.x),
      (e[1] = t.y),
      (e[2] = t.z));
  else {
    if (me(e, t)) return;
    (i.uniform3uiv(this.addr, t), ge(e, t));
  }
}
function Pm(i, t) {
  let e = this.cache;
  if (t.x !== void 0)
    (e[0] !== t.x || e[1] !== t.y || e[2] !== t.z || e[3] !== t.w) &&
      (i.uniform4ui(this.addr, t.x, t.y, t.z, t.w),
      (e[0] = t.x),
      (e[1] = t.y),
      (e[2] = t.z),
      (e[3] = t.w));
  else {
    if (me(e, t)) return;
    (i.uniform4uiv(this.addr, t), ge(e, t));
  }
}
function Dm(i, t, e) {
  let n = this.cache,
    s = e.allocateTextureUnit();
  n[0] !== s && (i.uniform1i(this.addr, s), (n[0] = s));
  let r;
  (this.type === i.SAMPLER_2D_SHADOW
    ? ((oh.compareFunction = tl), (r = oh))
    : (r = Eh),
    e.setTexture2D(t || r, s));
}
function Lm(i, t, e) {
  let n = this.cache,
    s = e.allocateTextureUnit();
  (n[0] !== s && (i.uniform1i(this.addr, s), (n[0] = s)),
    e.setTexture3D(t || wh, s));
}
function Um(i, t, e) {
  let n = this.cache,
    s = e.allocateTextureUnit();
  (n[0] !== s && (i.uniform1i(this.addr, s), (n[0] = s)),
    e.setTextureCube(t || Ah, s));
}
function Nm(i, t, e) {
  let n = this.cache,
    s = e.allocateTextureUnit();
  (n[0] !== s && (i.uniform1i(this.addr, s), (n[0] = s)),
    e.setTexture2DArray(t || Th, s));
}
function Fm(i) {
  switch (i) {
    case 5126:
      return _m;
    case 35664:
      return xm;
    case 35665:
      return ym;
    case 35666:
      return vm;
    case 35674:
      return Mm;
    case 35675:
      return Sm;
    case 35676:
      return bm;
    case 5124:
    case 35670:
      return Em;
    case 35667:
    case 35671:
      return Tm;
    case 35668:
    case 35672:
      return wm;
    case 35669:
    case 35673:
      return Am;
    case 5125:
      return Rm;
    case 36294:
      return Cm;
    case 36295:
      return Im;
    case 36296:
      return Pm;
    case 35678:
    case 36198:
    case 36298:
    case 36306:
    case 35682:
      return Dm;
    case 35679:
    case 36299:
    case 36307:
      return Lm;
    case 35680:
    case 36300:
    case 36308:
    case 36293:
      return Um;
    case 36289:
    case 36303:
    case 36311:
    case 36292:
      return Nm;
  }
}
function Om(i, t) {
  i.uniform1fv(this.addr, t);
}
function Bm(i, t) {
  let e = Qi(t, this.size, 2);
  i.uniform2fv(this.addr, e);
}
function zm(i, t) {
  let e = Qi(t, this.size, 3);
  i.uniform3fv(this.addr, e);
}
function km(i, t) {
  let e = Qi(t, this.size, 4);
  i.uniform4fv(this.addr, e);
}
function Vm(i, t) {
  let e = Qi(t, this.size, 4);
  i.uniformMatrix2fv(this.addr, !1, e);
}
function Hm(i, t) {
  let e = Qi(t, this.size, 9);
  i.uniformMatrix3fv(this.addr, !1, e);
}
function Gm(i, t) {
  let e = Qi(t, this.size, 16);
  i.uniformMatrix4fv(this.addr, !1, e);
}
function Wm(i, t) {
  i.uniform1iv(this.addr, t);
}
function Xm(i, t) {
  i.uniform2iv(this.addr, t);
}
function qm(i, t) {
  i.uniform3iv(this.addr, t);
}
function Ym(i, t) {
  i.uniform4iv(this.addr, t);
}
function Zm(i, t) {
  i.uniform1uiv(this.addr, t);
}
function Jm(i, t) {
  i.uniform2uiv(this.addr, t);
}
function $m(i, t) {
  i.uniform3uiv(this.addr, t);
}
function Km(i, t) {
  i.uniform4uiv(this.addr, t);
}
function jm(i, t, e) {
  let n = this.cache,
    s = t.length,
    r = qo(e, s);
  me(n, r) || (i.uniform1iv(this.addr, r), ge(n, r));
  for (let o = 0; o !== s; ++o) e.setTexture2D(t[o] || Eh, r[o]);
}
function Qm(i, t, e) {
  let n = this.cache,
    s = t.length,
    r = qo(e, s);
  me(n, r) || (i.uniform1iv(this.addr, r), ge(n, r));
  for (let o = 0; o !== s; ++o) e.setTexture3D(t[o] || wh, r[o]);
}
function tg(i, t, e) {
  let n = this.cache,
    s = t.length,
    r = qo(e, s);
  me(n, r) || (i.uniform1iv(this.addr, r), ge(n, r));
  for (let o = 0; o !== s; ++o) e.setTextureCube(t[o] || Ah, r[o]);
}
function eg(i, t, e) {
  let n = this.cache,
    s = t.length,
    r = qo(e, s);
  me(n, r) || (i.uniform1iv(this.addr, r), ge(n, r));
  for (let o = 0; o !== s; ++o) e.setTexture2DArray(t[o] || Th, r[o]);
}
function ng(i) {
  switch (i) {
    case 5126:
      return Om;
    case 35664:
      return Bm;
    case 35665:
      return zm;
    case 35666:
      return km;
    case 35674:
      return Vm;
    case 35675:
      return Hm;
    case 35676:
      return Gm;
    case 5124:
    case 35670:
      return Wm;
    case 35667:
    case 35671:
      return Xm;
    case 35668:
    case 35672:
      return qm;
    case 35669:
    case 35673:
      return Ym;
    case 5125:
      return Zm;
    case 36294:
      return Jm;
    case 36295:
      return $m;
    case 36296:
      return Km;
    case 35678:
    case 36198:
    case 36298:
    case 36306:
    case 35682:
      return jm;
    case 35679:
    case 36299:
    case 36307:
      return Qm;
    case 35680:
    case 36300:
    case 36308:
    case 36293:
      return tg;
    case 36289:
    case 36303:
    case 36311:
    case 36292:
      return eg;
  }
}
var gl = class {
    constructor(t, e, n) {
      ((this.id = t),
        (this.addr = n),
        (this.cache = []),
        (this.type = e.type),
        (this.setValue = Fm(e.type)));
    }
  },
  _l = class {
    constructor(t, e, n) {
      ((this.id = t),
        (this.addr = n),
        (this.cache = []),
        (this.type = e.type),
        (this.size = e.size),
        (this.setValue = ng(e.type)));
    }
  },
  xl = class {
    constructor(t) {
      ((this.id = t), (this.seq = []), (this.map = {}));
    }
    setValue(t, e, n) {
      let s = this.seq;
      for (let r = 0, o = s.length; r !== o; ++r) {
        let a = s[r];
        a.setValue(t, e[a.id], n);
      }
    }
  },
  ml = /(\w+)(\])?(\[|\.)?/g;
function dh(i, t) {
  (i.seq.push(t), (i.map[t.id] = t));
}
function ig(i, t, e) {
  let n = i.name,
    s = n.length;
  for (ml.lastIndex = 0; ; ) {
    let r = ml.exec(n),
      o = ml.lastIndex,
      a = r[1],
      c = r[2] === "]",
      l = r[3];
    if ((c && (a = a | 0), l === void 0 || (l === "[" && o + 2 === s))) {
      dh(e, l === void 0 ? new gl(a, i, t) : new _l(a, i, t));
      break;
    } else {
      let u = e.map[a];
      (u === void 0 && ((u = new xl(a)), dh(e, u)), (e = u));
    }
  }
}
var ji = class {
  constructor(t, e) {
    ((this.seq = []), (this.map = {}));
    let n = t.getProgramParameter(e, t.ACTIVE_UNIFORMS);
    for (let s = 0; s < n; ++s) {
      let r = t.getActiveUniform(e, s),
        o = t.getUniformLocation(e, r.name);
      ig(r, o, this);
    }
  }
  setValue(t, e, n, s) {
    let r = this.map[e];
    r !== void 0 && r.setValue(t, n, s);
  }
  setOptional(t, e, n) {
    let s = e[n];
    s !== void 0 && this.setValue(t, n, s);
  }
  static upload(t, e, n, s) {
    for (let r = 0, o = e.length; r !== o; ++r) {
      let a = e[r],
        c = n[a.id];
      c.needsUpdate !== !1 && a.setValue(t, c.value, s);
    }
  }
  static seqWithValue(t, e) {
    let n = [];
    for (let s = 0, r = t.length; s !== r; ++s) {
      let o = t[s];
      o.id in e && n.push(o);
    }
    return n;
  }
};
function fh(i, t, e) {
  let n = i.createShader(t);
  return (i.shaderSource(n, e), i.compileShader(n), n);
}
var sg = 37297,
  rg = 0;
function og(i, t) {
  let e = i.split(`
`),
    n = [],
    s = Math.max(t - 6, 0),
    r = Math.min(t + 6, e.length);
  for (let o = s; o < r; o++) {
    let a = o + 1;
    n.push(`${a === t ? ">" : " "} ${a}: ${e[o]}`);
  }
  return n.join(`
`);
}
var ph = new zt();
function ag(i) {
  Jt._getMatrix(ph, Jt.workingColorSpace, i);
  let t = `mat3( ${ph.elements.map((e) => e.toFixed(4))} )`;
  switch (Jt.getTransfer(i)) {
    case fs:
      return [t, "LinearTransferOETF"];
    case jt:
      return [t, "sRGBTransferOETF"];
    default:
      return (
        console.warn("THREE.WebGLProgram: Unsupported color space: ", i),
        [t, "LinearTransferOETF"]
      );
  }
}
function mh(i, t, e) {
  let n = i.getShaderParameter(t, i.COMPILE_STATUS),
    r = (i.getShaderInfoLog(t) || "").trim();
  if (n && r === "") return "";
  let o = /ERROR: 0:(\d+)/.exec(r);
  if (o) {
    let a = parseInt(o[1]);
    return (
      e.toUpperCase() +
      `

` +
      r +
      `

` +
      og(i.getShaderSource(t), a)
    );
  } else return r;
}
function lg(i, t) {
  let e = ag(t);
  return [
    `vec4 ${i}( vec4 value ) {`,
    `	return ${e[1]}( vec4( value.rgb * ${e[0]}, value.a ) );`,
    "}",
  ].join(`
`);
}
function cg(i, t) {
  let e;
  switch (t) {
    case Rc:
      e = "Linear";
      break;
    case Cc:
      e = "Reinhard";
      break;
    case Ic:
      e = "Cineon";
      break;
    case no:
      e = "ACESFilmic";
      break;
    case Dc:
      e = "AgX";
      break;
    case Lc:
      e = "Neutral";
      break;
    case Pc:
      e = "Custom";
      break;
    default:
      (console.warn("THREE.WebGLProgram: Unsupported toneMapping:", t),
        (e = "Linear"));
  }
  return (
    "vec3 " + i + "( vec3 color ) { return " + e + "ToneMapping( color ); }"
  );
}
var Go = new D();
function hg() {
  Jt.getLuminanceCoefficients(Go);
  let i = Go.x.toFixed(4),
    t = Go.y.toFixed(4),
    e = Go.z.toFixed(4);
  return [
    "float luminance( const in vec3 rgb ) {",
    `	const vec3 weights = vec3( ${i}, ${t}, ${e} );`,
    "	return dot( weights, rgb );",
    "}",
  ].join(`
`);
}
function ug(i) {
  return [
    i.extensionClipCullDistance
      ? "#extension GL_ANGLE_clip_cull_distance : require"
      : "",
    i.extensionMultiDraw ? "#extension GL_ANGLE_multi_draw : require" : "",
  ].filter(Zs).join(`
`);
}
function dg(i) {
  let t = [];
  for (let e in i) {
    let n = i[e];
    n !== !1 && t.push("#define " + e + " " + n);
  }
  return t.join(`
`);
}
function fg(i, t) {
  let e = {},
    n = i.getProgramParameter(t, i.ACTIVE_ATTRIBUTES);
  for (let s = 0; s < n; s++) {
    let r = i.getActiveAttrib(t, s),
      o = r.name,
      a = 1;
    (r.type === i.FLOAT_MAT2 && (a = 2),
      r.type === i.FLOAT_MAT3 && (a = 3),
      r.type === i.FLOAT_MAT4 && (a = 4),
      (e[o] = {
        type: r.type,
        location: i.getAttribLocation(t, o),
        locationSize: a,
      }));
  }
  return e;
}
function Zs(i) {
  return i !== "";
}
function gh(i, t) {
  let e =
    t.numSpotLightShadows + t.numSpotLightMaps - t.numSpotLightShadowsWithMaps;
  return i
    .replace(/NUM_DIR_LIGHTS/g, t.numDirLights)
    .replace(/NUM_SPOT_LIGHTS/g, t.numSpotLights)
    .replace(/NUM_SPOT_LIGHT_MAPS/g, t.numSpotLightMaps)
    .replace(/NUM_SPOT_LIGHT_COORDS/g, e)
    .replace(/NUM_RECT_AREA_LIGHTS/g, t.numRectAreaLights)
    .replace(/NUM_POINT_LIGHTS/g, t.numPointLights)
    .replace(/NUM_HEMI_LIGHTS/g, t.numHemiLights)
    .replace(/NUM_DIR_LIGHT_SHADOWS/g, t.numDirLightShadows)
    .replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, t.numSpotLightShadowsWithMaps)
    .replace(/NUM_SPOT_LIGHT_SHADOWS/g, t.numSpotLightShadows)
    .replace(/NUM_POINT_LIGHT_SHADOWS/g, t.numPointLightShadows);
}
function _h(i, t) {
  return i
    .replace(/NUM_CLIPPING_PLANES/g, t.numClippingPlanes)
    .replace(
      /UNION_CLIPPING_PLANES/g,
      t.numClippingPlanes - t.numClipIntersection,
    );
}
var pg = /^[ \t]*#include +<([\w\d./]+)>/gm;
function yl(i) {
  return i.replace(pg, gg);
}
var mg = new Map();
function gg(i, t) {
  let e = Gt[t];
  if (e === void 0) {
    let n = mg.get(t);
    if (n !== void 0)
      ((e = Gt[n]),
        console.warn(
          'THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',
          t,
          n,
        ));
    else throw new Error("Can not resolve #include <" + t + ">");
  }
  return yl(e);
}
var _g =
  /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
function xh(i) {
  return i.replace(_g, xg);
}
function xg(i, t, e, n) {
  let s = "";
  for (let r = parseInt(t); r < parseInt(e); r++)
    s += n
      .replace(/\[\s*i\s*\]/g, "[ " + r + " ]")
      .replace(/UNROLLED_LOOP_INDEX/g, r);
  return s;
}
function yh(i) {
  let t = `precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;
  return (
    i.precision === "highp"
      ? (t += `
#define HIGH_PRECISION`)
      : i.precision === "mediump"
        ? (t += `
#define MEDIUM_PRECISION`)
        : i.precision === "lowp" &&
          (t += `
#define LOW_PRECISION`),
    t
  );
}
function yg(i) {
  let t = "SHADOWMAP_TYPE_BASIC";
  return (
    i.shadowMapType === za
      ? (t = "SHADOWMAP_TYPE_PCF")
      : i.shadowMapType === Zr
        ? (t = "SHADOWMAP_TYPE_PCF_SOFT")
        : i.shadowMapType === ln && (t = "SHADOWMAP_TYPE_VSM"),
    t
  );
}
function vg(i) {
  let t = "ENVMAP_TYPE_CUBE";
  if (i.envMap)
    switch (i.envMapMode) {
      case ai:
      case li:
        t = "ENVMAP_TYPE_CUBE";
        break;
      case Hs:
        t = "ENVMAP_TYPE_CUBE_UV";
        break;
    }
  return t;
}
function Mg(i) {
  let t = "ENVMAP_MODE_REFLECTION";
  if (i.envMap)
    switch (i.envMapMode) {
      case li:
        t = "ENVMAP_MODE_REFRACTION";
        break;
    }
  return t;
}
function Sg(i) {
  let t = "ENVMAP_BLENDING_NONE";
  if (i.envMap)
    switch (i.combine) {
      case Ga:
        t = "ENVMAP_BLENDING_MULTIPLY";
        break;
      case wc:
        t = "ENVMAP_BLENDING_MIX";
        break;
      case Ac:
        t = "ENVMAP_BLENDING_ADD";
        break;
    }
  return t;
}
function bg(i) {
  let t = i.envMapCubeUVHeight;
  if (t === null) return null;
  let e = Math.log2(t) - 2,
    n = 1 / t;
  return {
    texelWidth: 1 / (3 * Math.max(Math.pow(2, e), 112)),
    texelHeight: n,
    maxMip: e,
  };
}
function Eg(i, t, e, n) {
  let s = i.getContext(),
    r = e.defines,
    o = e.vertexShader,
    a = e.fragmentShader,
    c = yg(e),
    l = vg(e),
    h = Mg(e),
    u = Sg(e),
    d = bg(e),
    f = ug(e),
    g = dg(r),
    y = s.createProgram(),
    m,
    p,
    A = e.glslVersion
      ? "#version " +
        e.glslVersion +
        `
`
      : "";
  (e.isRawShaderMaterial
    ? ((m = [
        "#define SHADER_TYPE " + e.shaderType,
        "#define SHADER_NAME " + e.shaderName,
        g,
      ].filter(Zs).join(`
`)),
      m.length > 0 &&
        (m += `
`),
      (p = [
        "#define SHADER_TYPE " + e.shaderType,
        "#define SHADER_NAME " + e.shaderName,
        g,
      ].filter(Zs).join(`
`)),
      p.length > 0 &&
        (p += `
`))
    : ((m = [
        yh(e),
        "#define SHADER_TYPE " + e.shaderType,
        "#define SHADER_NAME " + e.shaderName,
        g,
        e.extensionClipCullDistance ? "#define USE_CLIP_DISTANCE" : "",
        e.batching ? "#define USE_BATCHING" : "",
        e.batchingColor ? "#define USE_BATCHING_COLOR" : "",
        e.instancing ? "#define USE_INSTANCING" : "",
        e.instancingColor ? "#define USE_INSTANCING_COLOR" : "",
        e.instancingMorph ? "#define USE_INSTANCING_MORPH" : "",
        e.useFog && e.fog ? "#define USE_FOG" : "",
        e.useFog && e.fogExp2 ? "#define FOG_EXP2" : "",
        e.map ? "#define USE_MAP" : "",
        e.envMap ? "#define USE_ENVMAP" : "",
        e.envMap ? "#define " + h : "",
        e.lightMap ? "#define USE_LIGHTMAP" : "",
        e.aoMap ? "#define USE_AOMAP" : "",
        e.bumpMap ? "#define USE_BUMPMAP" : "",
        e.normalMap ? "#define USE_NORMALMAP" : "",
        e.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
        e.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
        e.displacementMap ? "#define USE_DISPLACEMENTMAP" : "",
        e.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
        e.anisotropy ? "#define USE_ANISOTROPY" : "",
        e.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
        e.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
        e.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
        e.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
        e.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
        e.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
        e.specularMap ? "#define USE_SPECULARMAP" : "",
        e.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
        e.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
        e.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
        e.metalnessMap ? "#define USE_METALNESSMAP" : "",
        e.alphaMap ? "#define USE_ALPHAMAP" : "",
        e.alphaHash ? "#define USE_ALPHAHASH" : "",
        e.transmission ? "#define USE_TRANSMISSION" : "",
        e.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
        e.thicknessMap ? "#define USE_THICKNESSMAP" : "",
        e.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
        e.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
        e.mapUv ? "#define MAP_UV " + e.mapUv : "",
        e.alphaMapUv ? "#define ALPHAMAP_UV " + e.alphaMapUv : "",
        e.lightMapUv ? "#define LIGHTMAP_UV " + e.lightMapUv : "",
        e.aoMapUv ? "#define AOMAP_UV " + e.aoMapUv : "",
        e.emissiveMapUv ? "#define EMISSIVEMAP_UV " + e.emissiveMapUv : "",
        e.bumpMapUv ? "#define BUMPMAP_UV " + e.bumpMapUv : "",
        e.normalMapUv ? "#define NORMALMAP_UV " + e.normalMapUv : "",
        e.displacementMapUv
          ? "#define DISPLACEMENTMAP_UV " + e.displacementMapUv
          : "",
        e.metalnessMapUv ? "#define METALNESSMAP_UV " + e.metalnessMapUv : "",
        e.roughnessMapUv ? "#define ROUGHNESSMAP_UV " + e.roughnessMapUv : "",
        e.anisotropyMapUv
          ? "#define ANISOTROPYMAP_UV " + e.anisotropyMapUv
          : "",
        e.clearcoatMapUv ? "#define CLEARCOATMAP_UV " + e.clearcoatMapUv : "",
        e.clearcoatNormalMapUv
          ? "#define CLEARCOAT_NORMALMAP_UV " + e.clearcoatNormalMapUv
          : "",
        e.clearcoatRoughnessMapUv
          ? "#define CLEARCOAT_ROUGHNESSMAP_UV " + e.clearcoatRoughnessMapUv
          : "",
        e.iridescenceMapUv
          ? "#define IRIDESCENCEMAP_UV " + e.iridescenceMapUv
          : "",
        e.iridescenceThicknessMapUv
          ? "#define IRIDESCENCE_THICKNESSMAP_UV " + e.iridescenceThicknessMapUv
          : "",
        e.sheenColorMapUv
          ? "#define SHEEN_COLORMAP_UV " + e.sheenColorMapUv
          : "",
        e.sheenRoughnessMapUv
          ? "#define SHEEN_ROUGHNESSMAP_UV " + e.sheenRoughnessMapUv
          : "",
        e.specularMapUv ? "#define SPECULARMAP_UV " + e.specularMapUv : "",
        e.specularColorMapUv
          ? "#define SPECULAR_COLORMAP_UV " + e.specularColorMapUv
          : "",
        e.specularIntensityMapUv
          ? "#define SPECULAR_INTENSITYMAP_UV " + e.specularIntensityMapUv
          : "",
        e.transmissionMapUv
          ? "#define TRANSMISSIONMAP_UV " + e.transmissionMapUv
          : "",
        e.thicknessMapUv ? "#define THICKNESSMAP_UV " + e.thicknessMapUv : "",
        e.vertexTangents && e.flatShading === !1 ? "#define USE_TANGENT" : "",
        e.vertexColors ? "#define USE_COLOR" : "",
        e.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
        e.vertexUv1s ? "#define USE_UV1" : "",
        e.vertexUv2s ? "#define USE_UV2" : "",
        e.vertexUv3s ? "#define USE_UV3" : "",
        e.pointsUvs ? "#define USE_POINTS_UV" : "",
        e.flatShading ? "#define FLAT_SHADED" : "",
        e.skinning ? "#define USE_SKINNING" : "",
        e.morphTargets ? "#define USE_MORPHTARGETS" : "",
        e.morphNormals && e.flatShading === !1
          ? "#define USE_MORPHNORMALS"
          : "",
        e.morphColors ? "#define USE_MORPHCOLORS" : "",
        e.morphTargetsCount > 0
          ? "#define MORPHTARGETS_TEXTURE_STRIDE " + e.morphTextureStride
          : "",
        e.morphTargetsCount > 0
          ? "#define MORPHTARGETS_COUNT " + e.morphTargetsCount
          : "",
        e.doubleSided ? "#define DOUBLE_SIDED" : "",
        e.flipSided ? "#define FLIP_SIDED" : "",
        e.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
        e.shadowMapEnabled ? "#define " + c : "",
        e.sizeAttenuation ? "#define USE_SIZEATTENUATION" : "",
        e.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "",
        e.logarithmicDepthBuffer ? "#define USE_LOGARITHMIC_DEPTH_BUFFER" : "",
        e.reversedDepthBuffer ? "#define USE_REVERSED_DEPTH_BUFFER" : "",
        "uniform mat4 modelMatrix;",
        "uniform mat4 modelViewMatrix;",
        "uniform mat4 projectionMatrix;",
        "uniform mat4 viewMatrix;",
        "uniform mat3 normalMatrix;",
        "uniform vec3 cameraPosition;",
        "uniform bool isOrthographic;",
        "#ifdef USE_INSTANCING",
        "	attribute mat4 instanceMatrix;",
        "#endif",
        "#ifdef USE_INSTANCING_COLOR",
        "	attribute vec3 instanceColor;",
        "#endif",
        "#ifdef USE_INSTANCING_MORPH",
        "	uniform sampler2D morphTexture;",
        "#endif",
        "attribute vec3 position;",
        "attribute vec3 normal;",
        "attribute vec2 uv;",
        "#ifdef USE_UV1",
        "	attribute vec2 uv1;",
        "#endif",
        "#ifdef USE_UV2",
        "	attribute vec2 uv2;",
        "#endif",
        "#ifdef USE_UV3",
        "	attribute vec2 uv3;",
        "#endif",
        "#ifdef USE_TANGENT",
        "	attribute vec4 tangent;",
        "#endif",
        "#if defined( USE_COLOR_ALPHA )",
        "	attribute vec4 color;",
        "#elif defined( USE_COLOR )",
        "	attribute vec3 color;",
        "#endif",
        "#ifdef USE_SKINNING",
        "	attribute vec4 skinIndex;",
        "	attribute vec4 skinWeight;",
        "#endif",
        `
`,
      ].filter(Zs).join(`
`)),
      (p = [
        yh(e),
        "#define SHADER_TYPE " + e.shaderType,
        "#define SHADER_NAME " + e.shaderName,
        g,
        e.useFog && e.fog ? "#define USE_FOG" : "",
        e.useFog && e.fogExp2 ? "#define FOG_EXP2" : "",
        e.alphaToCoverage ? "#define ALPHA_TO_COVERAGE" : "",
        e.map ? "#define USE_MAP" : "",
        e.matcap ? "#define USE_MATCAP" : "",
        e.envMap ? "#define USE_ENVMAP" : "",
        e.envMap ? "#define " + l : "",
        e.envMap ? "#define " + h : "",
        e.envMap ? "#define " + u : "",
        d ? "#define CUBEUV_TEXEL_WIDTH " + d.texelWidth : "",
        d ? "#define CUBEUV_TEXEL_HEIGHT " + d.texelHeight : "",
        d ? "#define CUBEUV_MAX_MIP " + d.maxMip + ".0" : "",
        e.lightMap ? "#define USE_LIGHTMAP" : "",
        e.aoMap ? "#define USE_AOMAP" : "",
        e.bumpMap ? "#define USE_BUMPMAP" : "",
        e.normalMap ? "#define USE_NORMALMAP" : "",
        e.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
        e.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
        e.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
        e.anisotropy ? "#define USE_ANISOTROPY" : "",
        e.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
        e.clearcoat ? "#define USE_CLEARCOAT" : "",
        e.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
        e.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
        e.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
        e.dispersion ? "#define USE_DISPERSION" : "",
        e.iridescence ? "#define USE_IRIDESCENCE" : "",
        e.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
        e.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
        e.specularMap ? "#define USE_SPECULARMAP" : "",
        e.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
        e.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
        e.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
        e.metalnessMap ? "#define USE_METALNESSMAP" : "",
        e.alphaMap ? "#define USE_ALPHAMAP" : "",
        e.alphaTest ? "#define USE_ALPHATEST" : "",
        e.alphaHash ? "#define USE_ALPHAHASH" : "",
        e.sheen ? "#define USE_SHEEN" : "",
        e.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
        e.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
        e.transmission ? "#define USE_TRANSMISSION" : "",
        e.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
        e.thicknessMap ? "#define USE_THICKNESSMAP" : "",
        e.vertexTangents && e.flatShading === !1 ? "#define USE_TANGENT" : "",
        e.vertexColors || e.instancingColor || e.batchingColor
          ? "#define USE_COLOR"
          : "",
        e.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
        e.vertexUv1s ? "#define USE_UV1" : "",
        e.vertexUv2s ? "#define USE_UV2" : "",
        e.vertexUv3s ? "#define USE_UV3" : "",
        e.pointsUvs ? "#define USE_POINTS_UV" : "",
        e.gradientMap ? "#define USE_GRADIENTMAP" : "",
        e.flatShading ? "#define FLAT_SHADED" : "",
        e.doubleSided ? "#define DOUBLE_SIDED" : "",
        e.flipSided ? "#define FLIP_SIDED" : "",
        e.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
        e.shadowMapEnabled ? "#define " + c : "",
        e.premultipliedAlpha ? "#define PREMULTIPLIED_ALPHA" : "",
        e.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "",
        e.decodeVideoTexture ? "#define DECODE_VIDEO_TEXTURE" : "",
        e.decodeVideoTextureEmissive
          ? "#define DECODE_VIDEO_TEXTURE_EMISSIVE"
          : "",
        e.logarithmicDepthBuffer ? "#define USE_LOGARITHMIC_DEPTH_BUFFER" : "",
        e.reversedDepthBuffer ? "#define USE_REVERSED_DEPTH_BUFFER" : "",
        "uniform mat4 viewMatrix;",
        "uniform vec3 cameraPosition;",
        "uniform bool isOrthographic;",
        e.toneMapping !== En ? "#define TONE_MAPPING" : "",
        e.toneMapping !== En ? Gt.tonemapping_pars_fragment : "",
        e.toneMapping !== En ? cg("toneMapping", e.toneMapping) : "",
        e.dithering ? "#define DITHERING" : "",
        e.opaque ? "#define OPAQUE" : "",
        Gt.colorspace_pars_fragment,
        lg("linearToOutputTexel", e.outputColorSpace),
        hg(),
        e.useDepthPacking ? "#define DEPTH_PACKING " + e.depthPacking : "",
        `
`,
      ].filter(Zs).join(`
`))),
    (o = yl(o)),
    (o = gh(o, e)),
    (o = _h(o, e)),
    (a = yl(a)),
    (a = gh(a, e)),
    (a = _h(a, e)),
    (o = xh(o)),
    (a = xh(a)),
    e.isRawShaderMaterial !== !0 &&
      ((A = `#version 300 es
`),
      (m =
        [
          f,
          "#define attribute in",
          "#define varying out",
          "#define texture2D texture",
        ].join(`
`) +
        `
` +
        m),
      (p =
        [
          "#define varying in",
          e.glslVersion === el
            ? ""
            : "layout(location = 0) out highp vec4 pc_fragColor;",
          e.glslVersion === el ? "" : "#define gl_FragColor pc_fragColor",
          "#define gl_FragDepthEXT gl_FragDepth",
          "#define texture2D texture",
          "#define textureCube texture",
          "#define texture2DProj textureProj",
          "#define texture2DLodEXT textureLod",
          "#define texture2DProjLodEXT textureProjLod",
          "#define textureCubeLodEXT textureLod",
          "#define texture2DGradEXT textureGrad",
          "#define texture2DProjGradEXT textureProjGrad",
          "#define textureCubeGradEXT textureGrad",
        ].join(`
`) +
        `
` +
        p)));
  let E = A + m + o,
    x = A + p + a,
    M = fh(s, s.VERTEX_SHADER, E),
    R = fh(s, s.FRAGMENT_SHADER, x);
  (s.attachShader(y, M),
    s.attachShader(y, R),
    e.index0AttributeName !== void 0
      ? s.bindAttribLocation(y, 0, e.index0AttributeName)
      : e.morphTargets === !0 && s.bindAttribLocation(y, 0, "position"),
    s.linkProgram(y));
  function I(P) {
    if (i.debug.checkShaderErrors) {
      let V = s.getProgramInfoLog(y) || "",
        G = s.getShaderInfoLog(M) || "",
        $ = s.getShaderInfoLog(R) || "",
        Y = V.trim(),
        q = G.trim(),
        st = $.trim(),
        Z = !0,
        ut = !0;
      if (s.getProgramParameter(y, s.LINK_STATUS) === !1)
        if (((Z = !1), typeof i.debug.onShaderError == "function"))
          i.debug.onShaderError(s, y, M, R);
        else {
          let pt = mh(s, M, "vertex"),
            vt = mh(s, R, "fragment");
          console.error(
            "THREE.WebGLProgram: Shader Error " +
              s.getError() +
              " - VALIDATE_STATUS " +
              s.getProgramParameter(y, s.VALIDATE_STATUS) +
              `

Material Name: ` +
              P.name +
              `
Material Type: ` +
              P.type +
              `

Program Info Log: ` +
              Y +
              `
` +
              pt +
              `
` +
              vt,
          );
        }
      else
        Y !== ""
          ? console.warn("THREE.WebGLProgram: Program Info Log:", Y)
          : (q === "" || st === "") && (ut = !1);
      ut &&
        (P.diagnostics = {
          runnable: Z,
          programLog: Y,
          vertexShader: { log: q, prefix: m },
          fragmentShader: { log: st, prefix: p },
        });
    }
    (s.deleteShader(M), s.deleteShader(R), (U = new ji(s, y)), (b = fg(s, y)));
  }
  let U;
  this.getUniforms = function () {
    return (U === void 0 && I(this), U);
  };
  let b;
  this.getAttributes = function () {
    return (b === void 0 && I(this), b);
  };
  let v = e.rendererExtensionParallelShaderCompile === !1;
  return (
    (this.isReady = function () {
      return (v === !1 && (v = s.getProgramParameter(y, sg)), v);
    }),
    (this.destroy = function () {
      (n.releaseStatesOfProgram(this),
        s.deleteProgram(y),
        (this.program = void 0));
    }),
    (this.type = e.shaderType),
    (this.name = e.shaderName),
    (this.id = rg++),
    (this.cacheKey = t),
    (this.usedTimes = 1),
    (this.program = y),
    (this.vertexShader = M),
    (this.fragmentShader = R),
    this
  );
}
var Tg = 0,
  vl = class {
    constructor() {
      ((this.shaderCache = new Map()), (this.materialCache = new Map()));
    }
    update(t) {
      let e = t.vertexShader,
        n = t.fragmentShader,
        s = this._getShaderStage(e),
        r = this._getShaderStage(n),
        o = this._getShaderCacheForMaterial(t);
      return (
        o.has(s) === !1 && (o.add(s), s.usedTimes++),
        o.has(r) === !1 && (o.add(r), r.usedTimes++),
        this
      );
    }
    remove(t) {
      let e = this.materialCache.get(t);
      for (let n of e)
        (n.usedTimes--, n.usedTimes === 0 && this.shaderCache.delete(n.code));
      return (this.materialCache.delete(t), this);
    }
    getVertexShaderID(t) {
      return this._getShaderStage(t.vertexShader).id;
    }
    getFragmentShaderID(t) {
      return this._getShaderStage(t.fragmentShader).id;
    }
    dispose() {
      (this.shaderCache.clear(), this.materialCache.clear());
    }
    _getShaderCacheForMaterial(t) {
      let e = this.materialCache,
        n = e.get(t);
      return (n === void 0 && ((n = new Set()), e.set(t, n)), n);
    }
    _getShaderStage(t) {
      let e = this.shaderCache,
        n = e.get(t);
      return (n === void 0 && ((n = new Ml(t)), e.set(t, n)), n);
    }
  },
  Ml = class {
    constructor(t) {
      ((this.id = Tg++), (this.code = t), (this.usedTimes = 0));
    }
  };
function wg(i, t, e, n, s, r, o) {
  let a = new _s(),
    c = new vl(),
    l = new Set(),
    h = [],
    u = s.logarithmicDepthBuffer,
    d = s.vertexTextures,
    f = s.precision,
    g = {
      MeshDepthMaterial: "depth",
      MeshDistanceMaterial: "distanceRGBA",
      MeshNormalMaterial: "normal",
      MeshBasicMaterial: "basic",
      MeshLambertMaterial: "lambert",
      MeshPhongMaterial: "phong",
      MeshToonMaterial: "toon",
      MeshStandardMaterial: "physical",
      MeshPhysicalMaterial: "physical",
      MeshMatcapMaterial: "matcap",
      LineBasicMaterial: "basic",
      LineDashedMaterial: "dashed",
      PointsMaterial: "points",
      ShadowMaterial: "shadow",
      SpriteMaterial: "sprite",
    };
  function y(b) {
    return (l.add(b), b === 0 ? "uv" : `uv${b}`);
  }
  function m(b, v, P, V, G) {
    let $ = V.fog,
      Y = G.geometry,
      q = b.isMeshStandardMaterial ? V.environment : null,
      st = (b.isMeshStandardMaterial ? e : t).get(b.envMap || q),
      Z = st && st.mapping === Hs ? st.image.height : null,
      ut = g[b.type];
    b.precision !== null &&
      ((f = s.getMaxPrecision(b.precision)),
      f !== b.precision &&
        console.warn(
          "THREE.WebGLProgram.getParameters:",
          b.precision,
          "not supported, using",
          f,
          "instead.",
        ));
    let pt =
        Y.morphAttributes.position ||
        Y.morphAttributes.normal ||
        Y.morphAttributes.color,
      vt = pt !== void 0 ? pt.length : 0,
      Ut = 0;
    (Y.morphAttributes.position !== void 0 && (Ut = 1),
      Y.morphAttributes.normal !== void 0 && (Ut = 2),
      Y.morphAttributes.color !== void 0 && (Ut = 3));
    let kt, Zt, Yt, Q;
    if (ut) {
      let Kt = un[ut];
      ((kt = Kt.vertexShader), (Zt = Kt.fragmentShader));
    } else
      ((kt = b.vertexShader),
        (Zt = b.fragmentShader),
        c.update(b),
        (Yt = c.getVertexShaderID(b)),
        (Q = c.getFragmentShaderID(b)));
    let nt = i.getRenderTarget(),
      yt = i.state.buffers.depth.getReversed(),
      Et = G.isInstancedMesh === !0,
      St = G.isBatchedMesh === !0,
      Wt = !!b.map,
      Qt = !!b.matcap,
      C = !!st,
      T = !!b.aoMap,
      L = !!b.lightMap,
      B = !!b.bumpMap,
      z = !!b.normalMap,
      K = !!b.displacementMap,
      H = !!b.emissiveMap,
      tt = !!b.metalnessMap,
      mt = !!b.roughnessMap,
      wt = b.anisotropy > 0,
      w = b.clearcoat > 0,
      _ = b.dispersion > 0,
      k = b.iridescence > 0,
      J = b.sheen > 0,
      it = b.transmission > 0,
      j = wt && !!b.anisotropyMap,
      It = w && !!b.clearcoatMap,
      ht = w && !!b.clearcoatNormalMap,
      At = w && !!b.clearcoatRoughnessMap,
      Rt = k && !!b.iridescenceMap,
      rt = k && !!b.iridescenceThicknessMap,
      xt = J && !!b.sheenColorMap,
      Ft = J && !!b.sheenRoughnessMap,
      Pt = !!b.specularMap,
      gt = !!b.specularColorMap,
      Vt = !!b.specularIntensityMap,
      N = it && !!b.transmissionMap,
      ct = it && !!b.thicknessMap,
      dt = !!b.gradientMap,
      bt = !!b.alphaMap,
      ot = b.alphaTest > 0,
      et = !!b.alphaHash,
      Ct = !!b.extensions,
      Bt = En;
    b.toneMapped &&
      (nt === null || nt.isXRRenderTarget === !0) &&
      (Bt = i.toneMapping);
    let ie = {
      shaderID: ut,
      shaderType: b.type,
      shaderName: b.name,
      vertexShader: kt,
      fragmentShader: Zt,
      defines: b.defines,
      customVertexShaderID: Yt,
      customFragmentShaderID: Q,
      isRawShaderMaterial: b.isRawShaderMaterial === !0,
      glslVersion: b.glslVersion,
      precision: f,
      batching: St,
      batchingColor: St && G._colorsTexture !== null,
      instancing: Et,
      instancingColor: Et && G.instanceColor !== null,
      instancingMorph: Et && G.morphTexture !== null,
      supportsVertexTextures: d,
      outputColorSpace:
        nt === null
          ? i.outputColorSpace
          : nt.isXRRenderTarget === !0
            ? nt.texture.colorSpace
            : ei,
      alphaToCoverage: !!b.alphaToCoverage,
      map: Wt,
      matcap: Qt,
      envMap: C,
      envMapMode: C && st.mapping,
      envMapCubeUVHeight: Z,
      aoMap: T,
      lightMap: L,
      bumpMap: B,
      normalMap: z,
      displacementMap: d && K,
      emissiveMap: H,
      normalMapObjectSpace: z && b.normalMapType === Oc,
      normalMapTangentSpace: z && b.normalMapType === Qa,
      metalnessMap: tt,
      roughnessMap: mt,
      anisotropy: wt,
      anisotropyMap: j,
      clearcoat: w,
      clearcoatMap: It,
      clearcoatNormalMap: ht,
      clearcoatRoughnessMap: At,
      dispersion: _,
      iridescence: k,
      iridescenceMap: Rt,
      iridescenceThicknessMap: rt,
      sheen: J,
      sheenColorMap: xt,
      sheenRoughnessMap: Ft,
      specularMap: Pt,
      specularColorMap: gt,
      specularIntensityMap: Vt,
      transmission: it,
      transmissionMap: N,
      thicknessMap: ct,
      gradientMap: dt,
      opaque:
        b.transparent === !1 && b.blending === jn && b.alphaToCoverage === !1,
      alphaMap: bt,
      alphaTest: ot,
      alphaHash: et,
      combine: b.combine,
      mapUv: Wt && y(b.map.channel),
      aoMapUv: T && y(b.aoMap.channel),
      lightMapUv: L && y(b.lightMap.channel),
      bumpMapUv: B && y(b.bumpMap.channel),
      normalMapUv: z && y(b.normalMap.channel),
      displacementMapUv: K && y(b.displacementMap.channel),
      emissiveMapUv: H && y(b.emissiveMap.channel),
      metalnessMapUv: tt && y(b.metalnessMap.channel),
      roughnessMapUv: mt && y(b.roughnessMap.channel),
      anisotropyMapUv: j && y(b.anisotropyMap.channel),
      clearcoatMapUv: It && y(b.clearcoatMap.channel),
      clearcoatNormalMapUv: ht && y(b.clearcoatNormalMap.channel),
      clearcoatRoughnessMapUv: At && y(b.clearcoatRoughnessMap.channel),
      iridescenceMapUv: Rt && y(b.iridescenceMap.channel),
      iridescenceThicknessMapUv: rt && y(b.iridescenceThicknessMap.channel),
      sheenColorMapUv: xt && y(b.sheenColorMap.channel),
      sheenRoughnessMapUv: Ft && y(b.sheenRoughnessMap.channel),
      specularMapUv: Pt && y(b.specularMap.channel),
      specularColorMapUv: gt && y(b.specularColorMap.channel),
      specularIntensityMapUv: Vt && y(b.specularIntensityMap.channel),
      transmissionMapUv: N && y(b.transmissionMap.channel),
      thicknessMapUv: ct && y(b.thicknessMap.channel),
      alphaMapUv: bt && y(b.alphaMap.channel),
      vertexTangents: !!Y.attributes.tangent && (z || wt),
      vertexColors: b.vertexColors,
      vertexAlphas:
        b.vertexColors === !0 &&
        !!Y.attributes.color &&
        Y.attributes.color.itemSize === 4,
      pointsUvs: G.isPoints === !0 && !!Y.attributes.uv && (Wt || bt),
      fog: !!$,
      useFog: b.fog === !0,
      fogExp2: !!$ && $.isFogExp2,
      flatShading: b.flatShading === !0 && b.wireframe === !1,
      sizeAttenuation: b.sizeAttenuation === !0,
      logarithmicDepthBuffer: u,
      reversedDepthBuffer: yt,
      skinning: G.isSkinnedMesh === !0,
      morphTargets: Y.morphAttributes.position !== void 0,
      morphNormals: Y.morphAttributes.normal !== void 0,
      morphColors: Y.morphAttributes.color !== void 0,
      morphTargetsCount: vt,
      morphTextureStride: Ut,
      numDirLights: v.directional.length,
      numPointLights: v.point.length,
      numSpotLights: v.spot.length,
      numSpotLightMaps: v.spotLightMap.length,
      numRectAreaLights: v.rectArea.length,
      numHemiLights: v.hemi.length,
      numDirLightShadows: v.directionalShadowMap.length,
      numPointLightShadows: v.pointShadowMap.length,
      numSpotLightShadows: v.spotShadowMap.length,
      numSpotLightShadowsWithMaps: v.numSpotLightShadowsWithMaps,
      numLightProbes: v.numLightProbes,
      numClippingPlanes: o.numPlanes,
      numClipIntersection: o.numIntersection,
      dithering: b.dithering,
      shadowMapEnabled: i.shadowMap.enabled && P.length > 0,
      shadowMapType: i.shadowMap.type,
      toneMapping: Bt,
      decodeVideoTexture:
        Wt &&
        b.map.isVideoTexture === !0 &&
        Jt.getTransfer(b.map.colorSpace) === jt,
      decodeVideoTextureEmissive:
        H &&
        b.emissiveMap.isVideoTexture === !0 &&
        Jt.getTransfer(b.emissiveMap.colorSpace) === jt,
      premultipliedAlpha: b.premultipliedAlpha,
      doubleSided: b.side === cn,
      flipSided: b.side === Re,
      useDepthPacking: b.depthPacking >= 0,
      depthPacking: b.depthPacking || 0,
      index0AttributeName: b.index0AttributeName,
      extensionClipCullDistance:
        Ct &&
        b.extensions.clipCullDistance === !0 &&
        n.has("WEBGL_clip_cull_distance"),
      extensionMultiDraw:
        ((Ct && b.extensions.multiDraw === !0) || St) &&
        n.has("WEBGL_multi_draw"),
      rendererExtensionParallelShaderCompile: n.has(
        "KHR_parallel_shader_compile",
      ),
      customProgramCacheKey: b.customProgramCacheKey(),
    };
    return (
      (ie.vertexUv1s = l.has(1)),
      (ie.vertexUv2s = l.has(2)),
      (ie.vertexUv3s = l.has(3)),
      l.clear(),
      ie
    );
  }
  function p(b) {
    let v = [];
    if (
      (b.shaderID
        ? v.push(b.shaderID)
        : (v.push(b.customVertexShaderID), v.push(b.customFragmentShaderID)),
      b.defines !== void 0)
    )
      for (let P in b.defines) (v.push(P), v.push(b.defines[P]));
    return (
      b.isRawShaderMaterial === !1 &&
        (A(v, b), E(v, b), v.push(i.outputColorSpace)),
      v.push(b.customProgramCacheKey),
      v.join()
    );
  }
  function A(b, v) {
    (b.push(v.precision),
      b.push(v.outputColorSpace),
      b.push(v.envMapMode),
      b.push(v.envMapCubeUVHeight),
      b.push(v.mapUv),
      b.push(v.alphaMapUv),
      b.push(v.lightMapUv),
      b.push(v.aoMapUv),
      b.push(v.bumpMapUv),
      b.push(v.normalMapUv),
      b.push(v.displacementMapUv),
      b.push(v.emissiveMapUv),
      b.push(v.metalnessMapUv),
      b.push(v.roughnessMapUv),
      b.push(v.anisotropyMapUv),
      b.push(v.clearcoatMapUv),
      b.push(v.clearcoatNormalMapUv),
      b.push(v.clearcoatRoughnessMapUv),
      b.push(v.iridescenceMapUv),
      b.push(v.iridescenceThicknessMapUv),
      b.push(v.sheenColorMapUv),
      b.push(v.sheenRoughnessMapUv),
      b.push(v.specularMapUv),
      b.push(v.specularColorMapUv),
      b.push(v.specularIntensityMapUv),
      b.push(v.transmissionMapUv),
      b.push(v.thicknessMapUv),
      b.push(v.combine),
      b.push(v.fogExp2),
      b.push(v.sizeAttenuation),
      b.push(v.morphTargetsCount),
      b.push(v.morphAttributeCount),
      b.push(v.numDirLights),
      b.push(v.numPointLights),
      b.push(v.numSpotLights),
      b.push(v.numSpotLightMaps),
      b.push(v.numHemiLights),
      b.push(v.numRectAreaLights),
      b.push(v.numDirLightShadows),
      b.push(v.numPointLightShadows),
      b.push(v.numSpotLightShadows),
      b.push(v.numSpotLightShadowsWithMaps),
      b.push(v.numLightProbes),
      b.push(v.shadowMapType),
      b.push(v.toneMapping),
      b.push(v.numClippingPlanes),
      b.push(v.numClipIntersection),
      b.push(v.depthPacking));
  }
  function E(b, v) {
    (a.disableAll(),
      v.supportsVertexTextures && a.enable(0),
      v.instancing && a.enable(1),
      v.instancingColor && a.enable(2),
      v.instancingMorph && a.enable(3),
      v.matcap && a.enable(4),
      v.envMap && a.enable(5),
      v.normalMapObjectSpace && a.enable(6),
      v.normalMapTangentSpace && a.enable(7),
      v.clearcoat && a.enable(8),
      v.iridescence && a.enable(9),
      v.alphaTest && a.enable(10),
      v.vertexColors && a.enable(11),
      v.vertexAlphas && a.enable(12),
      v.vertexUv1s && a.enable(13),
      v.vertexUv2s && a.enable(14),
      v.vertexUv3s && a.enable(15),
      v.vertexTangents && a.enable(16),
      v.anisotropy && a.enable(17),
      v.alphaHash && a.enable(18),
      v.batching && a.enable(19),
      v.dispersion && a.enable(20),
      v.batchingColor && a.enable(21),
      v.gradientMap && a.enable(22),
      b.push(a.mask),
      a.disableAll(),
      v.fog && a.enable(0),
      v.useFog && a.enable(1),
      v.flatShading && a.enable(2),
      v.logarithmicDepthBuffer && a.enable(3),
      v.reversedDepthBuffer && a.enable(4),
      v.skinning && a.enable(5),
      v.morphTargets && a.enable(6),
      v.morphNormals && a.enable(7),
      v.morphColors && a.enable(8),
      v.premultipliedAlpha && a.enable(9),
      v.shadowMapEnabled && a.enable(10),
      v.doubleSided && a.enable(11),
      v.flipSided && a.enable(12),
      v.useDepthPacking && a.enable(13),
      v.dithering && a.enable(14),
      v.transmission && a.enable(15),
      v.sheen && a.enable(16),
      v.opaque && a.enable(17),
      v.pointsUvs && a.enable(18),
      v.decodeVideoTexture && a.enable(19),
      v.decodeVideoTextureEmissive && a.enable(20),
      v.alphaToCoverage && a.enable(21),
      b.push(a.mask));
  }
  function x(b) {
    let v = g[b.type],
      P;
    if (v) {
      let V = un[v];
      P = Zc.clone(V.uniforms);
    } else P = b.uniforms;
    return P;
  }
  function M(b, v) {
    let P;
    for (let V = 0, G = h.length; V < G; V++) {
      let $ = h[V];
      if ($.cacheKey === v) {
        ((P = $), ++P.usedTimes);
        break;
      }
    }
    return (P === void 0 && ((P = new Eg(i, v, b, r)), h.push(P)), P);
  }
  function R(b) {
    if (--b.usedTimes === 0) {
      let v = h.indexOf(b);
      ((h[v] = h[h.length - 1]), h.pop(), b.destroy());
    }
  }
  function I(b) {
    c.remove(b);
  }
  function U() {
    c.dispose();
  }
  return {
    getParameters: m,
    getProgramCacheKey: p,
    getUniforms: x,
    acquireProgram: M,
    releaseProgram: R,
    releaseShaderCache: I,
    programs: h,
    dispose: U,
  };
}
function Ag() {
  let i = new WeakMap();
  function t(o) {
    return i.has(o);
  }
  function e(o) {
    let a = i.get(o);
    return (a === void 0 && ((a = {}), i.set(o, a)), a);
  }
  function n(o) {
    i.delete(o);
  }
  function s(o, a, c) {
    i.get(o)[a] = c;
  }
  function r() {
    i = new WeakMap();
  }
  return { has: t, get: e, remove: n, update: s, dispose: r };
}
function Rg(i, t) {
  return i.groupOrder !== t.groupOrder
    ? i.groupOrder - t.groupOrder
    : i.renderOrder !== t.renderOrder
      ? i.renderOrder - t.renderOrder
      : i.material.id !== t.material.id
        ? i.material.id - t.material.id
        : i.z !== t.z
          ? i.z - t.z
          : i.id - t.id;
}
function vh(i, t) {
  return i.groupOrder !== t.groupOrder
    ? i.groupOrder - t.groupOrder
    : i.renderOrder !== t.renderOrder
      ? i.renderOrder - t.renderOrder
      : i.z !== t.z
        ? t.z - i.z
        : i.id - t.id;
}
function Mh() {
  let i = [],
    t = 0,
    e = [],
    n = [],
    s = [];
  function r() {
    ((t = 0), (e.length = 0), (n.length = 0), (s.length = 0));
  }
  function o(u, d, f, g, y, m) {
    let p = i[t];
    return (
      p === void 0
        ? ((p = {
            id: u.id,
            object: u,
            geometry: d,
            material: f,
            groupOrder: g,
            renderOrder: u.renderOrder,
            z: y,
            group: m,
          }),
          (i[t] = p))
        : ((p.id = u.id),
          (p.object = u),
          (p.geometry = d),
          (p.material = f),
          (p.groupOrder = g),
          (p.renderOrder = u.renderOrder),
          (p.z = y),
          (p.group = m)),
      t++,
      p
    );
  }
  function a(u, d, f, g, y, m) {
    let p = o(u, d, f, g, y, m);
    f.transmission > 0
      ? n.push(p)
      : f.transparent === !0
        ? s.push(p)
        : e.push(p);
  }
  function c(u, d, f, g, y, m) {
    let p = o(u, d, f, g, y, m);
    f.transmission > 0
      ? n.unshift(p)
      : f.transparent === !0
        ? s.unshift(p)
        : e.unshift(p);
  }
  function l(u, d) {
    (e.length > 1 && e.sort(u || Rg),
      n.length > 1 && n.sort(d || vh),
      s.length > 1 && s.sort(d || vh));
  }
  function h() {
    for (let u = t, d = i.length; u < d; u++) {
      let f = i[u];
      if (f.id === null) break;
      ((f.id = null),
        (f.object = null),
        (f.geometry = null),
        (f.material = null),
        (f.group = null));
    }
  }
  return {
    opaque: e,
    transmissive: n,
    transparent: s,
    init: r,
    push: a,
    unshift: c,
    finish: h,
    sort: l,
  };
}
function Cg() {
  let i = new WeakMap();
  function t(n, s) {
    let r = i.get(n),
      o;
    return (
      r === void 0
        ? ((o = new Mh()), i.set(n, [o]))
        : s >= r.length
          ? ((o = new Mh()), r.push(o))
          : (o = r[s]),
      o
    );
  }
  function e() {
    i = new WeakMap();
  }
  return { get: t, dispose: e };
}
function Ig() {
  let i = {};
  return {
    get: function (t) {
      if (i[t.id] !== void 0) return i[t.id];
      let e;
      switch (t.type) {
        case "DirectionalLight":
          e = { direction: new D(), color: new qt() };
          break;
        case "SpotLight":
          e = {
            position: new D(),
            direction: new D(),
            color: new qt(),
            distance: 0,
            coneCos: 0,
            penumbraCos: 0,
            decay: 0,
          };
          break;
        case "PointLight":
          e = { position: new D(), color: new qt(), distance: 0, decay: 0 };
          break;
        case "HemisphereLight":
          e = { direction: new D(), skyColor: new qt(), groundColor: new qt() };
          break;
        case "RectAreaLight":
          e = {
            color: new qt(),
            position: new D(),
            halfWidth: new D(),
            halfHeight: new D(),
          };
          break;
      }
      return ((i[t.id] = e), e);
    },
  };
}
function Pg() {
  let i = {};
  return {
    get: function (t) {
      if (i[t.id] !== void 0) return i[t.id];
      let e;
      switch (t.type) {
        case "DirectionalLight":
          e = {
            shadowIntensity: 1,
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new lt(),
          };
          break;
        case "SpotLight":
          e = {
            shadowIntensity: 1,
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new lt(),
          };
          break;
        case "PointLight":
          e = {
            shadowIntensity: 1,
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new lt(),
            shadowCameraNear: 1,
            shadowCameraFar: 1e3,
          };
          break;
      }
      return ((i[t.id] = e), e);
    },
  };
}
var Dg = 0;
function Lg(i, t) {
  return (
    (t.castShadow ? 2 : 0) -
    (i.castShadow ? 2 : 0) +
    (t.map ? 1 : 0) -
    (i.map ? 1 : 0)
  );
}
function Ug(i) {
  let t = new Ig(),
    e = Pg(),
    n = {
      version: 0,
      hash: {
        directionalLength: -1,
        pointLength: -1,
        spotLength: -1,
        rectAreaLength: -1,
        hemiLength: -1,
        numDirectionalShadows: -1,
        numPointShadows: -1,
        numSpotShadows: -1,
        numSpotMaps: -1,
        numLightProbes: -1,
      },
      ambient: [0, 0, 0],
      probe: [],
      directional: [],
      directionalShadow: [],
      directionalShadowMap: [],
      directionalShadowMatrix: [],
      spot: [],
      spotLightMap: [],
      spotShadow: [],
      spotShadowMap: [],
      spotLightMatrix: [],
      rectArea: [],
      rectAreaLTC1: null,
      rectAreaLTC2: null,
      point: [],
      pointShadow: [],
      pointShadowMap: [],
      pointShadowMatrix: [],
      hemi: [],
      numSpotLightShadowsWithMaps: 0,
      numLightProbes: 0,
    };
  for (let l = 0; l < 9; l++) n.probe.push(new D());
  let s = new D(),
    r = new ue(),
    o = new ue();
  function a(l) {
    let h = 0,
      u = 0,
      d = 0;
    for (let b = 0; b < 9; b++) n.probe[b].set(0, 0, 0);
    let f = 0,
      g = 0,
      y = 0,
      m = 0,
      p = 0,
      A = 0,
      E = 0,
      x = 0,
      M = 0,
      R = 0,
      I = 0;
    l.sort(Lg);
    for (let b = 0, v = l.length; b < v; b++) {
      let P = l[b],
        V = P.color,
        G = P.intensity,
        $ = P.distance,
        Y = P.shadow && P.shadow.map ? P.shadow.map.texture : null;
      if (P.isAmbientLight) ((h += V.r * G), (u += V.g * G), (d += V.b * G));
      else if (P.isLightProbe) {
        for (let q = 0; q < 9; q++)
          n.probe[q].addScaledVector(P.sh.coefficients[q], G);
        I++;
      } else if (P.isDirectionalLight) {
        let q = t.get(P);
        if ((q.color.copy(P.color).multiplyScalar(P.intensity), P.castShadow)) {
          let st = P.shadow,
            Z = e.get(P);
          ((Z.shadowIntensity = st.intensity),
            (Z.shadowBias = st.bias),
            (Z.shadowNormalBias = st.normalBias),
            (Z.shadowRadius = st.radius),
            (Z.shadowMapSize = st.mapSize),
            (n.directionalShadow[f] = Z),
            (n.directionalShadowMap[f] = Y),
            (n.directionalShadowMatrix[f] = P.shadow.matrix),
            A++);
        }
        ((n.directional[f] = q), f++);
      } else if (P.isSpotLight) {
        let q = t.get(P);
        (q.position.setFromMatrixPosition(P.matrixWorld),
          q.color.copy(V).multiplyScalar(G),
          (q.distance = $),
          (q.coneCos = Math.cos(P.angle)),
          (q.penumbraCos = Math.cos(P.angle * (1 - P.penumbra))),
          (q.decay = P.decay),
          (n.spot[y] = q));
        let st = P.shadow;
        if (
          (P.map &&
            ((n.spotLightMap[M] = P.map),
            M++,
            st.updateMatrices(P),
            P.castShadow && R++),
          (n.spotLightMatrix[y] = st.matrix),
          P.castShadow)
        ) {
          let Z = e.get(P);
          ((Z.shadowIntensity = st.intensity),
            (Z.shadowBias = st.bias),
            (Z.shadowNormalBias = st.normalBias),
            (Z.shadowRadius = st.radius),
            (Z.shadowMapSize = st.mapSize),
            (n.spotShadow[y] = Z),
            (n.spotShadowMap[y] = Y),
            x++);
        }
        y++;
      } else if (P.isRectAreaLight) {
        let q = t.get(P);
        (q.color.copy(V).multiplyScalar(G),
          q.halfWidth.set(P.width * 0.5, 0, 0),
          q.halfHeight.set(0, P.height * 0.5, 0),
          (n.rectArea[m] = q),
          m++);
      } else if (P.isPointLight) {
        let q = t.get(P);
        if (
          (q.color.copy(P.color).multiplyScalar(P.intensity),
          (q.distance = P.distance),
          (q.decay = P.decay),
          P.castShadow)
        ) {
          let st = P.shadow,
            Z = e.get(P);
          ((Z.shadowIntensity = st.intensity),
            (Z.shadowBias = st.bias),
            (Z.shadowNormalBias = st.normalBias),
            (Z.shadowRadius = st.radius),
            (Z.shadowMapSize = st.mapSize),
            (Z.shadowCameraNear = st.camera.near),
            (Z.shadowCameraFar = st.camera.far),
            (n.pointShadow[g] = Z),
            (n.pointShadowMap[g] = Y),
            (n.pointShadowMatrix[g] = P.shadow.matrix),
            E++);
        }
        ((n.point[g] = q), g++);
      } else if (P.isHemisphereLight) {
        let q = t.get(P);
        (q.skyColor.copy(P.color).multiplyScalar(G),
          q.groundColor.copy(P.groundColor).multiplyScalar(G),
          (n.hemi[p] = q),
          p++);
      }
    }
    (m > 0 &&
      (i.has("OES_texture_float_linear") === !0
        ? ((n.rectAreaLTC1 = ft.LTC_FLOAT_1), (n.rectAreaLTC2 = ft.LTC_FLOAT_2))
        : ((n.rectAreaLTC1 = ft.LTC_HALF_1), (n.rectAreaLTC2 = ft.LTC_HALF_2))),
      (n.ambient[0] = h),
      (n.ambient[1] = u),
      (n.ambient[2] = d));
    let U = n.hash;
    (U.directionalLength !== f ||
      U.pointLength !== g ||
      U.spotLength !== y ||
      U.rectAreaLength !== m ||
      U.hemiLength !== p ||
      U.numDirectionalShadows !== A ||
      U.numPointShadows !== E ||
      U.numSpotShadows !== x ||
      U.numSpotMaps !== M ||
      U.numLightProbes !== I) &&
      ((n.directional.length = f),
      (n.spot.length = y),
      (n.rectArea.length = m),
      (n.point.length = g),
      (n.hemi.length = p),
      (n.directionalShadow.length = A),
      (n.directionalShadowMap.length = A),
      (n.pointShadow.length = E),
      (n.pointShadowMap.length = E),
      (n.spotShadow.length = x),
      (n.spotShadowMap.length = x),
      (n.directionalShadowMatrix.length = A),
      (n.pointShadowMatrix.length = E),
      (n.spotLightMatrix.length = x + M - R),
      (n.spotLightMap.length = M),
      (n.numSpotLightShadowsWithMaps = R),
      (n.numLightProbes = I),
      (U.directionalLength = f),
      (U.pointLength = g),
      (U.spotLength = y),
      (U.rectAreaLength = m),
      (U.hemiLength = p),
      (U.numDirectionalShadows = A),
      (U.numPointShadows = E),
      (U.numSpotShadows = x),
      (U.numSpotMaps = M),
      (U.numLightProbes = I),
      (n.version = Dg++));
  }
  function c(l, h) {
    let u = 0,
      d = 0,
      f = 0,
      g = 0,
      y = 0,
      m = h.matrixWorldInverse;
    for (let p = 0, A = l.length; p < A; p++) {
      let E = l[p];
      if (E.isDirectionalLight) {
        let x = n.directional[u];
        (x.direction.setFromMatrixPosition(E.matrixWorld),
          s.setFromMatrixPosition(E.target.matrixWorld),
          x.direction.sub(s),
          x.direction.transformDirection(m),
          u++);
      } else if (E.isSpotLight) {
        let x = n.spot[f];
        (x.position.setFromMatrixPosition(E.matrixWorld),
          x.position.applyMatrix4(m),
          x.direction.setFromMatrixPosition(E.matrixWorld),
          s.setFromMatrixPosition(E.target.matrixWorld),
          x.direction.sub(s),
          x.direction.transformDirection(m),
          f++);
      } else if (E.isRectAreaLight) {
        let x = n.rectArea[g];
        (x.position.setFromMatrixPosition(E.matrixWorld),
          x.position.applyMatrix4(m),
          o.identity(),
          r.copy(E.matrixWorld),
          r.premultiply(m),
          o.extractRotation(r),
          x.halfWidth.set(E.width * 0.5, 0, 0),
          x.halfHeight.set(0, E.height * 0.5, 0),
          x.halfWidth.applyMatrix4(o),
          x.halfHeight.applyMatrix4(o),
          g++);
      } else if (E.isPointLight) {
        let x = n.point[d];
        (x.position.setFromMatrixPosition(E.matrixWorld),
          x.position.applyMatrix4(m),
          d++);
      } else if (E.isHemisphereLight) {
        let x = n.hemi[y];
        (x.direction.setFromMatrixPosition(E.matrixWorld),
          x.direction.transformDirection(m),
          y++);
      }
    }
  }
  return { setup: a, setupView: c, state: n };
}
function Sh(i) {
  let t = new Ug(i),
    e = [],
    n = [];
  function s(h) {
    ((l.camera = h), (e.length = 0), (n.length = 0));
  }
  function r(h) {
    e.push(h);
  }
  function o(h) {
    n.push(h);
  }
  function a() {
    t.setup(e);
  }
  function c(h) {
    t.setupView(e, h);
  }
  let l = {
    lightsArray: e,
    shadowsArray: n,
    camera: null,
    lights: t,
    transmissionRenderTarget: {},
  };
  return {
    init: s,
    state: l,
    setupLights: a,
    setupLightsView: c,
    pushLight: r,
    pushShadow: o,
  };
}
function Ng(i) {
  let t = new WeakMap();
  function e(s, r = 0) {
    let o = t.get(s),
      a;
    return (
      o === void 0
        ? ((a = new Sh(i)), t.set(s, [a]))
        : r >= o.length
          ? ((a = new Sh(i)), o.push(a))
          : (a = o[r]),
      a
    );
  }
  function n() {
    t = new WeakMap();
  }
  return { get: e, dispose: n };
}
var Fg = `void main() {
	gl_Position = vec4( position, 1.0 );
}`,
  Og = `uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;
function Bg(i, t, e) {
  let n = new Bi(),
    s = new lt(),
    r = new lt(),
    o = new ce(),
    a = new Fr({ depthPacking: Fc }),
    c = new Or(),
    l = {},
    h = e.maxTextureSize,
    u = { [Mn]: Re, [Re]: Mn, [cn]: cn },
    d = new en({
      defines: { VSM_SAMPLES: 8 },
      uniforms: {
        shadow_pass: { value: null },
        resolution: { value: new lt() },
        radius: { value: 4 },
      },
      vertexShader: Fg,
      fragmentShader: Og,
    }),
    f = d.clone();
  f.defines.HORIZONTAL_PASS = 1;
  let g = new Le();
  g.setAttribute(
    "position",
    new Ae(new Float32Array([-1, -1, 0.5, 3, -1, 0.5, -1, 3, 0.5]), 3),
  );
  let y = new ve(g, d),
    m = this;
  ((this.enabled = !1),
    (this.autoUpdate = !0),
    (this.needsUpdate = !1),
    (this.type = za));
  let p = this.type;
  this.render = function (R, I, U) {
    if (
      m.enabled === !1 ||
      (m.autoUpdate === !1 && m.needsUpdate === !1) ||
      R.length === 0
    )
      return;
    let b = i.getRenderTarget(),
      v = i.getActiveCubeFace(),
      P = i.getActiveMipmapLevel(),
      V = i.state;
    (V.setBlending(bn),
      V.buffers.depth.getReversed() === !0
        ? V.buffers.color.setClear(0, 0, 0, 0)
        : V.buffers.color.setClear(1, 1, 1, 1),
      V.buffers.depth.setTest(!0),
      V.setScissorTest(!1));
    let G = p !== ln && this.type === ln,
      $ = p === ln && this.type !== ln;
    for (let Y = 0, q = R.length; Y < q; Y++) {
      let st = R[Y],
        Z = st.shadow;
      if (Z === void 0) {
        console.warn("THREE.WebGLShadowMap:", st, "has no shadow.");
        continue;
      }
      if (Z.autoUpdate === !1 && Z.needsUpdate === !1) continue;
      s.copy(Z.mapSize);
      let ut = Z.getFrameExtents();
      if (
        (s.multiply(ut),
        r.copy(Z.mapSize),
        (s.x > h || s.y > h) &&
          (s.x > h &&
            ((r.x = Math.floor(h / ut.x)),
            (s.x = r.x * ut.x),
            (Z.mapSize.x = r.x)),
          s.y > h &&
            ((r.y = Math.floor(h / ut.y)),
            (s.y = r.y * ut.y),
            (Z.mapSize.y = r.y))),
        Z.map === null || G === !0 || $ === !0)
      ) {
        let vt = this.type !== ln ? { minFilter: Xe, magFilter: Xe } : {};
        (Z.map !== null && Z.map.dispose(),
          (Z.map = new an(s.x, s.y, vt)),
          (Z.map.texture.name = st.name + ".shadowMap"),
          Z.camera.updateProjectionMatrix());
      }
      (i.setRenderTarget(Z.map), i.clear());
      let pt = Z.getViewportCount();
      for (let vt = 0; vt < pt; vt++) {
        let Ut = Z.getViewport(vt);
        (o.set(r.x * Ut.x, r.y * Ut.y, r.x * Ut.z, r.y * Ut.w),
          V.viewport(o),
          Z.updateMatrices(st, vt),
          (n = Z.getFrustum()),
          x(I, U, Z.camera, st, this.type));
      }
      (Z.isPointLightShadow !== !0 && this.type === ln && A(Z, U),
        (Z.needsUpdate = !1));
    }
    ((p = this.type), (m.needsUpdate = !1), i.setRenderTarget(b, v, P));
  };
  function A(R, I) {
    let U = t.update(y);
    (d.defines.VSM_SAMPLES !== R.blurSamples &&
      ((d.defines.VSM_SAMPLES = R.blurSamples),
      (f.defines.VSM_SAMPLES = R.blurSamples),
      (d.needsUpdate = !0),
      (f.needsUpdate = !0)),
      R.mapPass === null && (R.mapPass = new an(s.x, s.y)),
      (d.uniforms.shadow_pass.value = R.map.texture),
      (d.uniforms.resolution.value = R.mapSize),
      (d.uniforms.radius.value = R.radius),
      i.setRenderTarget(R.mapPass),
      i.clear(),
      i.renderBufferDirect(I, null, U, d, y, null),
      (f.uniforms.shadow_pass.value = R.mapPass.texture),
      (f.uniforms.resolution.value = R.mapSize),
      (f.uniforms.radius.value = R.radius),
      i.setRenderTarget(R.map),
      i.clear(),
      i.renderBufferDirect(I, null, U, f, y, null));
  }
  function E(R, I, U, b) {
    let v = null,
      P =
        U.isPointLight === !0
          ? R.customDistanceMaterial
          : R.customDepthMaterial;
    if (P !== void 0) v = P;
    else if (
      ((v = U.isPointLight === !0 ? c : a),
      (i.localClippingEnabled &&
        I.clipShadows === !0 &&
        Array.isArray(I.clippingPlanes) &&
        I.clippingPlanes.length !== 0) ||
        (I.displacementMap && I.displacementScale !== 0) ||
        (I.alphaMap && I.alphaTest > 0) ||
        (I.map && I.alphaTest > 0) ||
        I.alphaToCoverage === !0)
    ) {
      let V = v.uuid,
        G = I.uuid,
        $ = l[V];
      $ === void 0 && (($ = {}), (l[V] = $));
      let Y = $[G];
      (Y === void 0 &&
        ((Y = v.clone()), ($[G] = Y), I.addEventListener("dispose", M)),
        (v = Y));
    }
    if (
      ((v.visible = I.visible),
      (v.wireframe = I.wireframe),
      b === ln
        ? (v.side = I.shadowSide !== null ? I.shadowSide : I.side)
        : (v.side = I.shadowSide !== null ? I.shadowSide : u[I.side]),
      (v.alphaMap = I.alphaMap),
      (v.alphaTest = I.alphaToCoverage === !0 ? 0.5 : I.alphaTest),
      (v.map = I.map),
      (v.clipShadows = I.clipShadows),
      (v.clippingPlanes = I.clippingPlanes),
      (v.clipIntersection = I.clipIntersection),
      (v.displacementMap = I.displacementMap),
      (v.displacementScale = I.displacementScale),
      (v.displacementBias = I.displacementBias),
      (v.wireframeLinewidth = I.wireframeLinewidth),
      (v.linewidth = I.linewidth),
      U.isPointLight === !0 && v.isMeshDistanceMaterial === !0)
    ) {
      let V = i.properties.get(v);
      V.light = U;
    }
    return v;
  }
  function x(R, I, U, b, v) {
    if (R.visible === !1) return;
    if (
      R.layers.test(I.layers) &&
      (R.isMesh || R.isLine || R.isPoints) &&
      (R.castShadow || (R.receiveShadow && v === ln)) &&
      (!R.frustumCulled || n.intersectsObject(R))
    ) {
      R.modelViewMatrix.multiplyMatrices(U.matrixWorldInverse, R.matrixWorld);
      let G = t.update(R),
        $ = R.material;
      if (Array.isArray($)) {
        let Y = G.groups;
        for (let q = 0, st = Y.length; q < st; q++) {
          let Z = Y[q],
            ut = $[Z.materialIndex];
          if (ut && ut.visible) {
            let pt = E(R, ut, b, v);
            (R.onBeforeShadow(i, R, I, U, G, pt, Z),
              i.renderBufferDirect(U, null, G, pt, R, Z),
              R.onAfterShadow(i, R, I, U, G, pt, Z));
          }
        }
      } else if ($.visible) {
        let Y = E(R, $, b, v);
        (R.onBeforeShadow(i, R, I, U, G, Y, null),
          i.renderBufferDirect(U, null, G, Y, R, null),
          R.onAfterShadow(i, R, I, U, G, Y, null));
      }
    }
    let V = R.children;
    for (let G = 0, $ = V.length; G < $; G++) x(V[G], I, U, b, v);
  }
  function M(R) {
    R.target.removeEventListener("dispose", M);
    for (let U in l) {
      let b = l[U],
        v = R.target.uuid;
      v in b && (b[v].dispose(), delete b[v]);
    }
  }
}
var zg = {
  [Jr]: $r,
  [Kr]: to,
  [jr]: eo,
  [Qn]: Qr,
  [$r]: Jr,
  [to]: Kr,
  [eo]: jr,
  [Qr]: Qn,
};
function kg(i, t) {
  function e() {
    let N = !1,
      ct = new ce(),
      dt = null,
      bt = new ce(0, 0, 0, 0);
    return {
      setMask: function (ot) {
        dt !== ot && !N && (i.colorMask(ot, ot, ot, ot), (dt = ot));
      },
      setLocked: function (ot) {
        N = ot;
      },
      setClear: function (ot, et, Ct, Bt, ie) {
        (ie === !0 && ((ot *= Bt), (et *= Bt), (Ct *= Bt)),
          ct.set(ot, et, Ct, Bt),
          bt.equals(ct) === !1 && (i.clearColor(ot, et, Ct, Bt), bt.copy(ct)));
      },
      reset: function () {
        ((N = !1), (dt = null), bt.set(-1, 0, 0, 0));
      },
    };
  }
  function n() {
    let N = !1,
      ct = !1,
      dt = null,
      bt = null,
      ot = null;
    return {
      setReversed: function (et) {
        if (ct !== et) {
          let Ct = t.get("EXT_clip_control");
          (et
            ? Ct.clipControlEXT(Ct.LOWER_LEFT_EXT, Ct.ZERO_TO_ONE_EXT)
            : Ct.clipControlEXT(Ct.LOWER_LEFT_EXT, Ct.NEGATIVE_ONE_TO_ONE_EXT),
            (ct = et));
          let Bt = ot;
          ((ot = null), this.setClear(Bt));
        }
      },
      getReversed: function () {
        return ct;
      },
      setTest: function (et) {
        et ? nt(i.DEPTH_TEST) : yt(i.DEPTH_TEST);
      },
      setMask: function (et) {
        dt !== et && !N && (i.depthMask(et), (dt = et));
      },
      setFunc: function (et) {
        if ((ct && (et = zg[et]), bt !== et)) {
          switch (et) {
            case Jr:
              i.depthFunc(i.NEVER);
              break;
            case $r:
              i.depthFunc(i.ALWAYS);
              break;
            case Kr:
              i.depthFunc(i.LESS);
              break;
            case Qn:
              i.depthFunc(i.LEQUAL);
              break;
            case jr:
              i.depthFunc(i.EQUAL);
              break;
            case Qr:
              i.depthFunc(i.GEQUAL);
              break;
            case to:
              i.depthFunc(i.GREATER);
              break;
            case eo:
              i.depthFunc(i.NOTEQUAL);
              break;
            default:
              i.depthFunc(i.LEQUAL);
          }
          bt = et;
        }
      },
      setLocked: function (et) {
        N = et;
      },
      setClear: function (et) {
        ot !== et && (ct && (et = 1 - et), i.clearDepth(et), (ot = et));
      },
      reset: function () {
        ((N = !1), (dt = null), (bt = null), (ot = null), (ct = !1));
      },
    };
  }
  function s() {
    let N = !1,
      ct = null,
      dt = null,
      bt = null,
      ot = null,
      et = null,
      Ct = null,
      Bt = null,
      ie = null;
    return {
      setTest: function (Kt) {
        N || (Kt ? nt(i.STENCIL_TEST) : yt(i.STENCIL_TEST));
      },
      setMask: function (Kt) {
        ct !== Kt && !N && (i.stencilMask(Kt), (ct = Kt));
      },
      setFunc: function (Kt, pn, rn) {
        (dt !== Kt || bt !== pn || ot !== rn) &&
          (i.stencilFunc(Kt, pn, rn), (dt = Kt), (bt = pn), (ot = rn));
      },
      setOp: function (Kt, pn, rn) {
        (et !== Kt || Ct !== pn || Bt !== rn) &&
          (i.stencilOp(Kt, pn, rn), (et = Kt), (Ct = pn), (Bt = rn));
      },
      setLocked: function (Kt) {
        N = Kt;
      },
      setClear: function (Kt) {
        ie !== Kt && (i.clearStencil(Kt), (ie = Kt));
      },
      reset: function () {
        ((N = !1),
          (ct = null),
          (dt = null),
          (bt = null),
          (ot = null),
          (et = null),
          (Ct = null),
          (Bt = null),
          (ie = null));
      },
    };
  }
  let r = new e(),
    o = new n(),
    a = new s(),
    c = new WeakMap(),
    l = new WeakMap(),
    h = {},
    u = {},
    d = new WeakMap(),
    f = [],
    g = null,
    y = !1,
    m = null,
    p = null,
    A = null,
    E = null,
    x = null,
    M = null,
    R = null,
    I = new qt(0, 0, 0),
    U = 0,
    b = !1,
    v = null,
    P = null,
    V = null,
    G = null,
    $ = null,
    Y = i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
    q = !1,
    st = 0,
    Z = i.getParameter(i.VERSION);
  Z.indexOf("WebGL") !== -1
    ? ((st = parseFloat(/^WebGL (\d)/.exec(Z)[1])), (q = st >= 1))
    : Z.indexOf("OpenGL ES") !== -1 &&
      ((st = parseFloat(/^OpenGL ES (\d)/.exec(Z)[1])), (q = st >= 2));
  let ut = null,
    pt = {},
    vt = i.getParameter(i.SCISSOR_BOX),
    Ut = i.getParameter(i.VIEWPORT),
    kt = new ce().fromArray(vt),
    Zt = new ce().fromArray(Ut);
  function Yt(N, ct, dt, bt) {
    let ot = new Uint8Array(4),
      et = i.createTexture();
    (i.bindTexture(N, et),
      i.texParameteri(N, i.TEXTURE_MIN_FILTER, i.NEAREST),
      i.texParameteri(N, i.TEXTURE_MAG_FILTER, i.NEAREST));
    for (let Ct = 0; Ct < dt; Ct++)
      N === i.TEXTURE_3D || N === i.TEXTURE_2D_ARRAY
        ? i.texImage3D(ct, 0, i.RGBA, 1, 1, bt, 0, i.RGBA, i.UNSIGNED_BYTE, ot)
        : i.texImage2D(
            ct + Ct,
            0,
            i.RGBA,
            1,
            1,
            0,
            i.RGBA,
            i.UNSIGNED_BYTE,
            ot,
          );
    return et;
  }
  let Q = {};
  ((Q[i.TEXTURE_2D] = Yt(i.TEXTURE_2D, i.TEXTURE_2D, 1)),
    (Q[i.TEXTURE_CUBE_MAP] = Yt(
      i.TEXTURE_CUBE_MAP,
      i.TEXTURE_CUBE_MAP_POSITIVE_X,
      6,
    )),
    (Q[i.TEXTURE_2D_ARRAY] = Yt(i.TEXTURE_2D_ARRAY, i.TEXTURE_2D_ARRAY, 1, 1)),
    (Q[i.TEXTURE_3D] = Yt(i.TEXTURE_3D, i.TEXTURE_3D, 1, 1)),
    r.setClear(0, 0, 0, 1),
    o.setClear(1),
    a.setClear(0),
    nt(i.DEPTH_TEST),
    o.setFunc(Qn),
    B(!1),
    z(Ba),
    nt(i.CULL_FACE),
    T(bn));
  function nt(N) {
    h[N] !== !0 && (i.enable(N), (h[N] = !0));
  }
  function yt(N) {
    h[N] !== !1 && (i.disable(N), (h[N] = !1));
  }
  function Et(N, ct) {
    return u[N] !== ct
      ? (i.bindFramebuffer(N, ct),
        (u[N] = ct),
        N === i.DRAW_FRAMEBUFFER && (u[i.FRAMEBUFFER] = ct),
        N === i.FRAMEBUFFER && (u[i.DRAW_FRAMEBUFFER] = ct),
        !0)
      : !1;
  }
  function St(N, ct) {
    let dt = f,
      bt = !1;
    if (N) {
      ((dt = d.get(ct)), dt === void 0 && ((dt = []), d.set(ct, dt)));
      let ot = N.textures;
      if (dt.length !== ot.length || dt[0] !== i.COLOR_ATTACHMENT0) {
        for (let et = 0, Ct = ot.length; et < Ct; et++)
          dt[et] = i.COLOR_ATTACHMENT0 + et;
        ((dt.length = ot.length), (bt = !0));
      }
    } else dt[0] !== i.BACK && ((dt[0] = i.BACK), (bt = !0));
    bt && i.drawBuffers(dt);
  }
  function Wt(N) {
    return g !== N ? (i.useProgram(N), (g = N), !0) : !1;
  }
  let Qt = {
    [Un]: i.FUNC_ADD,
    [cc]: i.FUNC_SUBTRACT,
    [hc]: i.FUNC_REVERSE_SUBTRACT,
  };
  ((Qt[uc] = i.MIN), (Qt[dc] = i.MAX));
  let C = {
    [fc]: i.ZERO,
    [pc]: i.ONE,
    [mc]: i.SRC_COLOR,
    [Mr]: i.SRC_ALPHA,
    [Mc]: i.SRC_ALPHA_SATURATE,
    [yc]: i.DST_COLOR,
    [_c]: i.DST_ALPHA,
    [gc]: i.ONE_MINUS_SRC_COLOR,
    [Sr]: i.ONE_MINUS_SRC_ALPHA,
    [vc]: i.ONE_MINUS_DST_COLOR,
    [xc]: i.ONE_MINUS_DST_ALPHA,
    [Sc]: i.CONSTANT_COLOR,
    [bc]: i.ONE_MINUS_CONSTANT_COLOR,
    [Ec]: i.CONSTANT_ALPHA,
    [Tc]: i.ONE_MINUS_CONSTANT_ALPHA,
  };
  function T(N, ct, dt, bt, ot, et, Ct, Bt, ie, Kt) {
    if (N === bn) {
      y === !0 && (yt(i.BLEND), (y = !1));
      return;
    }
    if ((y === !1 && (nt(i.BLEND), (y = !0)), N !== lc)) {
      if (N !== m || Kt !== b) {
        if (
          ((p !== Un || x !== Un) &&
            (i.blendEquation(i.FUNC_ADD), (p = Un), (x = Un)),
          Kt)
        )
          switch (N) {
            case jn:
              i.blendFuncSeparate(
                i.ONE,
                i.ONE_MINUS_SRC_ALPHA,
                i.ONE,
                i.ONE_MINUS_SRC_ALPHA,
              );
              break;
            case ka:
              i.blendFunc(i.ONE, i.ONE);
              break;
            case Va:
              i.blendFuncSeparate(i.ZERO, i.ONE_MINUS_SRC_COLOR, i.ZERO, i.ONE);
              break;
            case Ha:
              i.blendFuncSeparate(
                i.DST_COLOR,
                i.ONE_MINUS_SRC_ALPHA,
                i.ZERO,
                i.ONE,
              );
              break;
            default:
              console.error("THREE.WebGLState: Invalid blending: ", N);
              break;
          }
        else
          switch (N) {
            case jn:
              i.blendFuncSeparate(
                i.SRC_ALPHA,
                i.ONE_MINUS_SRC_ALPHA,
                i.ONE,
                i.ONE_MINUS_SRC_ALPHA,
              );
              break;
            case ka:
              i.blendFuncSeparate(i.SRC_ALPHA, i.ONE, i.ONE, i.ONE);
              break;
            case Va:
              console.error(
                "THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true",
              );
              break;
            case Ha:
              console.error(
                "THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true",
              );
              break;
            default:
              console.error("THREE.WebGLState: Invalid blending: ", N);
              break;
          }
        ((A = null),
          (E = null),
          (M = null),
          (R = null),
          I.set(0, 0, 0),
          (U = 0),
          (m = N),
          (b = Kt));
      }
      return;
    }
    ((ot = ot || ct),
      (et = et || dt),
      (Ct = Ct || bt),
      (ct !== p || ot !== x) &&
        (i.blendEquationSeparate(Qt[ct], Qt[ot]), (p = ct), (x = ot)),
      (dt !== A || bt !== E || et !== M || Ct !== R) &&
        (i.blendFuncSeparate(C[dt], C[bt], C[et], C[Ct]),
        (A = dt),
        (E = bt),
        (M = et),
        (R = Ct)),
      (Bt.equals(I) === !1 || ie !== U) &&
        (i.blendColor(Bt.r, Bt.g, Bt.b, ie), I.copy(Bt), (U = ie)),
      (m = N),
      (b = !1));
  }
  function L(N, ct) {
    N.side === cn ? yt(i.CULL_FACE) : nt(i.CULL_FACE);
    let dt = N.side === Re;
    (ct && (dt = !dt),
      B(dt),
      N.blending === jn && N.transparent === !1
        ? T(bn)
        : T(
            N.blending,
            N.blendEquation,
            N.blendSrc,
            N.blendDst,
            N.blendEquationAlpha,
            N.blendSrcAlpha,
            N.blendDstAlpha,
            N.blendColor,
            N.blendAlpha,
            N.premultipliedAlpha,
          ),
      o.setFunc(N.depthFunc),
      o.setTest(N.depthTest),
      o.setMask(N.depthWrite),
      r.setMask(N.colorWrite));
    let bt = N.stencilWrite;
    (a.setTest(bt),
      bt &&
        (a.setMask(N.stencilWriteMask),
        a.setFunc(N.stencilFunc, N.stencilRef, N.stencilFuncMask),
        a.setOp(N.stencilFail, N.stencilZFail, N.stencilZPass)),
      H(N.polygonOffset, N.polygonOffsetFactor, N.polygonOffsetUnits),
      N.alphaToCoverage === !0
        ? nt(i.SAMPLE_ALPHA_TO_COVERAGE)
        : yt(i.SAMPLE_ALPHA_TO_COVERAGE));
  }
  function B(N) {
    v !== N && (N ? i.frontFace(i.CW) : i.frontFace(i.CCW), (v = N));
  }
  function z(N) {
    (N !== oc
      ? (nt(i.CULL_FACE),
        N !== P &&
          (N === Ba
            ? i.cullFace(i.BACK)
            : N === ac
              ? i.cullFace(i.FRONT)
              : i.cullFace(i.FRONT_AND_BACK)))
      : yt(i.CULL_FACE),
      (P = N));
  }
  function K(N) {
    N !== V && (q && i.lineWidth(N), (V = N));
  }
  function H(N, ct, dt) {
    N
      ? (nt(i.POLYGON_OFFSET_FILL),
        (G !== ct || $ !== dt) && (i.polygonOffset(ct, dt), (G = ct), ($ = dt)))
      : yt(i.POLYGON_OFFSET_FILL);
  }
  function tt(N) {
    N ? nt(i.SCISSOR_TEST) : yt(i.SCISSOR_TEST);
  }
  function mt(N) {
    (N === void 0 && (N = i.TEXTURE0 + Y - 1),
      ut !== N && (i.activeTexture(N), (ut = N)));
  }
  function wt(N, ct, dt) {
    dt === void 0 && (ut === null ? (dt = i.TEXTURE0 + Y - 1) : (dt = ut));
    let bt = pt[dt];
    (bt === void 0 && ((bt = { type: void 0, texture: void 0 }), (pt[dt] = bt)),
      (bt.type !== N || bt.texture !== ct) &&
        (ut !== dt && (i.activeTexture(dt), (ut = dt)),
        i.bindTexture(N, ct || Q[N]),
        (bt.type = N),
        (bt.texture = ct)));
  }
  function w() {
    let N = pt[ut];
    N !== void 0 &&
      N.type !== void 0 &&
      (i.bindTexture(N.type, null), (N.type = void 0), (N.texture = void 0));
  }
  function _() {
    try {
      i.compressedTexImage2D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function k() {
    try {
      i.compressedTexImage3D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function J() {
    try {
      i.texSubImage2D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function it() {
    try {
      i.texSubImage3D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function j() {
    try {
      i.compressedTexSubImage2D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function It() {
    try {
      i.compressedTexSubImage3D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function ht() {
    try {
      i.texStorage2D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function At() {
    try {
      i.texStorage3D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function Rt() {
    try {
      i.texImage2D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function rt() {
    try {
      i.texImage3D(...arguments);
    } catch (N) {
      console.error("THREE.WebGLState:", N);
    }
  }
  function xt(N) {
    kt.equals(N) === !1 && (i.scissor(N.x, N.y, N.z, N.w), kt.copy(N));
  }
  function Ft(N) {
    Zt.equals(N) === !1 && (i.viewport(N.x, N.y, N.z, N.w), Zt.copy(N));
  }
  function Pt(N, ct) {
    let dt = l.get(ct);
    dt === void 0 && ((dt = new WeakMap()), l.set(ct, dt));
    let bt = dt.get(N);
    bt === void 0 && ((bt = i.getUniformBlockIndex(ct, N.name)), dt.set(N, bt));
  }
  function gt(N, ct) {
    let bt = l.get(ct).get(N);
    c.get(ct) !== bt &&
      (i.uniformBlockBinding(ct, bt, N.__bindingPointIndex), c.set(ct, bt));
  }
  function Vt() {
    (i.disable(i.BLEND),
      i.disable(i.CULL_FACE),
      i.disable(i.DEPTH_TEST),
      i.disable(i.POLYGON_OFFSET_FILL),
      i.disable(i.SCISSOR_TEST),
      i.disable(i.STENCIL_TEST),
      i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),
      i.blendEquation(i.FUNC_ADD),
      i.blendFunc(i.ONE, i.ZERO),
      i.blendFuncSeparate(i.ONE, i.ZERO, i.ONE, i.ZERO),
      i.blendColor(0, 0, 0, 0),
      i.colorMask(!0, !0, !0, !0),
      i.clearColor(0, 0, 0, 0),
      i.depthMask(!0),
      i.depthFunc(i.LESS),
      o.setReversed(!1),
      i.clearDepth(1),
      i.stencilMask(4294967295),
      i.stencilFunc(i.ALWAYS, 0, 4294967295),
      i.stencilOp(i.KEEP, i.KEEP, i.KEEP),
      i.clearStencil(0),
      i.cullFace(i.BACK),
      i.frontFace(i.CCW),
      i.polygonOffset(0, 0),
      i.activeTexture(i.TEXTURE0),
      i.bindFramebuffer(i.FRAMEBUFFER, null),
      i.bindFramebuffer(i.DRAW_FRAMEBUFFER, null),
      i.bindFramebuffer(i.READ_FRAMEBUFFER, null),
      i.useProgram(null),
      i.lineWidth(1),
      i.scissor(0, 0, i.canvas.width, i.canvas.height),
      i.viewport(0, 0, i.canvas.width, i.canvas.height),
      (h = {}),
      (ut = null),
      (pt = {}),
      (u = {}),
      (d = new WeakMap()),
      (f = []),
      (g = null),
      (y = !1),
      (m = null),
      (p = null),
      (A = null),
      (E = null),
      (x = null),
      (M = null),
      (R = null),
      (I = new qt(0, 0, 0)),
      (U = 0),
      (b = !1),
      (v = null),
      (P = null),
      (V = null),
      (G = null),
      ($ = null),
      kt.set(0, 0, i.canvas.width, i.canvas.height),
      Zt.set(0, 0, i.canvas.width, i.canvas.height),
      r.reset(),
      o.reset(),
      a.reset());
  }
  return {
    buffers: { color: r, depth: o, stencil: a },
    enable: nt,
    disable: yt,
    bindFramebuffer: Et,
    drawBuffers: St,
    useProgram: Wt,
    setBlending: T,
    setMaterial: L,
    setFlipSided: B,
    setCullFace: z,
    setLineWidth: K,
    setPolygonOffset: H,
    setScissorTest: tt,
    activeTexture: mt,
    bindTexture: wt,
    unbindTexture: w,
    compressedTexImage2D: _,
    compressedTexImage3D: k,
    texImage2D: Rt,
    texImage3D: rt,
    updateUBOMapping: Pt,
    uniformBlockBinding: gt,
    texStorage2D: ht,
    texStorage3D: At,
    texSubImage2D: J,
    texSubImage3D: it,
    compressedTexSubImage2D: j,
    compressedTexSubImage3D: It,
    scissor: xt,
    viewport: Ft,
    reset: Vt,
  };
}
function Vg(i, t, e, n, s, r, o) {
  let a = t.has("WEBGL_multisampled_render_to_texture")
      ? t.get("WEBGL_multisampled_render_to_texture")
      : null,
    c =
      typeof navigator > "u" ? !1 : /OculusBrowser/g.test(navigator.userAgent),
    l = new lt(),
    h = new WeakMap(),
    u,
    d = new WeakMap(),
    f = !1;
  try {
    f =
      typeof OffscreenCanvas < "u" &&
      new OffscreenCanvas(1, 1).getContext("2d") !== null;
  } catch {}
  function g(w, _) {
    return f ? new OffscreenCanvas(w, _) : ms("canvas");
  }
  function y(w, _, k) {
    let J = 1,
      it = wt(w);
    if (
      ((it.width > k || it.height > k) &&
        (J = k / Math.max(it.width, it.height)),
      J < 1)
    )
      if (
        (typeof HTMLImageElement < "u" && w instanceof HTMLImageElement) ||
        (typeof HTMLCanvasElement < "u" && w instanceof HTMLCanvasElement) ||
        (typeof ImageBitmap < "u" && w instanceof ImageBitmap) ||
        (typeof VideoFrame < "u" && w instanceof VideoFrame)
      ) {
        let j = Math.floor(J * it.width),
          It = Math.floor(J * it.height);
        u === void 0 && (u = g(j, It));
        let ht = _ ? g(j, It) : u;
        return (
          (ht.width = j),
          (ht.height = It),
          ht.getContext("2d").drawImage(w, 0, 0, j, It),
          console.warn(
            "THREE.WebGLRenderer: Texture has been resized from (" +
              it.width +
              "x" +
              it.height +
              ") to (" +
              j +
              "x" +
              It +
              ").",
          ),
          ht
        );
      } else
        return (
          "data" in w &&
            console.warn(
              "THREE.WebGLRenderer: Image in DataTexture is too big (" +
                it.width +
                "x" +
                it.height +
                ").",
            ),
          w
        );
    return w;
  }
  function m(w) {
    return w.generateMipmaps;
  }
  function p(w) {
    i.generateMipmap(w);
  }
  function A(w) {
    return w.isWebGLCubeRenderTarget
      ? i.TEXTURE_CUBE_MAP
      : w.isWebGL3DRenderTarget
        ? i.TEXTURE_3D
        : w.isWebGLArrayRenderTarget || w.isCompressedArrayTexture
          ? i.TEXTURE_2D_ARRAY
          : i.TEXTURE_2D;
  }
  function E(w, _, k, J, it = !1) {
    if (w !== null) {
      if (i[w] !== void 0) return i[w];
      console.warn(
        "THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '" +
          w +
          "'",
      );
    }
    let j = _;
    if (
      (_ === i.RED &&
        (k === i.FLOAT && (j = i.R32F),
        k === i.HALF_FLOAT && (j = i.R16F),
        k === i.UNSIGNED_BYTE && (j = i.R8)),
      _ === i.RED_INTEGER &&
        (k === i.UNSIGNED_BYTE && (j = i.R8UI),
        k === i.UNSIGNED_SHORT && (j = i.R16UI),
        k === i.UNSIGNED_INT && (j = i.R32UI),
        k === i.BYTE && (j = i.R8I),
        k === i.SHORT && (j = i.R16I),
        k === i.INT && (j = i.R32I)),
      _ === i.RG &&
        (k === i.FLOAT && (j = i.RG32F),
        k === i.HALF_FLOAT && (j = i.RG16F),
        k === i.UNSIGNED_BYTE && (j = i.RG8)),
      _ === i.RG_INTEGER &&
        (k === i.UNSIGNED_BYTE && (j = i.RG8UI),
        k === i.UNSIGNED_SHORT && (j = i.RG16UI),
        k === i.UNSIGNED_INT && (j = i.RG32UI),
        k === i.BYTE && (j = i.RG8I),
        k === i.SHORT && (j = i.RG16I),
        k === i.INT && (j = i.RG32I)),
      _ === i.RGB_INTEGER &&
        (k === i.UNSIGNED_BYTE && (j = i.RGB8UI),
        k === i.UNSIGNED_SHORT && (j = i.RGB16UI),
        k === i.UNSIGNED_INT && (j = i.RGB32UI),
        k === i.BYTE && (j = i.RGB8I),
        k === i.SHORT && (j = i.RGB16I),
        k === i.INT && (j = i.RGB32I)),
      _ === i.RGBA_INTEGER &&
        (k === i.UNSIGNED_BYTE && (j = i.RGBA8UI),
        k === i.UNSIGNED_SHORT && (j = i.RGBA16UI),
        k === i.UNSIGNED_INT && (j = i.RGBA32UI),
        k === i.BYTE && (j = i.RGBA8I),
        k === i.SHORT && (j = i.RGBA16I),
        k === i.INT && (j = i.RGBA32I)),
      _ === i.RGB &&
        (k === i.UNSIGNED_INT_5_9_9_9_REV && (j = i.RGB9_E5),
        k === i.UNSIGNED_INT_10F_11F_11F_REV && (j = i.R11F_G11F_B10F)),
      _ === i.RGBA)
    ) {
      let It = it ? fs : Jt.getTransfer(J);
      (k === i.FLOAT && (j = i.RGBA32F),
        k === i.HALF_FLOAT && (j = i.RGBA16F),
        k === i.UNSIGNED_BYTE && (j = It === jt ? i.SRGB8_ALPHA8 : i.RGBA8),
        k === i.UNSIGNED_SHORT_4_4_4_4 && (j = i.RGBA4),
        k === i.UNSIGNED_SHORT_5_5_5_1 && (j = i.RGB5_A1));
    }
    return (
      (j === i.R16F ||
        j === i.R32F ||
        j === i.RG16F ||
        j === i.RG32F ||
        j === i.RGBA16F ||
        j === i.RGBA32F) &&
        t.get("EXT_color_buffer_float"),
      j
    );
  }
  function x(w, _) {
    let k;
    return (
      w
        ? _ === null || _ === Gn || _ === Zi
          ? (k = i.DEPTH24_STENCIL8)
          : _ === hn
            ? (k = i.DEPTH32F_STENCIL8)
            : _ === qi &&
              ((k = i.DEPTH24_STENCIL8),
              console.warn(
                "DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.",
              ))
        : _ === null || _ === Gn || _ === Zi
          ? (k = i.DEPTH_COMPONENT24)
          : _ === hn
            ? (k = i.DEPTH_COMPONENT32F)
            : _ === qi && (k = i.DEPTH_COMPONENT16),
      k
    );
  }
  function M(w, _) {
    return m(w) === !0 ||
      (w.isFramebufferTexture && w.minFilter !== Xe && w.minFilter !== Qe)
      ? Math.log2(Math.max(_.width, _.height)) + 1
      : w.mipmaps !== void 0 && w.mipmaps.length > 0
        ? w.mipmaps.length
        : w.isCompressedTexture && Array.isArray(w.image)
          ? _.mipmaps.length
          : 1;
  }
  function R(w) {
    let _ = w.target;
    (_.removeEventListener("dispose", R),
      U(_),
      _.isVideoTexture && h.delete(_));
  }
  function I(w) {
    let _ = w.target;
    (_.removeEventListener("dispose", I), v(_));
  }
  function U(w) {
    let _ = n.get(w);
    if (_.__webglInit === void 0) return;
    let k = w.source,
      J = d.get(k);
    if (J) {
      let it = J[_.__cacheKey];
      (it.usedTimes--,
        it.usedTimes === 0 && b(w),
        Object.keys(J).length === 0 && d.delete(k));
    }
    n.remove(w);
  }
  function b(w) {
    let _ = n.get(w);
    i.deleteTexture(_.__webglTexture);
    let k = w.source,
      J = d.get(k);
    (delete J[_.__cacheKey], o.memory.textures--);
  }
  function v(w) {
    let _ = n.get(w);
    if (
      (w.depthTexture && (w.depthTexture.dispose(), n.remove(w.depthTexture)),
      w.isWebGLCubeRenderTarget)
    )
      for (let J = 0; J < 6; J++) {
        if (Array.isArray(_.__webglFramebuffer[J]))
          for (let it = 0; it < _.__webglFramebuffer[J].length; it++)
            i.deleteFramebuffer(_.__webglFramebuffer[J][it]);
        else i.deleteFramebuffer(_.__webglFramebuffer[J]);
        _.__webglDepthbuffer && i.deleteRenderbuffer(_.__webglDepthbuffer[J]);
      }
    else {
      if (Array.isArray(_.__webglFramebuffer))
        for (let J = 0; J < _.__webglFramebuffer.length; J++)
          i.deleteFramebuffer(_.__webglFramebuffer[J]);
      else i.deleteFramebuffer(_.__webglFramebuffer);
      if (
        (_.__webglDepthbuffer && i.deleteRenderbuffer(_.__webglDepthbuffer),
        _.__webglMultisampledFramebuffer &&
          i.deleteFramebuffer(_.__webglMultisampledFramebuffer),
        _.__webglColorRenderbuffer)
      )
        for (let J = 0; J < _.__webglColorRenderbuffer.length; J++)
          _.__webglColorRenderbuffer[J] &&
            i.deleteRenderbuffer(_.__webglColorRenderbuffer[J]);
      _.__webglDepthRenderbuffer &&
        i.deleteRenderbuffer(_.__webglDepthRenderbuffer);
    }
    let k = w.textures;
    for (let J = 0, it = k.length; J < it; J++) {
      let j = n.get(k[J]);
      (j.__webglTexture &&
        (i.deleteTexture(j.__webglTexture), o.memory.textures--),
        n.remove(k[J]));
    }
    n.remove(w);
  }
  let P = 0;
  function V() {
    P = 0;
  }
  function G() {
    let w = P;
    return (
      w >= s.maxTextures &&
        console.warn(
          "THREE.WebGLTextures: Trying to use " +
            w +
            " texture units while this GPU supports only " +
            s.maxTextures,
        ),
      (P += 1),
      w
    );
  }
  function $(w) {
    let _ = [];
    return (
      _.push(w.wrapS),
      _.push(w.wrapT),
      _.push(w.wrapR || 0),
      _.push(w.magFilter),
      _.push(w.minFilter),
      _.push(w.anisotropy),
      _.push(w.internalFormat),
      _.push(w.format),
      _.push(w.type),
      _.push(w.generateMipmaps),
      _.push(w.premultiplyAlpha),
      _.push(w.flipY),
      _.push(w.unpackAlignment),
      _.push(w.colorSpace),
      _.join()
    );
  }
  function Y(w, _) {
    let k = n.get(w);
    if (
      (w.isVideoTexture && tt(w),
      w.isRenderTargetTexture === !1 &&
        w.isExternalTexture !== !0 &&
        w.version > 0 &&
        k.__version !== w.version)
    ) {
      let J = w.image;
      if (J === null)
        console.warn(
          "THREE.WebGLRenderer: Texture marked for update but no image data found.",
        );
      else if (J.complete === !1)
        console.warn(
          "THREE.WebGLRenderer: Texture marked for update but image is incomplete",
        );
      else {
        Q(k, w, _);
        return;
      }
    } else
      w.isExternalTexture &&
        (k.__webglTexture = w.sourceTexture ? w.sourceTexture : null);
    e.bindTexture(i.TEXTURE_2D, k.__webglTexture, i.TEXTURE0 + _);
  }
  function q(w, _) {
    let k = n.get(w);
    if (
      w.isRenderTargetTexture === !1 &&
      w.version > 0 &&
      k.__version !== w.version
    ) {
      Q(k, w, _);
      return;
    }
    e.bindTexture(i.TEXTURE_2D_ARRAY, k.__webglTexture, i.TEXTURE0 + _);
  }
  function st(w, _) {
    let k = n.get(w);
    if (
      w.isRenderTargetTexture === !1 &&
      w.version > 0 &&
      k.__version !== w.version
    ) {
      Q(k, w, _);
      return;
    }
    e.bindTexture(i.TEXTURE_3D, k.__webglTexture, i.TEXTURE0 + _);
  }
  function Z(w, _) {
    let k = n.get(w);
    if (w.version > 0 && k.__version !== w.version) {
      nt(k, w, _);
      return;
    }
    e.bindTexture(i.TEXTURE_CUBE_MAP, k.__webglTexture, i.TEXTURE0 + _);
  }
  let ut = { [ti]: i.REPEAT, [Ln]: i.CLAMP_TO_EDGE, [br]: i.MIRRORED_REPEAT },
    pt = {
      [Xe]: i.NEAREST,
      [Uc]: i.NEAREST_MIPMAP_NEAREST,
      [Gs]: i.NEAREST_MIPMAP_LINEAR,
      [Qe]: i.LINEAR,
      [ro]: i.LINEAR_MIPMAP_NEAREST,
      [Hn]: i.LINEAR_MIPMAP_LINEAR,
    },
    vt = {
      [Bc]: i.NEVER,
      [Wc]: i.ALWAYS,
      [zc]: i.LESS,
      [tl]: i.LEQUAL,
      [kc]: i.EQUAL,
      [Gc]: i.GEQUAL,
      [Vc]: i.GREATER,
      [Hc]: i.NOTEQUAL,
    };
  function Ut(w, _) {
    if (
      (_.type === hn &&
        t.has("OES_texture_float_linear") === !1 &&
        (_.magFilter === Qe ||
          _.magFilter === ro ||
          _.magFilter === Gs ||
          _.magFilter === Hn ||
          _.minFilter === Qe ||
          _.minFilter === ro ||
          _.minFilter === Gs ||
          _.minFilter === Hn) &&
        console.warn(
          "THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.",
        ),
      i.texParameteri(w, i.TEXTURE_WRAP_S, ut[_.wrapS]),
      i.texParameteri(w, i.TEXTURE_WRAP_T, ut[_.wrapT]),
      (w === i.TEXTURE_3D || w === i.TEXTURE_2D_ARRAY) &&
        i.texParameteri(w, i.TEXTURE_WRAP_R, ut[_.wrapR]),
      i.texParameteri(w, i.TEXTURE_MAG_FILTER, pt[_.magFilter]),
      i.texParameteri(w, i.TEXTURE_MIN_FILTER, pt[_.minFilter]),
      _.compareFunction &&
        (i.texParameteri(w, i.TEXTURE_COMPARE_MODE, i.COMPARE_REF_TO_TEXTURE),
        i.texParameteri(w, i.TEXTURE_COMPARE_FUNC, vt[_.compareFunction])),
      t.has("EXT_texture_filter_anisotropic") === !0)
    ) {
      if (
        _.magFilter === Xe ||
        (_.minFilter !== Gs && _.minFilter !== Hn) ||
        (_.type === hn && t.has("OES_texture_float_linear") === !1)
      )
        return;
      if (_.anisotropy > 1 || n.get(_).__currentAnisotropy) {
        let k = t.get("EXT_texture_filter_anisotropic");
        (i.texParameterf(
          w,
          k.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(_.anisotropy, s.getMaxAnisotropy()),
        ),
          (n.get(_).__currentAnisotropy = _.anisotropy));
      }
    }
  }
  function kt(w, _) {
    let k = !1;
    w.__webglInit === void 0 &&
      ((w.__webglInit = !0), _.addEventListener("dispose", R));
    let J = _.source,
      it = d.get(J);
    it === void 0 && ((it = {}), d.set(J, it));
    let j = $(_);
    if (j !== w.__cacheKey) {
      (it[j] === void 0 &&
        ((it[j] = { texture: i.createTexture(), usedTimes: 0 }),
        o.memory.textures++,
        (k = !0)),
        it[j].usedTimes++);
      let It = it[w.__cacheKey];
      (It !== void 0 &&
        (it[w.__cacheKey].usedTimes--, It.usedTimes === 0 && b(_)),
        (w.__cacheKey = j),
        (w.__webglTexture = it[j].texture));
    }
    return k;
  }
  function Zt(w, _, k) {
    return Math.floor(Math.floor(w / k) / _);
  }
  function Yt(w, _, k, J) {
    let j = w.updateRanges;
    if (j.length === 0)
      e.texSubImage2D(i.TEXTURE_2D, 0, 0, 0, _.width, _.height, k, J, _.data);
    else {
      j.sort((rt, xt) => rt.start - xt.start);
      let It = 0;
      for (let rt = 1; rt < j.length; rt++) {
        let xt = j[It],
          Ft = j[rt],
          Pt = xt.start + xt.count,
          gt = Zt(Ft.start, _.width, 4),
          Vt = Zt(xt.start, _.width, 4);
        Ft.start <= Pt + 1 &&
        gt === Vt &&
        Zt(Ft.start + Ft.count - 1, _.width, 4) === gt
          ? (xt.count = Math.max(xt.count, Ft.start + Ft.count - xt.start))
          : (++It, (j[It] = Ft));
      }
      j.length = It + 1;
      let ht = i.getParameter(i.UNPACK_ROW_LENGTH),
        At = i.getParameter(i.UNPACK_SKIP_PIXELS),
        Rt = i.getParameter(i.UNPACK_SKIP_ROWS);
      i.pixelStorei(i.UNPACK_ROW_LENGTH, _.width);
      for (let rt = 0, xt = j.length; rt < xt; rt++) {
        let Ft = j[rt],
          Pt = Math.floor(Ft.start / 4),
          gt = Math.ceil(Ft.count / 4),
          Vt = Pt % _.width,
          N = Math.floor(Pt / _.width),
          ct = gt,
          dt = 1;
        (i.pixelStorei(i.UNPACK_SKIP_PIXELS, Vt),
          i.pixelStorei(i.UNPACK_SKIP_ROWS, N),
          e.texSubImage2D(i.TEXTURE_2D, 0, Vt, N, ct, dt, k, J, _.data));
      }
      (w.clearUpdateRanges(),
        i.pixelStorei(i.UNPACK_ROW_LENGTH, ht),
        i.pixelStorei(i.UNPACK_SKIP_PIXELS, At),
        i.pixelStorei(i.UNPACK_SKIP_ROWS, Rt));
    }
  }
  function Q(w, _, k) {
    let J = i.TEXTURE_2D;
    ((_.isDataArrayTexture || _.isCompressedArrayTexture) &&
      (J = i.TEXTURE_2D_ARRAY),
      _.isData3DTexture && (J = i.TEXTURE_3D));
    let it = kt(w, _),
      j = _.source;
    e.bindTexture(J, w.__webglTexture, i.TEXTURE0 + k);
    let It = n.get(j);
    if (j.version !== It.__version || it === !0) {
      e.activeTexture(i.TEXTURE0 + k);
      let ht = Jt.getPrimaries(Jt.workingColorSpace),
        At = _.colorSpace === Tn ? null : Jt.getPrimaries(_.colorSpace),
        Rt =
          _.colorSpace === Tn || ht === At ? i.NONE : i.BROWSER_DEFAULT_WEBGL;
      (i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, _.flipY),
        i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, _.premultiplyAlpha),
        i.pixelStorei(i.UNPACK_ALIGNMENT, _.unpackAlignment),
        i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, Rt));
      let rt = y(_.image, !1, s.maxTextureSize);
      rt = mt(_, rt);
      let xt = r.convert(_.format, _.colorSpace),
        Ft = r.convert(_.type),
        Pt = E(_.internalFormat, xt, Ft, _.colorSpace, _.isVideoTexture);
      Ut(J, _);
      let gt,
        Vt = _.mipmaps,
        N = _.isVideoTexture !== !0,
        ct = It.__version === void 0 || it === !0,
        dt = j.dataReady,
        bt = M(_, rt);
      if (_.isDepthTexture)
        ((Pt = x(_.format === Ji, _.type)),
          ct &&
            (N
              ? e.texStorage2D(i.TEXTURE_2D, 1, Pt, rt.width, rt.height)
              : e.texImage2D(
                  i.TEXTURE_2D,
                  0,
                  Pt,
                  rt.width,
                  rt.height,
                  0,
                  xt,
                  Ft,
                  null,
                )));
      else if (_.isDataTexture)
        if (Vt.length > 0) {
          N &&
            ct &&
            e.texStorage2D(i.TEXTURE_2D, bt, Pt, Vt[0].width, Vt[0].height);
          for (let ot = 0, et = Vt.length; ot < et; ot++)
            ((gt = Vt[ot]),
              N
                ? dt &&
                  e.texSubImage2D(
                    i.TEXTURE_2D,
                    ot,
                    0,
                    0,
                    gt.width,
                    gt.height,
                    xt,
                    Ft,
                    gt.data,
                  )
                : e.texImage2D(
                    i.TEXTURE_2D,
                    ot,
                    Pt,
                    gt.width,
                    gt.height,
                    0,
                    xt,
                    Ft,
                    gt.data,
                  ));
          _.generateMipmaps = !1;
        } else
          N
            ? (ct && e.texStorage2D(i.TEXTURE_2D, bt, Pt, rt.width, rt.height),
              dt && Yt(_, rt, xt, Ft))
            : e.texImage2D(
                i.TEXTURE_2D,
                0,
                Pt,
                rt.width,
                rt.height,
                0,
                xt,
                Ft,
                rt.data,
              );
      else if (_.isCompressedTexture)
        if (_.isCompressedArrayTexture) {
          N &&
            ct &&
            e.texStorage3D(
              i.TEXTURE_2D_ARRAY,
              bt,
              Pt,
              Vt[0].width,
              Vt[0].height,
              rt.depth,
            );
          for (let ot = 0, et = Vt.length; ot < et; ot++)
            if (((gt = Vt[ot]), _.format !== Ye))
              if (xt !== null)
                if (N) {
                  if (dt)
                    if (_.layerUpdates.size > 0) {
                      let Ct = cl(gt.width, gt.height, _.format, _.type);
                      for (let Bt of _.layerUpdates) {
                        let ie = gt.data.subarray(
                          (Bt * Ct) / gt.data.BYTES_PER_ELEMENT,
                          ((Bt + 1) * Ct) / gt.data.BYTES_PER_ELEMENT,
                        );
                        e.compressedTexSubImage3D(
                          i.TEXTURE_2D_ARRAY,
                          ot,
                          0,
                          0,
                          Bt,
                          gt.width,
                          gt.height,
                          1,
                          xt,
                          ie,
                        );
                      }
                      _.clearLayerUpdates();
                    } else
                      e.compressedTexSubImage3D(
                        i.TEXTURE_2D_ARRAY,
                        ot,
                        0,
                        0,
                        0,
                        gt.width,
                        gt.height,
                        rt.depth,
                        xt,
                        gt.data,
                      );
                } else
                  e.compressedTexImage3D(
                    i.TEXTURE_2D_ARRAY,
                    ot,
                    Pt,
                    gt.width,
                    gt.height,
                    rt.depth,
                    0,
                    gt.data,
                    0,
                    0,
                  );
              else
                console.warn(
                  "THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()",
                );
            else
              N
                ? dt &&
                  e.texSubImage3D(
                    i.TEXTURE_2D_ARRAY,
                    ot,
                    0,
                    0,
                    0,
                    gt.width,
                    gt.height,
                    rt.depth,
                    xt,
                    Ft,
                    gt.data,
                  )
                : e.texImage3D(
                    i.TEXTURE_2D_ARRAY,
                    ot,
                    Pt,
                    gt.width,
                    gt.height,
                    rt.depth,
                    0,
                    xt,
                    Ft,
                    gt.data,
                  );
        } else {
          N &&
            ct &&
            e.texStorage2D(i.TEXTURE_2D, bt, Pt, Vt[0].width, Vt[0].height);
          for (let ot = 0, et = Vt.length; ot < et; ot++)
            ((gt = Vt[ot]),
              _.format !== Ye
                ? xt !== null
                  ? N
                    ? dt &&
                      e.compressedTexSubImage2D(
                        i.TEXTURE_2D,
                        ot,
                        0,
                        0,
                        gt.width,
                        gt.height,
                        xt,
                        gt.data,
                      )
                    : e.compressedTexImage2D(
                        i.TEXTURE_2D,
                        ot,
                        Pt,
                        gt.width,
                        gt.height,
                        0,
                        gt.data,
                      )
                  : console.warn(
                      "THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()",
                    )
                : N
                  ? dt &&
                    e.texSubImage2D(
                      i.TEXTURE_2D,
                      ot,
                      0,
                      0,
                      gt.width,
                      gt.height,
                      xt,
                      Ft,
                      gt.data,
                    )
                  : e.texImage2D(
                      i.TEXTURE_2D,
                      ot,
                      Pt,
                      gt.width,
                      gt.height,
                      0,
                      xt,
                      Ft,
                      gt.data,
                    ));
        }
      else if (_.isDataArrayTexture)
        if (N) {
          if (
            (ct &&
              e.texStorage3D(
                i.TEXTURE_2D_ARRAY,
                bt,
                Pt,
                rt.width,
                rt.height,
                rt.depth,
              ),
            dt)
          )
            if (_.layerUpdates.size > 0) {
              let ot = cl(rt.width, rt.height, _.format, _.type);
              for (let et of _.layerUpdates) {
                let Ct = rt.data.subarray(
                  (et * ot) / rt.data.BYTES_PER_ELEMENT,
                  ((et + 1) * ot) / rt.data.BYTES_PER_ELEMENT,
                );
                e.texSubImage3D(
                  i.TEXTURE_2D_ARRAY,
                  0,
                  0,
                  0,
                  et,
                  rt.width,
                  rt.height,
                  1,
                  xt,
                  Ft,
                  Ct,
                );
              }
              _.clearLayerUpdates();
            } else
              e.texSubImage3D(
                i.TEXTURE_2D_ARRAY,
                0,
                0,
                0,
                0,
                rt.width,
                rt.height,
                rt.depth,
                xt,
                Ft,
                rt.data,
              );
        } else
          e.texImage3D(
            i.TEXTURE_2D_ARRAY,
            0,
            Pt,
            rt.width,
            rt.height,
            rt.depth,
            0,
            xt,
            Ft,
            rt.data,
          );
      else if (_.isData3DTexture)
        N
          ? (ct &&
              e.texStorage3D(
                i.TEXTURE_3D,
                bt,
                Pt,
                rt.width,
                rt.height,
                rt.depth,
              ),
            dt &&
              e.texSubImage3D(
                i.TEXTURE_3D,
                0,
                0,
                0,
                0,
                rt.width,
                rt.height,
                rt.depth,
                xt,
                Ft,
                rt.data,
              ))
          : e.texImage3D(
              i.TEXTURE_3D,
              0,
              Pt,
              rt.width,
              rt.height,
              rt.depth,
              0,
              xt,
              Ft,
              rt.data,
            );
      else if (_.isFramebufferTexture) {
        if (ct)
          if (N) e.texStorage2D(i.TEXTURE_2D, bt, Pt, rt.width, rt.height);
          else {
            let ot = rt.width,
              et = rt.height;
            for (let Ct = 0; Ct < bt; Ct++)
              (e.texImage2D(i.TEXTURE_2D, Ct, Pt, ot, et, 0, xt, Ft, null),
                (ot >>= 1),
                (et >>= 1));
          }
      } else if (Vt.length > 0) {
        if (N && ct) {
          let ot = wt(Vt[0]);
          e.texStorage2D(i.TEXTURE_2D, bt, Pt, ot.width, ot.height);
        }
        for (let ot = 0, et = Vt.length; ot < et; ot++)
          ((gt = Vt[ot]),
            N
              ? dt && e.texSubImage2D(i.TEXTURE_2D, ot, 0, 0, xt, Ft, gt)
              : e.texImage2D(i.TEXTURE_2D, ot, Pt, xt, Ft, gt));
        _.generateMipmaps = !1;
      } else if (N) {
        if (ct) {
          let ot = wt(rt);
          e.texStorage2D(i.TEXTURE_2D, bt, Pt, ot.width, ot.height);
        }
        dt && e.texSubImage2D(i.TEXTURE_2D, 0, 0, 0, xt, Ft, rt);
      } else e.texImage2D(i.TEXTURE_2D, 0, Pt, xt, Ft, rt);
      (m(_) && p(J), (It.__version = j.version), _.onUpdate && _.onUpdate(_));
    }
    w.__version = _.version;
  }
  function nt(w, _, k) {
    if (_.image.length !== 6) return;
    let J = kt(w, _),
      it = _.source;
    e.bindTexture(i.TEXTURE_CUBE_MAP, w.__webglTexture, i.TEXTURE0 + k);
    let j = n.get(it);
    if (it.version !== j.__version || J === !0) {
      e.activeTexture(i.TEXTURE0 + k);
      let It = Jt.getPrimaries(Jt.workingColorSpace),
        ht = _.colorSpace === Tn ? null : Jt.getPrimaries(_.colorSpace),
        At =
          _.colorSpace === Tn || It === ht ? i.NONE : i.BROWSER_DEFAULT_WEBGL;
      (i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, _.flipY),
        i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, _.premultiplyAlpha),
        i.pixelStorei(i.UNPACK_ALIGNMENT, _.unpackAlignment),
        i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, At));
      let Rt = _.isCompressedTexture || _.image[0].isCompressedTexture,
        rt = _.image[0] && _.image[0].isDataTexture,
        xt = [];
      for (let et = 0; et < 6; et++)
        (!Rt && !rt
          ? (xt[et] = y(_.image[et], !0, s.maxCubemapSize))
          : (xt[et] = rt ? _.image[et].image : _.image[et]),
          (xt[et] = mt(_, xt[et])));
      let Ft = xt[0],
        Pt = r.convert(_.format, _.colorSpace),
        gt = r.convert(_.type),
        Vt = E(_.internalFormat, Pt, gt, _.colorSpace),
        N = _.isVideoTexture !== !0,
        ct = j.__version === void 0 || J === !0,
        dt = it.dataReady,
        bt = M(_, Ft);
      Ut(i.TEXTURE_CUBE_MAP, _);
      let ot;
      if (Rt) {
        N &&
          ct &&
          e.texStorage2D(i.TEXTURE_CUBE_MAP, bt, Vt, Ft.width, Ft.height);
        for (let et = 0; et < 6; et++) {
          ot = xt[et].mipmaps;
          for (let Ct = 0; Ct < ot.length; Ct++) {
            let Bt = ot[Ct];
            _.format !== Ye
              ? Pt !== null
                ? N
                  ? dt &&
                    e.compressedTexSubImage2D(
                      i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                      Ct,
                      0,
                      0,
                      Bt.width,
                      Bt.height,
                      Pt,
                      Bt.data,
                    )
                  : e.compressedTexImage2D(
                      i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                      Ct,
                      Vt,
                      Bt.width,
                      Bt.height,
                      0,
                      Bt.data,
                    )
                : console.warn(
                    "THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()",
                  )
              : N
                ? dt &&
                  e.texSubImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                    Ct,
                    0,
                    0,
                    Bt.width,
                    Bt.height,
                    Pt,
                    gt,
                    Bt.data,
                  )
                : e.texImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                    Ct,
                    Vt,
                    Bt.width,
                    Bt.height,
                    0,
                    Pt,
                    gt,
                    Bt.data,
                  );
          }
        }
      } else {
        if (((ot = _.mipmaps), N && ct)) {
          ot.length > 0 && bt++;
          let et = wt(xt[0]);
          e.texStorage2D(i.TEXTURE_CUBE_MAP, bt, Vt, et.width, et.height);
        }
        for (let et = 0; et < 6; et++)
          if (rt) {
            N
              ? dt &&
                e.texSubImage2D(
                  i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                  0,
                  0,
                  0,
                  xt[et].width,
                  xt[et].height,
                  Pt,
                  gt,
                  xt[et].data,
                )
              : e.texImage2D(
                  i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                  0,
                  Vt,
                  xt[et].width,
                  xt[et].height,
                  0,
                  Pt,
                  gt,
                  xt[et].data,
                );
            for (let Ct = 0; Ct < ot.length; Ct++) {
              let ie = ot[Ct].image[et].image;
              N
                ? dt &&
                  e.texSubImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                    Ct + 1,
                    0,
                    0,
                    ie.width,
                    ie.height,
                    Pt,
                    gt,
                    ie.data,
                  )
                : e.texImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                    Ct + 1,
                    Vt,
                    ie.width,
                    ie.height,
                    0,
                    Pt,
                    gt,
                    ie.data,
                  );
            }
          } else {
            N
              ? dt &&
                e.texSubImage2D(
                  i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                  0,
                  0,
                  0,
                  Pt,
                  gt,
                  xt[et],
                )
              : e.texImage2D(
                  i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                  0,
                  Vt,
                  Pt,
                  gt,
                  xt[et],
                );
            for (let Ct = 0; Ct < ot.length; Ct++) {
              let Bt = ot[Ct];
              N
                ? dt &&
                  e.texSubImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                    Ct + 1,
                    0,
                    0,
                    Pt,
                    gt,
                    Bt.image[et],
                  )
                : e.texImage2D(
                    i.TEXTURE_CUBE_MAP_POSITIVE_X + et,
                    Ct + 1,
                    Vt,
                    Pt,
                    gt,
                    Bt.image[et],
                  );
            }
          }
      }
      (m(_) && p(i.TEXTURE_CUBE_MAP),
        (j.__version = it.version),
        _.onUpdate && _.onUpdate(_));
    }
    w.__version = _.version;
  }
  function yt(w, _, k, J, it, j) {
    let It = r.convert(k.format, k.colorSpace),
      ht = r.convert(k.type),
      At = E(k.internalFormat, It, ht, k.colorSpace),
      Rt = n.get(_),
      rt = n.get(k);
    if (((rt.__renderTarget = _), !Rt.__hasExternalTextures)) {
      let xt = Math.max(1, _.width >> j),
        Ft = Math.max(1, _.height >> j);
      it === i.TEXTURE_3D || it === i.TEXTURE_2D_ARRAY
        ? e.texImage3D(it, j, At, xt, Ft, _.depth, 0, It, ht, null)
        : e.texImage2D(it, j, At, xt, Ft, 0, It, ht, null);
    }
    (e.bindFramebuffer(i.FRAMEBUFFER, w),
      H(_)
        ? a.framebufferTexture2DMultisampleEXT(
            i.FRAMEBUFFER,
            J,
            it,
            rt.__webglTexture,
            0,
            K(_),
          )
        : (it === i.TEXTURE_2D ||
            (it >= i.TEXTURE_CUBE_MAP_POSITIVE_X &&
              it <= i.TEXTURE_CUBE_MAP_NEGATIVE_Z)) &&
          i.framebufferTexture2D(i.FRAMEBUFFER, J, it, rt.__webglTexture, j),
      e.bindFramebuffer(i.FRAMEBUFFER, null));
  }
  function Et(w, _, k) {
    if ((i.bindRenderbuffer(i.RENDERBUFFER, w), _.depthBuffer)) {
      let J = _.depthTexture,
        it = J && J.isDepthTexture ? J.type : null,
        j = x(_.stencilBuffer, it),
        It = _.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT,
        ht = K(_);
      (H(_)
        ? a.renderbufferStorageMultisampleEXT(
            i.RENDERBUFFER,
            ht,
            j,
            _.width,
            _.height,
          )
        : k
          ? i.renderbufferStorageMultisample(
              i.RENDERBUFFER,
              ht,
              j,
              _.width,
              _.height,
            )
          : i.renderbufferStorage(i.RENDERBUFFER, j, _.width, _.height),
        i.framebufferRenderbuffer(i.FRAMEBUFFER, It, i.RENDERBUFFER, w));
    } else {
      let J = _.textures;
      for (let it = 0; it < J.length; it++) {
        let j = J[it],
          It = r.convert(j.format, j.colorSpace),
          ht = r.convert(j.type),
          At = E(j.internalFormat, It, ht, j.colorSpace),
          Rt = K(_);
        k && H(_) === !1
          ? i.renderbufferStorageMultisample(
              i.RENDERBUFFER,
              Rt,
              At,
              _.width,
              _.height,
            )
          : H(_)
            ? a.renderbufferStorageMultisampleEXT(
                i.RENDERBUFFER,
                Rt,
                At,
                _.width,
                _.height,
              )
            : i.renderbufferStorage(i.RENDERBUFFER, At, _.width, _.height);
      }
    }
    i.bindRenderbuffer(i.RENDERBUFFER, null);
  }
  function St(w, _) {
    if (_ && _.isWebGLCubeRenderTarget)
      throw new Error(
        "Depth Texture with cube render targets is not supported",
      );
    if (
      (e.bindFramebuffer(i.FRAMEBUFFER, w),
      !(_.depthTexture && _.depthTexture.isDepthTexture))
    )
      throw new Error(
        "renderTarget.depthTexture must be an instance of THREE.DepthTexture",
      );
    let J = n.get(_.depthTexture);
    ((J.__renderTarget = _),
      (!J.__webglTexture ||
        _.depthTexture.image.width !== _.width ||
        _.depthTexture.image.height !== _.height) &&
        ((_.depthTexture.image.width = _.width),
        (_.depthTexture.image.height = _.height),
        (_.depthTexture.needsUpdate = !0)),
      Y(_.depthTexture, 0));
    let it = J.__webglTexture,
      j = K(_);
    if (_.depthTexture.format === Pi)
      H(_)
        ? a.framebufferTexture2DMultisampleEXT(
            i.FRAMEBUFFER,
            i.DEPTH_ATTACHMENT,
            i.TEXTURE_2D,
            it,
            0,
            j,
          )
        : i.framebufferTexture2D(
            i.FRAMEBUFFER,
            i.DEPTH_ATTACHMENT,
            i.TEXTURE_2D,
            it,
            0,
          );
    else if (_.depthTexture.format === Ji)
      H(_)
        ? a.framebufferTexture2DMultisampleEXT(
            i.FRAMEBUFFER,
            i.DEPTH_STENCIL_ATTACHMENT,
            i.TEXTURE_2D,
            it,
            0,
            j,
          )
        : i.framebufferTexture2D(
            i.FRAMEBUFFER,
            i.DEPTH_STENCIL_ATTACHMENT,
            i.TEXTURE_2D,
            it,
            0,
          );
    else throw new Error("Unknown depthTexture format");
  }
  function Wt(w) {
    let _ = n.get(w),
      k = w.isWebGLCubeRenderTarget === !0;
    if (_.__boundDepthTexture !== w.depthTexture) {
      let J = w.depthTexture;
      if ((_.__depthDisposeCallback && _.__depthDisposeCallback(), J)) {
        let it = () => {
          (delete _.__boundDepthTexture,
            delete _.__depthDisposeCallback,
            J.removeEventListener("dispose", it));
        };
        (J.addEventListener("dispose", it), (_.__depthDisposeCallback = it));
      }
      _.__boundDepthTexture = J;
    }
    if (w.depthTexture && !_.__autoAllocateDepthBuffer) {
      if (k)
        throw new Error(
          "target.depthTexture not supported in Cube render targets",
        );
      let J = w.texture.mipmaps;
      J && J.length > 0
        ? St(_.__webglFramebuffer[0], w)
        : St(_.__webglFramebuffer, w);
    } else if (k) {
      _.__webglDepthbuffer = [];
      for (let J = 0; J < 6; J++)
        if (
          (e.bindFramebuffer(i.FRAMEBUFFER, _.__webglFramebuffer[J]),
          _.__webglDepthbuffer[J] === void 0)
        )
          ((_.__webglDepthbuffer[J] = i.createRenderbuffer()),
            Et(_.__webglDepthbuffer[J], w, !1));
        else {
          let it = w.stencilBuffer
              ? i.DEPTH_STENCIL_ATTACHMENT
              : i.DEPTH_ATTACHMENT,
            j = _.__webglDepthbuffer[J];
          (i.bindRenderbuffer(i.RENDERBUFFER, j),
            i.framebufferRenderbuffer(i.FRAMEBUFFER, it, i.RENDERBUFFER, j));
        }
    } else {
      let J = w.texture.mipmaps;
      if (
        (J && J.length > 0
          ? e.bindFramebuffer(i.FRAMEBUFFER, _.__webglFramebuffer[0])
          : e.bindFramebuffer(i.FRAMEBUFFER, _.__webglFramebuffer),
        _.__webglDepthbuffer === void 0)
      )
        ((_.__webglDepthbuffer = i.createRenderbuffer()),
          Et(_.__webglDepthbuffer, w, !1));
      else {
        let it = w.stencilBuffer
            ? i.DEPTH_STENCIL_ATTACHMENT
            : i.DEPTH_ATTACHMENT,
          j = _.__webglDepthbuffer;
        (i.bindRenderbuffer(i.RENDERBUFFER, j),
          i.framebufferRenderbuffer(i.FRAMEBUFFER, it, i.RENDERBUFFER, j));
      }
    }
    e.bindFramebuffer(i.FRAMEBUFFER, null);
  }
  function Qt(w, _, k) {
    let J = n.get(w);
    (_ !== void 0 &&
      yt(
        J.__webglFramebuffer,
        w,
        w.texture,
        i.COLOR_ATTACHMENT0,
        i.TEXTURE_2D,
        0,
      ),
      k !== void 0 && Wt(w));
  }
  function C(w) {
    let _ = w.texture,
      k = n.get(w),
      J = n.get(_);
    w.addEventListener("dispose", I);
    let it = w.textures,
      j = w.isWebGLCubeRenderTarget === !0,
      It = it.length > 1;
    if (
      (It ||
        (J.__webglTexture === void 0 && (J.__webglTexture = i.createTexture()),
        (J.__version = _.version),
        o.memory.textures++),
      j)
    ) {
      k.__webglFramebuffer = [];
      for (let ht = 0; ht < 6; ht++)
        if (_.mipmaps && _.mipmaps.length > 0) {
          k.__webglFramebuffer[ht] = [];
          for (let At = 0; At < _.mipmaps.length; At++)
            k.__webglFramebuffer[ht][At] = i.createFramebuffer();
        } else k.__webglFramebuffer[ht] = i.createFramebuffer();
    } else {
      if (_.mipmaps && _.mipmaps.length > 0) {
        k.__webglFramebuffer = [];
        for (let ht = 0; ht < _.mipmaps.length; ht++)
          k.__webglFramebuffer[ht] = i.createFramebuffer();
      } else k.__webglFramebuffer = i.createFramebuffer();
      if (It)
        for (let ht = 0, At = it.length; ht < At; ht++) {
          let Rt = n.get(it[ht]);
          Rt.__webglTexture === void 0 &&
            ((Rt.__webglTexture = i.createTexture()), o.memory.textures++);
        }
      if (w.samples > 0 && H(w) === !1) {
        ((k.__webglMultisampledFramebuffer = i.createFramebuffer()),
          (k.__webglColorRenderbuffer = []),
          e.bindFramebuffer(i.FRAMEBUFFER, k.__webglMultisampledFramebuffer));
        for (let ht = 0; ht < it.length; ht++) {
          let At = it[ht];
          ((k.__webglColorRenderbuffer[ht] = i.createRenderbuffer()),
            i.bindRenderbuffer(i.RENDERBUFFER, k.__webglColorRenderbuffer[ht]));
          let Rt = r.convert(At.format, At.colorSpace),
            rt = r.convert(At.type),
            xt = E(
              At.internalFormat,
              Rt,
              rt,
              At.colorSpace,
              w.isXRRenderTarget === !0,
            ),
            Ft = K(w);
          (i.renderbufferStorageMultisample(
            i.RENDERBUFFER,
            Ft,
            xt,
            w.width,
            w.height,
          ),
            i.framebufferRenderbuffer(
              i.FRAMEBUFFER,
              i.COLOR_ATTACHMENT0 + ht,
              i.RENDERBUFFER,
              k.__webglColorRenderbuffer[ht],
            ));
        }
        (i.bindRenderbuffer(i.RENDERBUFFER, null),
          w.depthBuffer &&
            ((k.__webglDepthRenderbuffer = i.createRenderbuffer()),
            Et(k.__webglDepthRenderbuffer, w, !0)),
          e.bindFramebuffer(i.FRAMEBUFFER, null));
      }
    }
    if (j) {
      (e.bindTexture(i.TEXTURE_CUBE_MAP, J.__webglTexture),
        Ut(i.TEXTURE_CUBE_MAP, _));
      for (let ht = 0; ht < 6; ht++)
        if (_.mipmaps && _.mipmaps.length > 0)
          for (let At = 0; At < _.mipmaps.length; At++)
            yt(
              k.__webglFramebuffer[ht][At],
              w,
              _,
              i.COLOR_ATTACHMENT0,
              i.TEXTURE_CUBE_MAP_POSITIVE_X + ht,
              At,
            );
        else
          yt(
            k.__webglFramebuffer[ht],
            w,
            _,
            i.COLOR_ATTACHMENT0,
            i.TEXTURE_CUBE_MAP_POSITIVE_X + ht,
            0,
          );
      (m(_) && p(i.TEXTURE_CUBE_MAP), e.unbindTexture());
    } else if (It) {
      for (let ht = 0, At = it.length; ht < At; ht++) {
        let Rt = it[ht],
          rt = n.get(Rt),
          xt = i.TEXTURE_2D;
        ((w.isWebGL3DRenderTarget || w.isWebGLArrayRenderTarget) &&
          (xt = w.isWebGL3DRenderTarget ? i.TEXTURE_3D : i.TEXTURE_2D_ARRAY),
          e.bindTexture(xt, rt.__webglTexture),
          Ut(xt, Rt),
          yt(k.__webglFramebuffer, w, Rt, i.COLOR_ATTACHMENT0 + ht, xt, 0),
          m(Rt) && p(xt));
      }
      e.unbindTexture();
    } else {
      let ht = i.TEXTURE_2D;
      if (
        ((w.isWebGL3DRenderTarget || w.isWebGLArrayRenderTarget) &&
          (ht = w.isWebGL3DRenderTarget ? i.TEXTURE_3D : i.TEXTURE_2D_ARRAY),
        e.bindTexture(ht, J.__webglTexture),
        Ut(ht, _),
        _.mipmaps && _.mipmaps.length > 0)
      )
        for (let At = 0; At < _.mipmaps.length; At++)
          yt(k.__webglFramebuffer[At], w, _, i.COLOR_ATTACHMENT0, ht, At);
      else yt(k.__webglFramebuffer, w, _, i.COLOR_ATTACHMENT0, ht, 0);
      (m(_) && p(ht), e.unbindTexture());
    }
    w.depthBuffer && Wt(w);
  }
  function T(w) {
    let _ = w.textures;
    for (let k = 0, J = _.length; k < J; k++) {
      let it = _[k];
      if (m(it)) {
        let j = A(w),
          It = n.get(it).__webglTexture;
        (e.bindTexture(j, It), p(j), e.unbindTexture());
      }
    }
  }
  let L = [],
    B = [];
  function z(w) {
    if (w.samples > 0) {
      if (H(w) === !1) {
        let _ = w.textures,
          k = w.width,
          J = w.height,
          it = i.COLOR_BUFFER_BIT,
          j = w.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT,
          It = n.get(w),
          ht = _.length > 1;
        if (ht)
          for (let Rt = 0; Rt < _.length; Rt++)
            (e.bindFramebuffer(
              i.FRAMEBUFFER,
              It.__webglMultisampledFramebuffer,
            ),
              i.framebufferRenderbuffer(
                i.FRAMEBUFFER,
                i.COLOR_ATTACHMENT0 + Rt,
                i.RENDERBUFFER,
                null,
              ),
              e.bindFramebuffer(i.FRAMEBUFFER, It.__webglFramebuffer),
              i.framebufferTexture2D(
                i.DRAW_FRAMEBUFFER,
                i.COLOR_ATTACHMENT0 + Rt,
                i.TEXTURE_2D,
                null,
                0,
              ));
        e.bindFramebuffer(
          i.READ_FRAMEBUFFER,
          It.__webglMultisampledFramebuffer,
        );
        let At = w.texture.mipmaps;
        At && At.length > 0
          ? e.bindFramebuffer(i.DRAW_FRAMEBUFFER, It.__webglFramebuffer[0])
          : e.bindFramebuffer(i.DRAW_FRAMEBUFFER, It.__webglFramebuffer);
        for (let Rt = 0; Rt < _.length; Rt++) {
          if (
            (w.resolveDepthBuffer &&
              (w.depthBuffer && (it |= i.DEPTH_BUFFER_BIT),
              w.stencilBuffer &&
                w.resolveStencilBuffer &&
                (it |= i.STENCIL_BUFFER_BIT)),
            ht)
          ) {
            i.framebufferRenderbuffer(
              i.READ_FRAMEBUFFER,
              i.COLOR_ATTACHMENT0,
              i.RENDERBUFFER,
              It.__webglColorRenderbuffer[Rt],
            );
            let rt = n.get(_[Rt]).__webglTexture;
            i.framebufferTexture2D(
              i.DRAW_FRAMEBUFFER,
              i.COLOR_ATTACHMENT0,
              i.TEXTURE_2D,
              rt,
              0,
            );
          }
          (i.blitFramebuffer(0, 0, k, J, 0, 0, k, J, it, i.NEAREST),
            c === !0 &&
              ((L.length = 0),
              (B.length = 0),
              L.push(i.COLOR_ATTACHMENT0 + Rt),
              w.depthBuffer &&
                w.resolveDepthBuffer === !1 &&
                (L.push(j),
                B.push(j),
                i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER, B)),
              i.invalidateFramebuffer(i.READ_FRAMEBUFFER, L)));
        }
        if (
          (e.bindFramebuffer(i.READ_FRAMEBUFFER, null),
          e.bindFramebuffer(i.DRAW_FRAMEBUFFER, null),
          ht)
        )
          for (let Rt = 0; Rt < _.length; Rt++) {
            (e.bindFramebuffer(
              i.FRAMEBUFFER,
              It.__webglMultisampledFramebuffer,
            ),
              i.framebufferRenderbuffer(
                i.FRAMEBUFFER,
                i.COLOR_ATTACHMENT0 + Rt,
                i.RENDERBUFFER,
                It.__webglColorRenderbuffer[Rt],
              ));
            let rt = n.get(_[Rt]).__webglTexture;
            (e.bindFramebuffer(i.FRAMEBUFFER, It.__webglFramebuffer),
              i.framebufferTexture2D(
                i.DRAW_FRAMEBUFFER,
                i.COLOR_ATTACHMENT0 + Rt,
                i.TEXTURE_2D,
                rt,
                0,
              ));
          }
        e.bindFramebuffer(
          i.DRAW_FRAMEBUFFER,
          It.__webglMultisampledFramebuffer,
        );
      } else if (w.depthBuffer && w.resolveDepthBuffer === !1 && c) {
        let _ = w.stencilBuffer
          ? i.DEPTH_STENCIL_ATTACHMENT
          : i.DEPTH_ATTACHMENT;
        i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER, [_]);
      }
    }
  }
  function K(w) {
    return Math.min(s.maxSamples, w.samples);
  }
  function H(w) {
    let _ = n.get(w);
    return (
      w.samples > 0 &&
      t.has("WEBGL_multisampled_render_to_texture") === !0 &&
      _.__useRenderToTexture !== !1
    );
  }
  function tt(w) {
    let _ = o.render.frame;
    h.get(w) !== _ && (h.set(w, _), w.update());
  }
  function mt(w, _) {
    let k = w.colorSpace,
      J = w.format,
      it = w.type;
    return (
      w.isCompressedTexture === !0 ||
        w.isVideoTexture === !0 ||
        (k !== ei &&
          k !== Tn &&
          (Jt.getTransfer(k) === jt
            ? (J !== Ye || it !== nn) &&
              console.warn(
                "THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.",
              )
            : console.error(
                "THREE.WebGLTextures: Unsupported texture color space:",
                k,
              ))),
      _
    );
  }
  function wt(w) {
    return (
      typeof HTMLImageElement < "u" && w instanceof HTMLImageElement
        ? ((l.width = w.naturalWidth || w.width),
          (l.height = w.naturalHeight || w.height))
        : typeof VideoFrame < "u" && w instanceof VideoFrame
          ? ((l.width = w.displayWidth), (l.height = w.displayHeight))
          : ((l.width = w.width), (l.height = w.height)),
      l
    );
  }
  ((this.allocateTextureUnit = G),
    (this.resetTextureUnits = V),
    (this.setTexture2D = Y),
    (this.setTexture2DArray = q),
    (this.setTexture3D = st),
    (this.setTextureCube = Z),
    (this.rebindTextures = Qt),
    (this.setupRenderTarget = C),
    (this.updateRenderTargetMipmap = T),
    (this.updateMultisampleRenderTarget = z),
    (this.setupDepthRenderbuffer = Wt),
    (this.setupFrameBufferTexture = yt),
    (this.useMultisampledRTT = H));
}
function Hg(i, t) {
  function e(n, s = Tn) {
    let r,
      o = Jt.getTransfer(s);
    if (n === nn) return i.UNSIGNED_BYTE;
    if (n === ao) return i.UNSIGNED_SHORT_4_4_4_4;
    if (n === lo) return i.UNSIGNED_SHORT_5_5_5_1;
    if (n === Ya) return i.UNSIGNED_INT_5_9_9_9_REV;
    if (n === Za) return i.UNSIGNED_INT_10F_11F_11F_REV;
    if (n === Xa) return i.BYTE;
    if (n === qa) return i.SHORT;
    if (n === qi) return i.UNSIGNED_SHORT;
    if (n === oo) return i.INT;
    if (n === Gn) return i.UNSIGNED_INT;
    if (n === hn) return i.FLOAT;
    if (n === Yi) return i.HALF_FLOAT;
    if (n === Ja) return i.ALPHA;
    if (n === $a) return i.RGB;
    if (n === Ye) return i.RGBA;
    if (n === Pi) return i.DEPTH_COMPONENT;
    if (n === Ji) return i.DEPTH_STENCIL;
    if (n === Ka) return i.RED;
    if (n === co) return i.RED_INTEGER;
    if (n === ja) return i.RG;
    if (n === ho) return i.RG_INTEGER;
    if (n === uo) return i.RGBA_INTEGER;
    if (n === Ws || n === Xs || n === qs || n === Ys)
      if (o === jt)
        if (((r = t.get("WEBGL_compressed_texture_s3tc_srgb")), r !== null)) {
          if (n === Ws) return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;
          if (n === Xs) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;
          if (n === qs) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;
          if (n === Ys) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
        } else return null;
      else if (((r = t.get("WEBGL_compressed_texture_s3tc")), r !== null)) {
        if (n === Ws) return r.COMPRESSED_RGB_S3TC_DXT1_EXT;
        if (n === Xs) return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;
        if (n === qs) return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;
        if (n === Ys) return r.COMPRESSED_RGBA_S3TC_DXT5_EXT;
      } else return null;
    if (n === fo || n === po || n === mo || n === go)
      if (((r = t.get("WEBGL_compressed_texture_pvrtc")), r !== null)) {
        if (n === fo) return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;
        if (n === po) return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;
        if (n === mo) return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;
        if (n === go) return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG;
      } else return null;
    if (n === _o || n === xo || n === yo)
      if (((r = t.get("WEBGL_compressed_texture_etc")), r !== null)) {
        if (n === _o || n === xo)
          return o === jt ? r.COMPRESSED_SRGB8_ETC2 : r.COMPRESSED_RGB8_ETC2;
        if (n === yo)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC
            : r.COMPRESSED_RGBA8_ETC2_EAC;
      } else return null;
    if (
      n === vo ||
      n === Mo ||
      n === So ||
      n === bo ||
      n === Eo ||
      n === To ||
      n === wo ||
      n === Ao ||
      n === Ro ||
      n === Co ||
      n === Io ||
      n === Po ||
      n === Do ||
      n === Lo
    )
      if (((r = t.get("WEBGL_compressed_texture_astc")), r !== null)) {
        if (n === vo)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR
            : r.COMPRESSED_RGBA_ASTC_4x4_KHR;
        if (n === Mo)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR
            : r.COMPRESSED_RGBA_ASTC_5x4_KHR;
        if (n === So)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR
            : r.COMPRESSED_RGBA_ASTC_5x5_KHR;
        if (n === bo)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR
            : r.COMPRESSED_RGBA_ASTC_6x5_KHR;
        if (n === Eo)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR
            : r.COMPRESSED_RGBA_ASTC_6x6_KHR;
        if (n === To)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR
            : r.COMPRESSED_RGBA_ASTC_8x5_KHR;
        if (n === wo)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR
            : r.COMPRESSED_RGBA_ASTC_8x6_KHR;
        if (n === Ao)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR
            : r.COMPRESSED_RGBA_ASTC_8x8_KHR;
        if (n === Ro)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR
            : r.COMPRESSED_RGBA_ASTC_10x5_KHR;
        if (n === Co)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR
            : r.COMPRESSED_RGBA_ASTC_10x6_KHR;
        if (n === Io)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR
            : r.COMPRESSED_RGBA_ASTC_10x8_KHR;
        if (n === Po)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR
            : r.COMPRESSED_RGBA_ASTC_10x10_KHR;
        if (n === Do)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR
            : r.COMPRESSED_RGBA_ASTC_12x10_KHR;
        if (n === Lo)
          return o === jt
            ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR
            : r.COMPRESSED_RGBA_ASTC_12x12_KHR;
      } else return null;
    if (n === Uo || n === No || n === Fo)
      if (((r = t.get("EXT_texture_compression_bptc")), r !== null)) {
        if (n === Uo)
          return o === jt
            ? r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT
            : r.COMPRESSED_RGBA_BPTC_UNORM_EXT;
        if (n === No) return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;
        if (n === Fo) return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT;
      } else return null;
    if (n === Oo || n === Bo || n === zo || n === ko)
      if (((r = t.get("EXT_texture_compression_rgtc")), r !== null)) {
        if (n === Oo) return r.COMPRESSED_RED_RGTC1_EXT;
        if (n === Bo) return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;
        if (n === zo) return r.COMPRESSED_RED_GREEN_RGTC2_EXT;
        if (n === ko) return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT;
      } else return null;
    return n === Zi ? i.UNSIGNED_INT_24_8 : i[n] !== void 0 ? i[n] : null;
  }
  return { convert: e };
}
var Gg = `
void main() {

	gl_Position = vec4( position, 1.0 );

}`,
  Wg = `
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,
  Sl = class {
    constructor() {
      ((this.texture = null),
        (this.mesh = null),
        (this.depthNear = 0),
        (this.depthFar = 0));
    }
    init(t, e) {
      if (this.texture === null) {
        let n = new ws(t.texture);
        ((t.depthNear !== e.depthNear || t.depthFar !== e.depthFar) &&
          ((this.depthNear = t.depthNear), (this.depthFar = t.depthFar)),
          (this.texture = n));
      }
    }
    getMesh(t) {
      if (this.texture !== null && this.mesh === null) {
        let e = t.cameras[0].viewport,
          n = new en({
            vertexShader: Gg,
            fragmentShader: Wg,
            uniforms: {
              depthColor: { value: this.texture },
              depthWidth: { value: e.z },
              depthHeight: { value: e.w },
            },
          });
        this.mesh = new ve(new si(20, 20), n);
      }
      return this.mesh;
    }
    reset() {
      ((this.texture = null), (this.mesh = null));
    }
    getDepthTexture() {
      return this.texture;
    }
  },
  bl = class extends on {
    constructor(t, e) {
      super();
      let n = this,
        s = null,
        r = 1,
        o = null,
        a = "local-floor",
        c = 1,
        l = null,
        h = null,
        u = null,
        d = null,
        f = null,
        g = null,
        y = typeof XRWebGLBinding < "u",
        m = new Sl(),
        p = {},
        A = e.getContextAttributes(),
        E = null,
        x = null,
        M = [],
        R = [],
        I = new lt(),
        U = null,
        b = new Ie();
      b.viewport = new ce();
      let v = new Ie();
      v.viewport = new ce();
      let P = [b, v],
        V = new Yr(),
        G = null,
        $ = null;
      ((this.cameraAutoUpdate = !0),
        (this.enabled = !1),
        (this.isPresenting = !1),
        (this.getController = function (Q) {
          let nt = M[Q];
          return (
            nt === void 0 && ((nt = new Oi()), (M[Q] = nt)),
            nt.getTargetRaySpace()
          );
        }),
        (this.getControllerGrip = function (Q) {
          let nt = M[Q];
          return (
            nt === void 0 && ((nt = new Oi()), (M[Q] = nt)),
            nt.getGripSpace()
          );
        }),
        (this.getHand = function (Q) {
          let nt = M[Q];
          return (
            nt === void 0 && ((nt = new Oi()), (M[Q] = nt)),
            nt.getHandSpace()
          );
        }));
      function Y(Q) {
        let nt = R.indexOf(Q.inputSource);
        if (nt === -1) return;
        let yt = M[nt];
        yt !== void 0 &&
          (yt.update(Q.inputSource, Q.frame, l || o),
          yt.dispatchEvent({ type: Q.type, data: Q.inputSource }));
      }
      function q() {
        (s.removeEventListener("select", Y),
          s.removeEventListener("selectstart", Y),
          s.removeEventListener("selectend", Y),
          s.removeEventListener("squeeze", Y),
          s.removeEventListener("squeezestart", Y),
          s.removeEventListener("squeezeend", Y),
          s.removeEventListener("end", q),
          s.removeEventListener("inputsourceschange", st));
        for (let Q = 0; Q < M.length; Q++) {
          let nt = R[Q];
          nt !== null && ((R[Q] = null), M[Q].disconnect(nt));
        }
        ((G = null), ($ = null), m.reset());
        for (let Q in p) delete p[Q];
        (t.setRenderTarget(E),
          (f = null),
          (d = null),
          (u = null),
          (s = null),
          (x = null),
          Yt.stop(),
          (n.isPresenting = !1),
          t.setPixelRatio(U),
          t.setSize(I.width, I.height, !1),
          n.dispatchEvent({ type: "sessionend" }));
      }
      ((this.setFramebufferScaleFactor = function (Q) {
        ((r = Q),
          n.isPresenting === !0 &&
            console.warn(
              "THREE.WebXRManager: Cannot change framebuffer scale while presenting.",
            ));
      }),
        (this.setReferenceSpaceType = function (Q) {
          ((a = Q),
            n.isPresenting === !0 &&
              console.warn(
                "THREE.WebXRManager: Cannot change reference space type while presenting.",
              ));
        }),
        (this.getReferenceSpace = function () {
          return l || o;
        }),
        (this.setReferenceSpace = function (Q) {
          l = Q;
        }),
        (this.getBaseLayer = function () {
          return d !== null ? d : f;
        }),
        (this.getBinding = function () {
          return (u === null && y && (u = new XRWebGLBinding(s, e)), u);
        }),
        (this.getFrame = function () {
          return g;
        }),
        (this.getSession = function () {
          return s;
        }),
        (this.setSession = async function (Q) {
          if (((s = Q), s !== null)) {
            if (
              ((E = t.getRenderTarget()),
              s.addEventListener("select", Y),
              s.addEventListener("selectstart", Y),
              s.addEventListener("selectend", Y),
              s.addEventListener("squeeze", Y),
              s.addEventListener("squeezestart", Y),
              s.addEventListener("squeezeend", Y),
              s.addEventListener("end", q),
              s.addEventListener("inputsourceschange", st),
              A.xrCompatible !== !0 && (await e.makeXRCompatible()),
              (U = t.getPixelRatio()),
              t.getSize(I),
              y && "createProjectionLayer" in XRWebGLBinding.prototype)
            ) {
              let yt = null,
                Et = null,
                St = null;
              A.depth &&
                ((St = A.stencil ? e.DEPTH24_STENCIL8 : e.DEPTH_COMPONENT24),
                (yt = A.stencil ? Ji : Pi),
                (Et = A.stencil ? Zi : Gn));
              let Wt = {
                colorFormat: e.RGBA8,
                depthFormat: St,
                scaleFactor: r,
              };
              ((u = this.getBinding()),
                (d = u.createProjectionLayer(Wt)),
                s.updateRenderState({ layers: [d] }),
                t.setPixelRatio(1),
                t.setSize(d.textureWidth, d.textureHeight, !1),
                (x = new an(d.textureWidth, d.textureHeight, {
                  format: Ye,
                  type: nn,
                  depthTexture: new Ts(
                    d.textureWidth,
                    d.textureHeight,
                    Et,
                    void 0,
                    void 0,
                    void 0,
                    void 0,
                    void 0,
                    void 0,
                    yt,
                  ),
                  stencilBuffer: A.stencil,
                  colorSpace: t.outputColorSpace,
                  samples: A.antialias ? 4 : 0,
                  resolveDepthBuffer: d.ignoreDepthValues === !1,
                  resolveStencilBuffer: d.ignoreDepthValues === !1,
                })));
            } else {
              let yt = {
                antialias: A.antialias,
                alpha: !0,
                depth: A.depth,
                stencil: A.stencil,
                framebufferScaleFactor: r,
              };
              ((f = new XRWebGLLayer(s, e, yt)),
                s.updateRenderState({ baseLayer: f }),
                t.setPixelRatio(1),
                t.setSize(f.framebufferWidth, f.framebufferHeight, !1),
                (x = new an(f.framebufferWidth, f.framebufferHeight, {
                  format: Ye,
                  type: nn,
                  colorSpace: t.outputColorSpace,
                  stencilBuffer: A.stencil,
                  resolveDepthBuffer: f.ignoreDepthValues === !1,
                  resolveStencilBuffer: f.ignoreDepthValues === !1,
                })));
            }
            ((x.isXRRenderTarget = !0),
              this.setFoveation(c),
              (l = null),
              (o = await s.requestReferenceSpace(a)),
              Yt.setContext(s),
              Yt.start(),
              (n.isPresenting = !0),
              n.dispatchEvent({ type: "sessionstart" }));
          }
        }),
        (this.getEnvironmentBlendMode = function () {
          if (s !== null) return s.environmentBlendMode;
        }),
        (this.getDepthTexture = function () {
          return m.getDepthTexture();
        }));
      function st(Q) {
        for (let nt = 0; nt < Q.removed.length; nt++) {
          let yt = Q.removed[nt],
            Et = R.indexOf(yt);
          Et >= 0 && ((R[Et] = null), M[Et].disconnect(yt));
        }
        for (let nt = 0; nt < Q.added.length; nt++) {
          let yt = Q.added[nt],
            Et = R.indexOf(yt);
          if (Et === -1) {
            for (let Wt = 0; Wt < M.length; Wt++)
              if (Wt >= R.length) {
                (R.push(yt), (Et = Wt));
                break;
              } else if (R[Wt] === null) {
                ((R[Wt] = yt), (Et = Wt));
                break;
              }
            if (Et === -1) break;
          }
          let St = M[Et];
          St && St.connect(yt);
        }
      }
      let Z = new D(),
        ut = new D();
      function pt(Q, nt, yt) {
        (Z.setFromMatrixPosition(nt.matrixWorld),
          ut.setFromMatrixPosition(yt.matrixWorld));
        let Et = Z.distanceTo(ut),
          St = nt.projectionMatrix.elements,
          Wt = yt.projectionMatrix.elements,
          Qt = St[14] / (St[10] - 1),
          C = St[14] / (St[10] + 1),
          T = (St[9] + 1) / St[5],
          L = (St[9] - 1) / St[5],
          B = (St[8] - 1) / St[0],
          z = (Wt[8] + 1) / Wt[0],
          K = Qt * B,
          H = Qt * z,
          tt = Et / (-B + z),
          mt = tt * -B;
        if (
          (nt.matrixWorld.decompose(Q.position, Q.quaternion, Q.scale),
          Q.translateX(mt),
          Q.translateZ(tt),
          Q.matrixWorld.compose(Q.position, Q.quaternion, Q.scale),
          Q.matrixWorldInverse.copy(Q.matrixWorld).invert(),
          St[10] === -1)
        )
          (Q.projectionMatrix.copy(nt.projectionMatrix),
            Q.projectionMatrixInverse.copy(nt.projectionMatrixInverse));
        else {
          let wt = Qt + tt,
            w = C + tt,
            _ = K - mt,
            k = H + (Et - mt),
            J = ((T * C) / w) * wt,
            it = ((L * C) / w) * wt;
          (Q.projectionMatrix.makePerspective(_, k, J, it, wt, w),
            Q.projectionMatrixInverse.copy(Q.projectionMatrix).invert());
        }
      }
      function vt(Q, nt) {
        (nt === null
          ? Q.matrixWorld.copy(Q.matrix)
          : Q.matrixWorld.multiplyMatrices(nt.matrixWorld, Q.matrix),
          Q.matrixWorldInverse.copy(Q.matrixWorld).invert());
      }
      this.updateCamera = function (Q) {
        if (s === null) return;
        let nt = Q.near,
          yt = Q.far;
        (m.texture !== null &&
          (m.depthNear > 0 && (nt = m.depthNear),
          m.depthFar > 0 && (yt = m.depthFar)),
          (V.near = v.near = b.near = nt),
          (V.far = v.far = b.far = yt),
          (G !== V.near || $ !== V.far) &&
            (s.updateRenderState({ depthNear: V.near, depthFar: V.far }),
            (G = V.near),
            ($ = V.far)),
          (V.layers.mask = Q.layers.mask | 6),
          (b.layers.mask = V.layers.mask & 3),
          (v.layers.mask = V.layers.mask & 5));
        let Et = Q.parent,
          St = V.cameras;
        vt(V, Et);
        for (let Wt = 0; Wt < St.length; Wt++) vt(St[Wt], Et);
        (St.length === 2
          ? pt(V, b, v)
          : V.projectionMatrix.copy(b.projectionMatrix),
          Ut(Q, V, Et));
      };
      function Ut(Q, nt, yt) {
        (yt === null
          ? Q.matrix.copy(nt.matrixWorld)
          : (Q.matrix.copy(yt.matrixWorld),
            Q.matrix.invert(),
            Q.matrix.multiply(nt.matrixWorld)),
          Q.matrix.decompose(Q.position, Q.quaternion, Q.scale),
          Q.updateMatrixWorld(!0),
          Q.projectionMatrix.copy(nt.projectionMatrix),
          Q.projectionMatrixInverse.copy(nt.projectionMatrixInverse),
          Q.isPerspectiveCamera &&
            ((Q.fov = Di * 2 * Math.atan(1 / Q.projectionMatrix.elements[5])),
            (Q.zoom = 1)));
      }
      ((this.getCamera = function () {
        return V;
      }),
        (this.getFoveation = function () {
          if (!(d === null && f === null)) return c;
        }),
        (this.setFoveation = function (Q) {
          ((c = Q),
            d !== null && (d.fixedFoveation = Q),
            f !== null &&
              f.fixedFoveation !== void 0 &&
              (f.fixedFoveation = Q));
        }),
        (this.hasDepthSensing = function () {
          return m.texture !== null;
        }),
        (this.getDepthSensingMesh = function () {
          return m.getMesh(V);
        }),
        (this.getCameraTexture = function (Q) {
          return p[Q];
        }));
      let kt = null;
      function Zt(Q, nt) {
        if (((h = nt.getViewerPose(l || o)), (g = nt), h !== null)) {
          let yt = h.views;
          f !== null &&
            (t.setRenderTargetFramebuffer(x, f.framebuffer),
            t.setRenderTarget(x));
          let Et = !1;
          yt.length !== V.cameras.length && ((V.cameras.length = 0), (Et = !0));
          for (let C = 0; C < yt.length; C++) {
            let T = yt[C],
              L = null;
            if (f !== null) L = f.getViewport(T);
            else {
              let z = u.getViewSubImage(d, T);
              ((L = z.viewport),
                C === 0 &&
                  (t.setRenderTargetTextures(
                    x,
                    z.colorTexture,
                    z.depthStencilTexture,
                  ),
                  t.setRenderTarget(x)));
            }
            let B = P[C];
            (B === void 0 &&
              ((B = new Ie()),
              B.layers.enable(C),
              (B.viewport = new ce()),
              (P[C] = B)),
              B.matrix.fromArray(T.transform.matrix),
              B.matrix.decompose(B.position, B.quaternion, B.scale),
              B.projectionMatrix.fromArray(T.projectionMatrix),
              B.projectionMatrixInverse.copy(B.projectionMatrix).invert(),
              B.viewport.set(L.x, L.y, L.width, L.height),
              C === 0 &&
                (V.matrix.copy(B.matrix),
                V.matrix.decompose(V.position, V.quaternion, V.scale)),
              Et === !0 && V.cameras.push(B));
          }
          let St = s.enabledFeatures;
          if (
            St &&
            St.includes("depth-sensing") &&
            s.depthUsage == "gpu-optimized" &&
            y
          ) {
            u = n.getBinding();
            let C = u.getDepthInformation(yt[0]);
            C && C.isValid && C.texture && m.init(C, s.renderState);
          }
          if (St && St.includes("camera-access") && y) {
            (t.state.unbindTexture(), (u = n.getBinding()));
            for (let C = 0; C < yt.length; C++) {
              let T = yt[C].camera;
              if (T) {
                let L = p[T];
                L || ((L = new ws()), (p[T] = L));
                let B = u.getCameraImage(T);
                L.sourceTexture = B;
              }
            }
          }
        }
        for (let yt = 0; yt < M.length; yt++) {
          let Et = R[yt],
            St = M[yt];
          Et !== null && St !== void 0 && St.update(Et, nt, l || o);
        }
        (kt && kt(Q, nt),
          nt.detectedPlanes &&
            n.dispatchEvent({ type: "planesdetected", data: nt }),
          (g = null));
      }
      let Yt = new bh();
      (Yt.setAnimationLoop(Zt),
        (this.setAnimationLoop = function (Q) {
          kt = Q;
        }),
        (this.dispose = function () {}));
    }
  },
  di = new tn(),
  Xg = new ue();
function qg(i, t) {
  function e(m, p) {
    (m.matrixAutoUpdate === !0 && m.updateMatrix(), p.value.copy(m.matrix));
  }
  function n(m, p) {
    (p.color.getRGB(m.fogColor.value, rl(i)),
      p.isFog
        ? ((m.fogNear.value = p.near), (m.fogFar.value = p.far))
        : p.isFogExp2 && (m.fogDensity.value = p.density));
  }
  function s(m, p, A, E, x) {
    p.isMeshBasicMaterial || p.isMeshLambertMaterial
      ? r(m, p)
      : p.isMeshToonMaterial
        ? (r(m, p), u(m, p))
        : p.isMeshPhongMaterial
          ? (r(m, p), h(m, p))
          : p.isMeshStandardMaterial
            ? (r(m, p), d(m, p), p.isMeshPhysicalMaterial && f(m, p, x))
            : p.isMeshMatcapMaterial
              ? (r(m, p), g(m, p))
              : p.isMeshDepthMaterial
                ? r(m, p)
                : p.isMeshDistanceMaterial
                  ? (r(m, p), y(m, p))
                  : p.isMeshNormalMaterial
                    ? r(m, p)
                    : p.isLineBasicMaterial
                      ? (o(m, p), p.isLineDashedMaterial && a(m, p))
                      : p.isPointsMaterial
                        ? c(m, p, A, E)
                        : p.isSpriteMaterial
                          ? l(m, p)
                          : p.isShadowMaterial
                            ? (m.color.value.copy(p.color),
                              (m.opacity.value = p.opacity))
                            : p.isShaderMaterial && (p.uniformsNeedUpdate = !1);
  }
  function r(m, p) {
    ((m.opacity.value = p.opacity),
      p.color && m.diffuse.value.copy(p.color),
      p.emissive &&
        m.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),
      p.map && ((m.map.value = p.map), e(p.map, m.mapTransform)),
      p.alphaMap &&
        ((m.alphaMap.value = p.alphaMap), e(p.alphaMap, m.alphaMapTransform)),
      p.bumpMap &&
        ((m.bumpMap.value = p.bumpMap),
        e(p.bumpMap, m.bumpMapTransform),
        (m.bumpScale.value = p.bumpScale),
        p.side === Re && (m.bumpScale.value *= -1)),
      p.normalMap &&
        ((m.normalMap.value = p.normalMap),
        e(p.normalMap, m.normalMapTransform),
        m.normalScale.value.copy(p.normalScale),
        p.side === Re && m.normalScale.value.negate()),
      p.displacementMap &&
        ((m.displacementMap.value = p.displacementMap),
        e(p.displacementMap, m.displacementMapTransform),
        (m.displacementScale.value = p.displacementScale),
        (m.displacementBias.value = p.displacementBias)),
      p.emissiveMap &&
        ((m.emissiveMap.value = p.emissiveMap),
        e(p.emissiveMap, m.emissiveMapTransform)),
      p.specularMap &&
        ((m.specularMap.value = p.specularMap),
        e(p.specularMap, m.specularMapTransform)),
      p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest));
    let A = t.get(p),
      E = A.envMap,
      x = A.envMapRotation;
    (E &&
      ((m.envMap.value = E),
      di.copy(x),
      (di.x *= -1),
      (di.y *= -1),
      (di.z *= -1),
      E.isCubeTexture &&
        E.isRenderTargetTexture === !1 &&
        ((di.y *= -1), (di.z *= -1)),
      m.envMapRotation.value.setFromMatrix4(Xg.makeRotationFromEuler(di)),
      (m.flipEnvMap.value =
        E.isCubeTexture && E.isRenderTargetTexture === !1 ? -1 : 1),
      (m.reflectivity.value = p.reflectivity),
      (m.ior.value = p.ior),
      (m.refractionRatio.value = p.refractionRatio)),
      p.lightMap &&
        ((m.lightMap.value = p.lightMap),
        (m.lightMapIntensity.value = p.lightMapIntensity),
        e(p.lightMap, m.lightMapTransform)),
      p.aoMap &&
        ((m.aoMap.value = p.aoMap),
        (m.aoMapIntensity.value = p.aoMapIntensity),
        e(p.aoMap, m.aoMapTransform)));
  }
  function o(m, p) {
    (m.diffuse.value.copy(p.color),
      (m.opacity.value = p.opacity),
      p.map && ((m.map.value = p.map), e(p.map, m.mapTransform)));
  }
  function a(m, p) {
    ((m.dashSize.value = p.dashSize),
      (m.totalSize.value = p.dashSize + p.gapSize),
      (m.scale.value = p.scale));
  }
  function c(m, p, A, E) {
    (m.diffuse.value.copy(p.color),
      (m.opacity.value = p.opacity),
      (m.size.value = p.size * A),
      (m.scale.value = E * 0.5),
      p.map && ((m.map.value = p.map), e(p.map, m.uvTransform)),
      p.alphaMap &&
        ((m.alphaMap.value = p.alphaMap), e(p.alphaMap, m.alphaMapTransform)),
      p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest));
  }
  function l(m, p) {
    (m.diffuse.value.copy(p.color),
      (m.opacity.value = p.opacity),
      (m.rotation.value = p.rotation),
      p.map && ((m.map.value = p.map), e(p.map, m.mapTransform)),
      p.alphaMap &&
        ((m.alphaMap.value = p.alphaMap), e(p.alphaMap, m.alphaMapTransform)),
      p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest));
  }
  function h(m, p) {
    (m.specular.value.copy(p.specular),
      (m.shininess.value = Math.max(p.shininess, 1e-4)));
  }
  function u(m, p) {
    p.gradientMap && (m.gradientMap.value = p.gradientMap);
  }
  function d(m, p) {
    ((m.metalness.value = p.metalness),
      p.metalnessMap &&
        ((m.metalnessMap.value = p.metalnessMap),
        e(p.metalnessMap, m.metalnessMapTransform)),
      (m.roughness.value = p.roughness),
      p.roughnessMap &&
        ((m.roughnessMap.value = p.roughnessMap),
        e(p.roughnessMap, m.roughnessMapTransform)),
      p.envMap && (m.envMapIntensity.value = p.envMapIntensity));
  }
  function f(m, p, A) {
    ((m.ior.value = p.ior),
      p.sheen > 0 &&
        (m.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),
        (m.sheenRoughness.value = p.sheenRoughness),
        p.sheenColorMap &&
          ((m.sheenColorMap.value = p.sheenColorMap),
          e(p.sheenColorMap, m.sheenColorMapTransform)),
        p.sheenRoughnessMap &&
          ((m.sheenRoughnessMap.value = p.sheenRoughnessMap),
          e(p.sheenRoughnessMap, m.sheenRoughnessMapTransform))),
      p.clearcoat > 0 &&
        ((m.clearcoat.value = p.clearcoat),
        (m.clearcoatRoughness.value = p.clearcoatRoughness),
        p.clearcoatMap &&
          ((m.clearcoatMap.value = p.clearcoatMap),
          e(p.clearcoatMap, m.clearcoatMapTransform)),
        p.clearcoatRoughnessMap &&
          ((m.clearcoatRoughnessMap.value = p.clearcoatRoughnessMap),
          e(p.clearcoatRoughnessMap, m.clearcoatRoughnessMapTransform)),
        p.clearcoatNormalMap &&
          ((m.clearcoatNormalMap.value = p.clearcoatNormalMap),
          e(p.clearcoatNormalMap, m.clearcoatNormalMapTransform),
          m.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),
          p.side === Re && m.clearcoatNormalScale.value.negate())),
      p.dispersion > 0 && (m.dispersion.value = p.dispersion),
      p.iridescence > 0 &&
        ((m.iridescence.value = p.iridescence),
        (m.iridescenceIOR.value = p.iridescenceIOR),
        (m.iridescenceThicknessMinimum.value = p.iridescenceThicknessRange[0]),
        (m.iridescenceThicknessMaximum.value = p.iridescenceThicknessRange[1]),
        p.iridescenceMap &&
          ((m.iridescenceMap.value = p.iridescenceMap),
          e(p.iridescenceMap, m.iridescenceMapTransform)),
        p.iridescenceThicknessMap &&
          ((m.iridescenceThicknessMap.value = p.iridescenceThicknessMap),
          e(p.iridescenceThicknessMap, m.iridescenceThicknessMapTransform))),
      p.transmission > 0 &&
        ((m.transmission.value = p.transmission),
        (m.transmissionSamplerMap.value = A.texture),
        m.transmissionSamplerSize.value.set(A.width, A.height),
        p.transmissionMap &&
          ((m.transmissionMap.value = p.transmissionMap),
          e(p.transmissionMap, m.transmissionMapTransform)),
        (m.thickness.value = p.thickness),
        p.thicknessMap &&
          ((m.thicknessMap.value = p.thicknessMap),
          e(p.thicknessMap, m.thicknessMapTransform)),
        (m.attenuationDistance.value = p.attenuationDistance),
        m.attenuationColor.value.copy(p.attenuationColor)),
      p.anisotropy > 0 &&
        (m.anisotropyVector.value.set(
          p.anisotropy * Math.cos(p.anisotropyRotation),
          p.anisotropy * Math.sin(p.anisotropyRotation),
        ),
        p.anisotropyMap &&
          ((m.anisotropyMap.value = p.anisotropyMap),
          e(p.anisotropyMap, m.anisotropyMapTransform))),
      (m.specularIntensity.value = p.specularIntensity),
      m.specularColor.value.copy(p.specularColor),
      p.specularColorMap &&
        ((m.specularColorMap.value = p.specularColorMap),
        e(p.specularColorMap, m.specularColorMapTransform)),
      p.specularIntensityMap &&
        ((m.specularIntensityMap.value = p.specularIntensityMap),
        e(p.specularIntensityMap, m.specularIntensityMapTransform)));
  }
  function g(m, p) {
    p.matcap && (m.matcap.value = p.matcap);
  }
  function y(m, p) {
    let A = t.get(p).light;
    (m.referencePosition.value.setFromMatrixPosition(A.matrixWorld),
      (m.nearDistance.value = A.shadow.camera.near),
      (m.farDistance.value = A.shadow.camera.far));
  }
  return { refreshFogUniforms: n, refreshMaterialUniforms: s };
}
function Yg(i, t, e, n) {
  let s = {},
    r = {},
    o = [],
    a = i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);
  function c(A, E) {
    let x = E.program;
    n.uniformBlockBinding(A, x);
  }
  function l(A, E) {
    let x = s[A.id];
    x === void 0 &&
      (g(A), (x = h(A)), (s[A.id] = x), A.addEventListener("dispose", m));
    let M = E.program;
    n.updateUBOMapping(A, M);
    let R = t.render.frame;
    r[A.id] !== R && (d(A), (r[A.id] = R));
  }
  function h(A) {
    let E = u();
    A.__bindingPointIndex = E;
    let x = i.createBuffer(),
      M = A.__size,
      R = A.usage;
    return (
      i.bindBuffer(i.UNIFORM_BUFFER, x),
      i.bufferData(i.UNIFORM_BUFFER, M, R),
      i.bindBuffer(i.UNIFORM_BUFFER, null),
      i.bindBufferBase(i.UNIFORM_BUFFER, E, x),
      x
    );
  }
  function u() {
    for (let A = 0; A < a; A++) if (o.indexOf(A) === -1) return (o.push(A), A);
    return (
      console.error(
        "THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached.",
      ),
      0
    );
  }
  function d(A) {
    let E = s[A.id],
      x = A.uniforms,
      M = A.__cache;
    i.bindBuffer(i.UNIFORM_BUFFER, E);
    for (let R = 0, I = x.length; R < I; R++) {
      let U = Array.isArray(x[R]) ? x[R] : [x[R]];
      for (let b = 0, v = U.length; b < v; b++) {
        let P = U[b];
        if (f(P, R, b, M) === !0) {
          let V = P.__offset,
            G = Array.isArray(P.value) ? P.value : [P.value],
            $ = 0;
          for (let Y = 0; Y < G.length; Y++) {
            let q = G[Y],
              st = y(q);
            typeof q == "number" || typeof q == "boolean"
              ? ((P.__data[0] = q),
                i.bufferSubData(i.UNIFORM_BUFFER, V + $, P.__data))
              : q.isMatrix3
                ? ((P.__data[0] = q.elements[0]),
                  (P.__data[1] = q.elements[1]),
                  (P.__data[2] = q.elements[2]),
                  (P.__data[3] = 0),
                  (P.__data[4] = q.elements[3]),
                  (P.__data[5] = q.elements[4]),
                  (P.__data[6] = q.elements[5]),
                  (P.__data[7] = 0),
                  (P.__data[8] = q.elements[6]),
                  (P.__data[9] = q.elements[7]),
                  (P.__data[10] = q.elements[8]),
                  (P.__data[11] = 0))
                : (q.toArray(P.__data, $),
                  ($ += st.storage / Float32Array.BYTES_PER_ELEMENT));
          }
          i.bufferSubData(i.UNIFORM_BUFFER, V, P.__data);
        }
      }
    }
    i.bindBuffer(i.UNIFORM_BUFFER, null);
  }
  function f(A, E, x, M) {
    let R = A.value,
      I = E + "_" + x;
    if (M[I] === void 0)
      return (
        typeof R == "number" || typeof R == "boolean"
          ? (M[I] = R)
          : (M[I] = R.clone()),
        !0
      );
    {
      let U = M[I];
      if (typeof R == "number" || typeof R == "boolean") {
        if (U !== R) return ((M[I] = R), !0);
      } else if (U.equals(R) === !1) return (U.copy(R), !0);
    }
    return !1;
  }
  function g(A) {
    let E = A.uniforms,
      x = 0,
      M = 16;
    for (let I = 0, U = E.length; I < U; I++) {
      let b = Array.isArray(E[I]) ? E[I] : [E[I]];
      for (let v = 0, P = b.length; v < P; v++) {
        let V = b[v],
          G = Array.isArray(V.value) ? V.value : [V.value];
        for (let $ = 0, Y = G.length; $ < Y; $++) {
          let q = G[$],
            st = y(q),
            Z = x % M,
            ut = Z % st.boundary,
            pt = Z + ut;
          ((x += ut),
            pt !== 0 && M - pt < st.storage && (x += M - pt),
            (V.__data = new Float32Array(
              st.storage / Float32Array.BYTES_PER_ELEMENT,
            )),
            (V.__offset = x),
            (x += st.storage));
        }
      }
    }
    let R = x % M;
    return (R > 0 && (x += M - R), (A.__size = x), (A.__cache = {}), this);
  }
  function y(A) {
    let E = { boundary: 0, storage: 0 };
    return (
      typeof A == "number" || typeof A == "boolean"
        ? ((E.boundary = 4), (E.storage = 4))
        : A.isVector2
          ? ((E.boundary = 8), (E.storage = 8))
          : A.isVector3 || A.isColor
            ? ((E.boundary = 16), (E.storage = 12))
            : A.isVector4
              ? ((E.boundary = 16), (E.storage = 16))
              : A.isMatrix3
                ? ((E.boundary = 48), (E.storage = 48))
                : A.isMatrix4
                  ? ((E.boundary = 64), (E.storage = 64))
                  : A.isTexture
                    ? console.warn(
                        "THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group.",
                      )
                    : console.warn(
                        "THREE.WebGLRenderer: Unsupported uniform value type.",
                        A,
                      ),
      E
    );
  }
  function m(A) {
    let E = A.target;
    E.removeEventListener("dispose", m);
    let x = o.indexOf(E.__bindingPointIndex);
    (o.splice(x, 1), i.deleteBuffer(s[E.id]), delete s[E.id], delete r[E.id]);
  }
  function p() {
    for (let A in s) i.deleteBuffer(s[A]);
    ((o = []), (s = {}), (r = {}));
  }
  return { bind: c, update: l, dispose: p };
}
var Xo = class {
  constructor(t = {}) {
    let {
      canvas: e = Xc(),
      context: n = null,
      depth: s = !0,
      stencil: r = !1,
      alpha: o = !1,
      antialias: a = !1,
      premultipliedAlpha: c = !0,
      preserveDrawingBuffer: l = !1,
      powerPreference: h = "default",
      failIfMajorPerformanceCaveat: u = !1,
      reversedDepthBuffer: d = !1,
    } = t;
    this.isWebGLRenderer = !0;
    let f;
    if (n !== null) {
      if (
        typeof WebGLRenderingContext < "u" &&
        n instanceof WebGLRenderingContext
      )
        throw new Error(
          "THREE.WebGLRenderer: WebGL 1 is not supported since r163.",
        );
      f = n.getContextAttributes().alpha;
    } else f = o;
    let g = new Uint32Array(4),
      y = new Int32Array(4),
      m = null,
      p = null,
      A = [],
      E = [];
    ((this.domElement = e),
      (this.debug = { checkShaderErrors: !0, onShaderError: null }),
      (this.autoClear = !0),
      (this.autoClearColor = !0),
      (this.autoClearDepth = !0),
      (this.autoClearStencil = !0),
      (this.sortObjects = !0),
      (this.clippingPlanes = []),
      (this.localClippingEnabled = !1),
      (this.toneMapping = En),
      (this.toneMappingExposure = 1),
      (this.transmissionResolutionScale = 1));
    let x = this,
      M = !1;
    this._outputColorSpace = ye;
    let R = 0,
      I = 0,
      U = null,
      b = -1,
      v = null,
      P = new ce(),
      V = new ce(),
      G = null,
      $ = new qt(0),
      Y = 0,
      q = e.width,
      st = e.height,
      Z = 1,
      ut = null,
      pt = null,
      vt = new ce(0, 0, q, st),
      Ut = new ce(0, 0, q, st),
      kt = !1,
      Zt = new Bi(),
      Yt = !1,
      Q = !1,
      nt = new ue(),
      yt = new D(),
      Et = new ce(),
      St = {
        background: null,
        fog: null,
        environment: null,
        overrideMaterial: null,
        isScene: !0,
      },
      Wt = !1;
    function Qt() {
      return U === null ? Z : 1;
    }
    let C = n;
    function T(S, F) {
      return e.getContext(S, F);
    }
    try {
      let S = {
        alpha: !0,
        depth: s,
        stencil: r,
        antialias: a,
        premultipliedAlpha: c,
        preserveDrawingBuffer: l,
        powerPreference: h,
        failIfMajorPerformanceCaveat: u,
      };
      if (
        ("setAttribute" in e &&
          e.setAttribute("data-engine", `three.js r${"180"}`),
        e.addEventListener("webglcontextlost", dt, !1),
        e.addEventListener("webglcontextrestored", bt, !1),
        e.addEventListener("webglcontextcreationerror", ot, !1),
        C === null)
      ) {
        let F = "webgl2";
        if (((C = T(F, S)), C === null))
          throw T(F)
            ? new Error(
                "Error creating WebGL context with your selected attributes.",
              )
            : new Error("Error creating WebGL context.");
      }
    } catch (S) {
      throw (console.error("THREE.WebGLRenderer: " + S.message), S);
    }
    let L,
      B,
      z,
      K,
      H,
      tt,
      mt,
      wt,
      w,
      _,
      k,
      J,
      it,
      j,
      It,
      ht,
      At,
      Rt,
      rt,
      xt,
      Ft,
      Pt,
      gt,
      Vt;
    function N() {
      ((L = new um(C)),
        L.init(),
        (Pt = new Hg(C, L)),
        (B = new sm(C, L, t, Pt)),
        (z = new kg(C, L)),
        B.reversedDepthBuffer && d && z.buffers.depth.setReversed(!0),
        (K = new pm(C)),
        (H = new Ag()),
        (tt = new Vg(C, L, z, H, B, Pt, K)),
        (mt = new om(x)),
        (wt = new hm(x)),
        (w = new yd(C)),
        (gt = new nm(C, w)),
        (_ = new dm(C, w, K, gt)),
        (k = new gm(C, _, w, K)),
        (rt = new mm(C, B, tt)),
        (ht = new rm(H)),
        (J = new wg(x, mt, wt, L, B, gt, ht)),
        (it = new qg(x, H)),
        (j = new Cg()),
        (It = new Ng(L)),
        (Rt = new em(x, mt, wt, z, k, f, c)),
        (At = new Bg(x, k, B)),
        (Vt = new Yg(C, K, B, z)),
        (xt = new im(C, L, K)),
        (Ft = new fm(C, L, K)),
        (K.programs = J.programs),
        (x.capabilities = B),
        (x.extensions = L),
        (x.properties = H),
        (x.renderLists = j),
        (x.shadowMap = At),
        (x.state = z),
        (x.info = K));
    }
    N();
    let ct = new bl(x, C);
    ((this.xr = ct),
      (this.getContext = function () {
        return C;
      }),
      (this.getContextAttributes = function () {
        return C.getContextAttributes();
      }),
      (this.forceContextLoss = function () {
        let S = L.get("WEBGL_lose_context");
        S && S.loseContext();
      }),
      (this.forceContextRestore = function () {
        let S = L.get("WEBGL_lose_context");
        S && S.restoreContext();
      }),
      (this.getPixelRatio = function () {
        return Z;
      }),
      (this.setPixelRatio = function (S) {
        S !== void 0 && ((Z = S), this.setSize(q, st, !1));
      }),
      (this.getSize = function (S) {
        return S.set(q, st);
      }),
      (this.setSize = function (S, F, W = !0) {
        if (ct.isPresenting) {
          console.warn(
            "THREE.WebGLRenderer: Can't change size while VR device is presenting.",
          );
          return;
        }
        ((q = S),
          (st = F),
          (e.width = Math.floor(S * Z)),
          (e.height = Math.floor(F * Z)),
          W === !0 && ((e.style.width = S + "px"), (e.style.height = F + "px")),
          this.setViewport(0, 0, S, F));
      }),
      (this.getDrawingBufferSize = function (S) {
        return S.set(q * Z, st * Z).floor();
      }),
      (this.setDrawingBufferSize = function (S, F, W) {
        ((q = S),
          (st = F),
          (Z = W),
          (e.width = Math.floor(S * W)),
          (e.height = Math.floor(F * W)),
          this.setViewport(0, 0, S, F));
      }),
      (this.getCurrentViewport = function (S) {
        return S.copy(P);
      }),
      (this.getViewport = function (S) {
        return S.copy(vt);
      }),
      (this.setViewport = function (S, F, W, X) {
        (S.isVector4 ? vt.set(S.x, S.y, S.z, S.w) : vt.set(S, F, W, X),
          z.viewport(P.copy(vt).multiplyScalar(Z).round()));
      }),
      (this.getScissor = function (S) {
        return S.copy(Ut);
      }),
      (this.setScissor = function (S, F, W, X) {
        (S.isVector4 ? Ut.set(S.x, S.y, S.z, S.w) : Ut.set(S, F, W, X),
          z.scissor(V.copy(Ut).multiplyScalar(Z).round()));
      }),
      (this.getScissorTest = function () {
        return kt;
      }),
      (this.setScissorTest = function (S) {
        z.setScissorTest((kt = S));
      }),
      (this.setOpaqueSort = function (S) {
        ut = S;
      }),
      (this.setTransparentSort = function (S) {
        pt = S;
      }),
      (this.getClearColor = function (S) {
        return S.copy(Rt.getClearColor());
      }),
      (this.setClearColor = function () {
        Rt.setClearColor(...arguments);
      }),
      (this.getClearAlpha = function () {
        return Rt.getClearAlpha();
      }),
      (this.setClearAlpha = function () {
        Rt.setClearAlpha(...arguments);
      }),
      (this.clear = function (S = !0, F = !0, W = !0) {
        let X = 0;
        if (S) {
          let O = !1;
          if (U !== null) {
            let at = U.texture.format;
            O = at === uo || at === ho || at === co;
          }
          if (O) {
            let at = U.texture.type,
              _t =
                at === nn ||
                at === Gn ||
                at === qi ||
                at === Zi ||
                at === ao ||
                at === lo,
              Tt = Rt.getClearColor(),
              Mt = Rt.getClearAlpha(),
              Nt = Tt.r,
              Ot = Tt.g,
              Dt = Tt.b;
            _t
              ? ((g[0] = Nt),
                (g[1] = Ot),
                (g[2] = Dt),
                (g[3] = Mt),
                C.clearBufferuiv(C.COLOR, 0, g))
              : ((y[0] = Nt),
                (y[1] = Ot),
                (y[2] = Dt),
                (y[3] = Mt),
                C.clearBufferiv(C.COLOR, 0, y));
          } else X |= C.COLOR_BUFFER_BIT;
        }
        (F && (X |= C.DEPTH_BUFFER_BIT),
          W &&
            ((X |= C.STENCIL_BUFFER_BIT),
            this.state.buffers.stencil.setMask(4294967295)),
          C.clear(X));
      }),
      (this.clearColor = function () {
        this.clear(!0, !1, !1);
      }),
      (this.clearDepth = function () {
        this.clear(!1, !0, !1);
      }),
      (this.clearStencil = function () {
        this.clear(!1, !1, !0);
      }),
      (this.dispose = function () {
        (e.removeEventListener("webglcontextlost", dt, !1),
          e.removeEventListener("webglcontextrestored", bt, !1),
          e.removeEventListener("webglcontextcreationerror", ot, !1),
          Rt.dispose(),
          j.dispose(),
          It.dispose(),
          H.dispose(),
          mt.dispose(),
          wt.dispose(),
          k.dispose(),
          gt.dispose(),
          Vt.dispose(),
          J.dispose(),
          ct.dispose(),
          ct.removeEventListener("sessionstart", rn),
          ct.removeEventListener("sessionend", Il),
          Wn.stop());
      }));
    function dt(S) {
      (S.preventDefault(),
        console.log("THREE.WebGLRenderer: Context Lost."),
        (M = !0));
    }
    function bt() {
      (console.log("THREE.WebGLRenderer: Context Restored."), (M = !1));
      let S = K.autoReset,
        F = At.enabled,
        W = At.autoUpdate,
        X = At.needsUpdate,
        O = At.type;
      (N(),
        (K.autoReset = S),
        (At.enabled = F),
        (At.autoUpdate = W),
        (At.needsUpdate = X),
        (At.type = O));
    }
    function ot(S) {
      console.error(
        "THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",
        S.statusMessage,
      );
    }
    function et(S) {
      let F = S.target;
      (F.removeEventListener("dispose", et), Ct(F));
    }
    function Ct(S) {
      (Bt(S), H.remove(S));
    }
    function Bt(S) {
      let F = H.get(S).programs;
      F !== void 0 &&
        (F.forEach(function (W) {
          J.releaseProgram(W);
        }),
        S.isShaderMaterial && J.releaseShaderCache(S));
    }
    this.renderBufferDirect = function (S, F, W, X, O, at) {
      F === null && (F = St);
      let _t = O.isMesh && O.matrixWorld.determinant() < 0,
        Tt = Vh(S, F, W, X, O);
      z.setMaterial(X, _t);
      let Mt = W.index,
        Nt = 1;
      if (X.wireframe === !0) {
        if (((Mt = _.getWireframeAttribute(W)), Mt === void 0)) return;
        Nt = 2;
      }
      let Ot = W.drawRange,
        Dt = W.attributes.position,
        Xt = Ot.start * Nt,
        te = (Ot.start + Ot.count) * Nt;
      (at !== null &&
        ((Xt = Math.max(Xt, at.start * Nt)),
        (te = Math.min(te, (at.start + at.count) * Nt))),
        Mt !== null
          ? ((Xt = Math.max(Xt, 0)), (te = Math.min(te, Mt.count)))
          : Dt != null &&
            ((Xt = Math.max(Xt, 0)), (te = Math.min(te, Dt.count))));
      let he = te - Xt;
      if (he < 0 || he === 1 / 0) return;
      gt.setup(O, X, Tt, W, Mt);
      let se,
        ne = xt;
      if (
        (Mt !== null && ((se = w.get(Mt)), (ne = Ft), ne.setIndex(se)),
        O.isMesh)
      )
        X.wireframe === !0
          ? (z.setLineWidth(X.wireframeLinewidth * Qt()), ne.setMode(C.LINES))
          : ne.setMode(C.TRIANGLES);
      else if (O.isLine) {
        let Lt = X.linewidth;
        (Lt === void 0 && (Lt = 1),
          z.setLineWidth(Lt * Qt()),
          O.isLineSegments
            ? ne.setMode(C.LINES)
            : O.isLineLoop
              ? ne.setMode(C.LINE_LOOP)
              : ne.setMode(C.LINE_STRIP));
      } else
        O.isPoints
          ? ne.setMode(C.POINTS)
          : O.isSprite && ne.setMode(C.TRIANGLES);
      if (O.isBatchedMesh)
        if (O._multiDrawInstances !== null)
          (Li(
            "THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection.",
          ),
            ne.renderMultiDrawInstances(
              O._multiDrawStarts,
              O._multiDrawCounts,
              O._multiDrawCount,
              O._multiDrawInstances,
            ));
        else if (L.get("WEBGL_multi_draw"))
          ne.renderMultiDraw(
            O._multiDrawStarts,
            O._multiDrawCounts,
            O._multiDrawCount,
          );
        else {
          let Lt = O._multiDrawStarts,
            oe = O._multiDrawCounts,
            $t = O._multiDrawCount,
            Ne = Mt ? w.get(Mt).bytesPerElement : 1,
            gi = H.get(X).currentProgram.getUniforms();
          for (let Fe = 0; Fe < $t; Fe++)
            (gi.setValue(C, "_gl_DrawID", Fe), ne.render(Lt[Fe] / Ne, oe[Fe]));
        }
      else if (O.isInstancedMesh) ne.renderInstances(Xt, he, O.count);
      else if (W.isInstancedBufferGeometry) {
        let Lt = W._maxInstanceCount !== void 0 ? W._maxInstanceCount : 1 / 0,
          oe = Math.min(W.instanceCount, Lt);
        ne.renderInstances(Xt, he, oe);
      } else ne.render(Xt, he);
    };
    function ie(S, F, W) {
      S.transparent === !0 && S.side === cn && S.forceSinglePass === !1
        ? ((S.side = Re),
          (S.needsUpdate = !0),
          js(S, F, W),
          (S.side = Mn),
          (S.needsUpdate = !0),
          js(S, F, W),
          (S.side = cn))
        : js(S, F, W);
    }
    ((this.compile = function (S, F, W = null) {
      (W === null && (W = S),
        (p = It.get(W)),
        p.init(F),
        E.push(p),
        W.traverseVisible(function (O) {
          O.isLight &&
            O.layers.test(F.layers) &&
            (p.pushLight(O), O.castShadow && p.pushShadow(O));
        }),
        S !== W &&
          S.traverseVisible(function (O) {
            O.isLight &&
              O.layers.test(F.layers) &&
              (p.pushLight(O), O.castShadow && p.pushShadow(O));
          }),
        p.setupLights());
      let X = new Set();
      return (
        S.traverse(function (O) {
          if (!(O.isMesh || O.isPoints || O.isLine || O.isSprite)) return;
          let at = O.material;
          if (at)
            if (Array.isArray(at))
              for (let _t = 0; _t < at.length; _t++) {
                let Tt = at[_t];
                (ie(Tt, W, O), X.add(Tt));
              }
            else (ie(at, W, O), X.add(at));
        }),
        (p = E.pop()),
        X
      );
    }),
      (this.compileAsync = function (S, F, W = null) {
        let X = this.compile(S, F, W);
        return new Promise((O) => {
          function at() {
            if (
              (X.forEach(function (_t) {
                H.get(_t).currentProgram.isReady() && X.delete(_t);
              }),
              X.size === 0)
            ) {
              O(S);
              return;
            }
            setTimeout(at, 10);
          }
          L.get("KHR_parallel_shader_compile") !== null
            ? at()
            : setTimeout(at, 10);
        });
      }));
    let Kt = null;
    function pn(S) {
      Kt && Kt(S);
    }
    function rn() {
      Wn.stop();
    }
    function Il() {
      Wn.start();
    }
    let Wn = new bh();
    (Wn.setAnimationLoop(pn),
      typeof self < "u" && Wn.setContext(self),
      (this.setAnimationLoop = function (S) {
        ((Kt = S), ct.setAnimationLoop(S), S === null ? Wn.stop() : Wn.start());
      }),
      ct.addEventListener("sessionstart", rn),
      ct.addEventListener("sessionend", Il),
      (this.render = function (S, F) {
        if (F !== void 0 && F.isCamera !== !0) {
          console.error(
            "THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.",
          );
          return;
        }
        if (M === !0) return;
        if (
          (S.matrixWorldAutoUpdate === !0 && S.updateMatrixWorld(),
          F.parent === null &&
            F.matrixWorldAutoUpdate === !0 &&
            F.updateMatrixWorld(),
          ct.enabled === !0 &&
            ct.isPresenting === !0 &&
            (ct.cameraAutoUpdate === !0 && ct.updateCamera(F),
            (F = ct.getCamera())),
          S.isScene === !0 && S.onBeforeRender(x, S, F, U),
          (p = It.get(S, E.length)),
          p.init(F),
          E.push(p),
          nt.multiplyMatrices(F.projectionMatrix, F.matrixWorldInverse),
          Zt.setFromProjectionMatrix(nt, je, F.reversedDepth),
          (Q = this.localClippingEnabled),
          (Yt = ht.init(this.clippingPlanes, Q)),
          (m = j.get(S, A.length)),
          m.init(),
          A.push(m),
          ct.enabled === !0 && ct.isPresenting === !0)
        ) {
          let at = x.xr.getDepthSensingMesh();
          at !== null && Qo(at, F, -1 / 0, x.sortObjects);
        }
        (Qo(S, F, 0, x.sortObjects),
          m.finish(),
          x.sortObjects === !0 && m.sort(ut, pt),
          (Wt =
            ct.enabled === !1 ||
            ct.isPresenting === !1 ||
            ct.hasDepthSensing() === !1),
          Wt && Rt.addToRenderList(m, S),
          this.info.render.frame++,
          Yt === !0 && ht.beginShadows());
        let W = p.state.shadowsArray;
        (At.render(W, S, F),
          Yt === !0 && ht.endShadows(),
          this.info.autoReset === !0 && this.info.reset());
        let X = m.opaque,
          O = m.transmissive;
        if ((p.setupLights(), F.isArrayCamera)) {
          let at = F.cameras;
          if (O.length > 0)
            for (let _t = 0, Tt = at.length; _t < Tt; _t++) {
              let Mt = at[_t];
              Dl(X, O, S, Mt);
            }
          Wt && Rt.render(S);
          for (let _t = 0, Tt = at.length; _t < Tt; _t++) {
            let Mt = at[_t];
            Pl(m, S, Mt, Mt.viewport);
          }
        } else
          (O.length > 0 && Dl(X, O, S, F), Wt && Rt.render(S), Pl(m, S, F));
        (U !== null &&
          I === 0 &&
          (tt.updateMultisampleRenderTarget(U), tt.updateRenderTargetMipmap(U)),
          S.isScene === !0 && S.onAfterRender(x, S, F),
          gt.resetDefaultState(),
          (b = -1),
          (v = null),
          E.pop(),
          E.length > 0
            ? ((p = E[E.length - 1]),
              Yt === !0 && ht.setGlobalState(x.clippingPlanes, p.state.camera))
            : (p = null),
          A.pop(),
          A.length > 0 ? (m = A[A.length - 1]) : (m = null));
      }));
    function Qo(S, F, W, X) {
      if (S.visible === !1) return;
      if (S.layers.test(F.layers)) {
        if (S.isGroup) W = S.renderOrder;
        else if (S.isLOD) S.autoUpdate === !0 && S.update(F);
        else if (S.isLight) (p.pushLight(S), S.castShadow && p.pushShadow(S));
        else if (S.isSprite) {
          if (!S.frustumCulled || Zt.intersectsSprite(S)) {
            X && Et.setFromMatrixPosition(S.matrixWorld).applyMatrix4(nt);
            let _t = k.update(S),
              Tt = S.material;
            Tt.visible && m.push(S, _t, Tt, W, Et.z, null);
          }
        } else if (
          (S.isMesh || S.isLine || S.isPoints) &&
          (!S.frustumCulled || Zt.intersectsObject(S))
        ) {
          let _t = k.update(S),
            Tt = S.material;
          if (
            (X &&
              (S.boundingSphere !== void 0
                ? (S.boundingSphere === null && S.computeBoundingSphere(),
                  Et.copy(S.boundingSphere.center))
                : (_t.boundingSphere === null && _t.computeBoundingSphere(),
                  Et.copy(_t.boundingSphere.center)),
              Et.applyMatrix4(S.matrixWorld).applyMatrix4(nt)),
            Array.isArray(Tt))
          ) {
            let Mt = _t.groups;
            for (let Nt = 0, Ot = Mt.length; Nt < Ot; Nt++) {
              let Dt = Mt[Nt],
                Xt = Tt[Dt.materialIndex];
              Xt && Xt.visible && m.push(S, _t, Xt, W, Et.z, Dt);
            }
          } else Tt.visible && m.push(S, _t, Tt, W, Et.z, null);
        }
      }
      let at = S.children;
      for (let _t = 0, Tt = at.length; _t < Tt; _t++) Qo(at[_t], F, W, X);
    }
    function Pl(S, F, W, X) {
      let O = S.opaque,
        at = S.transmissive,
        _t = S.transparent;
      (p.setupLightsView(W),
        Yt === !0 && ht.setGlobalState(x.clippingPlanes, W),
        X && z.viewport(P.copy(X)),
        O.length > 0 && Ks(O, F, W),
        at.length > 0 && Ks(at, F, W),
        _t.length > 0 && Ks(_t, F, W),
        z.buffers.depth.setTest(!0),
        z.buffers.depth.setMask(!0),
        z.buffers.color.setMask(!0),
        z.setPolygonOffset(!1));
    }
    function Dl(S, F, W, X) {
      if ((W.isScene === !0 ? W.overrideMaterial : null) !== null) return;
      p.state.transmissionRenderTarget[X.id] === void 0 &&
        (p.state.transmissionRenderTarget[X.id] = new an(1, 1, {
          generateMipmaps: !0,
          type:
            L.has("EXT_color_buffer_half_float") ||
            L.has("EXT_color_buffer_float")
              ? Yi
              : nn,
          minFilter: Hn,
          samples: 4,
          stencilBuffer: r,
          resolveDepthBuffer: !1,
          resolveStencilBuffer: !1,
          colorSpace: Jt.workingColorSpace,
        }));
      let at = p.state.transmissionRenderTarget[X.id],
        _t = X.viewport || P;
      at.setSize(
        _t.z * x.transmissionResolutionScale,
        _t.w * x.transmissionResolutionScale,
      );
      let Tt = x.getRenderTarget(),
        Mt = x.getActiveCubeFace(),
        Nt = x.getActiveMipmapLevel();
      (x.setRenderTarget(at),
        x.getClearColor($),
        (Y = x.getClearAlpha()),
        Y < 1 && x.setClearColor(16777215, 0.5),
        x.clear(),
        Wt && Rt.render(W));
      let Ot = x.toneMapping;
      x.toneMapping = En;
      let Dt = X.viewport;
      if (
        (X.viewport !== void 0 && (X.viewport = void 0),
        p.setupLightsView(X),
        Yt === !0 && ht.setGlobalState(x.clippingPlanes, X),
        Ks(S, W, X),
        tt.updateMultisampleRenderTarget(at),
        tt.updateRenderTargetMipmap(at),
        L.has("WEBGL_multisampled_render_to_texture") === !1)
      ) {
        let Xt = !1;
        for (let te = 0, he = F.length; te < he; te++) {
          let se = F[te],
            ne = se.object,
            Lt = se.geometry,
            oe = se.material,
            $t = se.group;
          if (oe.side === cn && ne.layers.test(X.layers)) {
            let Ne = oe.side;
            ((oe.side = Re),
              (oe.needsUpdate = !0),
              Ll(ne, W, X, Lt, oe, $t),
              (oe.side = Ne),
              (oe.needsUpdate = !0),
              (Xt = !0));
          }
        }
        Xt === !0 &&
          (tt.updateMultisampleRenderTarget(at),
          tt.updateRenderTargetMipmap(at));
      }
      (x.setRenderTarget(Tt, Mt, Nt),
        x.setClearColor($, Y),
        Dt !== void 0 && (X.viewport = Dt),
        (x.toneMapping = Ot));
    }
    function Ks(S, F, W) {
      let X = F.isScene === !0 ? F.overrideMaterial : null;
      for (let O = 0, at = S.length; O < at; O++) {
        let _t = S[O],
          Tt = _t.object,
          Mt = _t.geometry,
          Nt = _t.group,
          Ot = _t.material;
        (Ot.allowOverride === !0 && X !== null && (Ot = X),
          Tt.layers.test(W.layers) && Ll(Tt, F, W, Mt, Ot, Nt));
      }
    }
    function Ll(S, F, W, X, O, at) {
      (S.onBeforeRender(x, F, W, X, O, at),
        S.modelViewMatrix.multiplyMatrices(W.matrixWorldInverse, S.matrixWorld),
        S.normalMatrix.getNormalMatrix(S.modelViewMatrix),
        O.onBeforeRender(x, F, W, X, S, at),
        O.transparent === !0 && O.side === cn && O.forceSinglePass === !1
          ? ((O.side = Re),
            (O.needsUpdate = !0),
            x.renderBufferDirect(W, F, X, O, S, at),
            (O.side = Mn),
            (O.needsUpdate = !0),
            x.renderBufferDirect(W, F, X, O, S, at),
            (O.side = cn))
          : x.renderBufferDirect(W, F, X, O, S, at),
        S.onAfterRender(x, F, W, X, O, at));
    }
    function js(S, F, W) {
      F.isScene !== !0 && (F = St);
      let X = H.get(S),
        O = p.state.lights,
        at = p.state.shadowsArray,
        _t = O.state.version,
        Tt = J.getParameters(S, O.state, at, F, W),
        Mt = J.getProgramCacheKey(Tt),
        Nt = X.programs;
      ((X.environment = S.isMeshStandardMaterial ? F.environment : null),
        (X.fog = F.fog),
        (X.envMap = (S.isMeshStandardMaterial ? wt : mt).get(
          S.envMap || X.environment,
        )),
        (X.envMapRotation =
          X.environment !== null && S.envMap === null
            ? F.environmentRotation
            : S.envMapRotation),
        Nt === void 0 &&
          (S.addEventListener("dispose", et),
          (Nt = new Map()),
          (X.programs = Nt)));
      let Ot = Nt.get(Mt);
      if (Ot !== void 0) {
        if (X.currentProgram === Ot && X.lightsStateVersion === _t)
          return (Nl(S, Tt), Ot);
      } else
        ((Tt.uniforms = J.getUniforms(S)),
          S.onBeforeCompile(Tt, x),
          (Ot = J.acquireProgram(Tt, Mt)),
          Nt.set(Mt, Ot),
          (X.uniforms = Tt.uniforms));
      let Dt = X.uniforms;
      return (
        ((!S.isShaderMaterial && !S.isRawShaderMaterial) ||
          S.clipping === !0) &&
          (Dt.clippingPlanes = ht.uniform),
        Nl(S, Tt),
        (X.needsLights = Gh(S)),
        (X.lightsStateVersion = _t),
        X.needsLights &&
          ((Dt.ambientLightColor.value = O.state.ambient),
          (Dt.lightProbe.value = O.state.probe),
          (Dt.directionalLights.value = O.state.directional),
          (Dt.directionalLightShadows.value = O.state.directionalShadow),
          (Dt.spotLights.value = O.state.spot),
          (Dt.spotLightShadows.value = O.state.spotShadow),
          (Dt.rectAreaLights.value = O.state.rectArea),
          (Dt.ltc_1.value = O.state.rectAreaLTC1),
          (Dt.ltc_2.value = O.state.rectAreaLTC2),
          (Dt.pointLights.value = O.state.point),
          (Dt.pointLightShadows.value = O.state.pointShadow),
          (Dt.hemisphereLights.value = O.state.hemi),
          (Dt.directionalShadowMap.value = O.state.directionalShadowMap),
          (Dt.directionalShadowMatrix.value = O.state.directionalShadowMatrix),
          (Dt.spotShadowMap.value = O.state.spotShadowMap),
          (Dt.spotLightMatrix.value = O.state.spotLightMatrix),
          (Dt.spotLightMap.value = O.state.spotLightMap),
          (Dt.pointShadowMap.value = O.state.pointShadowMap),
          (Dt.pointShadowMatrix.value = O.state.pointShadowMatrix)),
        (X.currentProgram = Ot),
        (X.uniformsList = null),
        Ot
      );
    }
    function Ul(S) {
      if (S.uniformsList === null) {
        let F = S.currentProgram.getUniforms();
        S.uniformsList = ji.seqWithValue(F.seq, S.uniforms);
      }
      return S.uniformsList;
    }
    function Nl(S, F) {
      let W = H.get(S);
      ((W.outputColorSpace = F.outputColorSpace),
        (W.batching = F.batching),
        (W.batchingColor = F.batchingColor),
        (W.instancing = F.instancing),
        (W.instancingColor = F.instancingColor),
        (W.instancingMorph = F.instancingMorph),
        (W.skinning = F.skinning),
        (W.morphTargets = F.morphTargets),
        (W.morphNormals = F.morphNormals),
        (W.morphColors = F.morphColors),
        (W.morphTargetsCount = F.morphTargetsCount),
        (W.numClippingPlanes = F.numClippingPlanes),
        (W.numIntersection = F.numClipIntersection),
        (W.vertexAlphas = F.vertexAlphas),
        (W.vertexTangents = F.vertexTangents),
        (W.toneMapping = F.toneMapping));
    }
    function Vh(S, F, W, X, O) {
      (F.isScene !== !0 && (F = St), tt.resetTextureUnits());
      let at = F.fog,
        _t = X.isMeshStandardMaterial ? F.environment : null,
        Tt =
          U === null
            ? x.outputColorSpace
            : U.isXRRenderTarget === !0
              ? U.texture.colorSpace
              : ei,
        Mt = (X.isMeshStandardMaterial ? wt : mt).get(X.envMap || _t),
        Nt =
          X.vertexColors === !0 &&
          !!W.attributes.color &&
          W.attributes.color.itemSize === 4,
        Ot = !!W.attributes.tangent && (!!X.normalMap || X.anisotropy > 0),
        Dt = !!W.morphAttributes.position,
        Xt = !!W.morphAttributes.normal,
        te = !!W.morphAttributes.color,
        he = En;
      X.toneMapped &&
        (U === null || U.isXRRenderTarget === !0) &&
        (he = x.toneMapping);
      let se =
          W.morphAttributes.position ||
          W.morphAttributes.normal ||
          W.morphAttributes.color,
        ne = se !== void 0 ? se.length : 0,
        Lt = H.get(X),
        oe = p.state.lights;
      if (Yt === !0 && (Q === !0 || S !== v)) {
        let Te = S === v && X.id === b;
        ht.setState(X, S, Te);
      }
      let $t = !1;
      X.version === Lt.__version
        ? ((Lt.needsLights && Lt.lightsStateVersion !== oe.state.version) ||
            Lt.outputColorSpace !== Tt ||
            (O.isBatchedMesh && Lt.batching === !1) ||
            (!O.isBatchedMesh && Lt.batching === !0) ||
            (O.isBatchedMesh &&
              Lt.batchingColor === !0 &&
              O.colorTexture === null) ||
            (O.isBatchedMesh &&
              Lt.batchingColor === !1 &&
              O.colorTexture !== null) ||
            (O.isInstancedMesh && Lt.instancing === !1) ||
            (!O.isInstancedMesh && Lt.instancing === !0) ||
            (O.isSkinnedMesh && Lt.skinning === !1) ||
            (!O.isSkinnedMesh && Lt.skinning === !0) ||
            (O.isInstancedMesh &&
              Lt.instancingColor === !0 &&
              O.instanceColor === null) ||
            (O.isInstancedMesh &&
              Lt.instancingColor === !1 &&
              O.instanceColor !== null) ||
            (O.isInstancedMesh &&
              Lt.instancingMorph === !0 &&
              O.morphTexture === null) ||
            (O.isInstancedMesh &&
              Lt.instancingMorph === !1 &&
              O.morphTexture !== null) ||
            Lt.envMap !== Mt ||
            (X.fog === !0 && Lt.fog !== at) ||
            (Lt.numClippingPlanes !== void 0 &&
              (Lt.numClippingPlanes !== ht.numPlanes ||
                Lt.numIntersection !== ht.numIntersection)) ||
            Lt.vertexAlphas !== Nt ||
            Lt.vertexTangents !== Ot ||
            Lt.morphTargets !== Dt ||
            Lt.morphNormals !== Xt ||
            Lt.morphColors !== te ||
            Lt.toneMapping !== he ||
            Lt.morphTargetsCount !== ne) &&
          ($t = !0)
        : (($t = !0), (Lt.__version = X.version));
      let Ne = Lt.currentProgram;
      $t === !0 && (Ne = js(X, F, O));
      let gi = !1,
        Fe = !1,
        ns = !1,
        ae = Ne.getUniforms(),
        Ve = Lt.uniforms;
      if (
        (z.useProgram(Ne.program) && ((gi = !0), (Fe = !0), (ns = !0)),
        X.id !== b && ((b = X.id), (Fe = !0)),
        gi || v !== S)
      ) {
        (z.buffers.depth.getReversed() &&
          S.reversedDepth !== !0 &&
          ((S._reversedDepth = !0), S.updateProjectionMatrix()),
          ae.setValue(C, "projectionMatrix", S.projectionMatrix),
          ae.setValue(C, "viewMatrix", S.matrixWorldInverse));
        let Ce = ae.map.cameraPosition;
        (Ce !== void 0 &&
          Ce.setValue(C, yt.setFromMatrixPosition(S.matrixWorld)),
          B.logarithmicDepthBuffer &&
            ae.setValue(
              C,
              "logDepthBufFC",
              2 / (Math.log(S.far + 1) / Math.LN2),
            ),
          (X.isMeshPhongMaterial ||
            X.isMeshToonMaterial ||
            X.isMeshLambertMaterial ||
            X.isMeshBasicMaterial ||
            X.isMeshStandardMaterial ||
            X.isShaderMaterial) &&
            ae.setValue(C, "isOrthographic", S.isOrthographicCamera === !0),
          v !== S && ((v = S), (Fe = !0), (ns = !0)));
      }
      if (O.isSkinnedMesh) {
        (ae.setOptional(C, O, "bindMatrix"),
          ae.setOptional(C, O, "bindMatrixInverse"));
        let Te = O.skeleton;
        Te &&
          (Te.boneTexture === null && Te.computeBoneTexture(),
          ae.setValue(C, "boneTexture", Te.boneTexture, tt));
      }
      O.isBatchedMesh &&
        (ae.setOptional(C, O, "batchingTexture"),
        ae.setValue(C, "batchingTexture", O._matricesTexture, tt),
        ae.setOptional(C, O, "batchingIdTexture"),
        ae.setValue(C, "batchingIdTexture", O._indirectTexture, tt),
        ae.setOptional(C, O, "batchingColorTexture"),
        O._colorsTexture !== null &&
          ae.setValue(C, "batchingColorTexture", O._colorsTexture, tt));
      let He = W.morphAttributes;
      if (
        ((He.position !== void 0 ||
          He.normal !== void 0 ||
          He.color !== void 0) &&
          rt.update(O, W, Ne),
        (Fe || Lt.receiveShadow !== O.receiveShadow) &&
          ((Lt.receiveShadow = O.receiveShadow),
          ae.setValue(C, "receiveShadow", O.receiveShadow)),
        X.isMeshGouraudMaterial &&
          X.envMap !== null &&
          ((Ve.envMap.value = Mt),
          (Ve.flipEnvMap.value =
            Mt.isCubeTexture && Mt.isRenderTargetTexture === !1 ? -1 : 1)),
        X.isMeshStandardMaterial &&
          X.envMap === null &&
          F.environment !== null &&
          (Ve.envMapIntensity.value = F.environmentIntensity),
        Fe &&
          (ae.setValue(C, "toneMappingExposure", x.toneMappingExposure),
          Lt.needsLights && Hh(Ve, ns),
          at && X.fog === !0 && it.refreshFogUniforms(Ve, at),
          it.refreshMaterialUniforms(
            Ve,
            X,
            Z,
            st,
            p.state.transmissionRenderTarget[S.id],
          ),
          ji.upload(C, Ul(Lt), Ve, tt)),
        X.isShaderMaterial &&
          X.uniformsNeedUpdate === !0 &&
          (ji.upload(C, Ul(Lt), Ve, tt), (X.uniformsNeedUpdate = !1)),
        X.isSpriteMaterial && ae.setValue(C, "center", O.center),
        ae.setValue(C, "modelViewMatrix", O.modelViewMatrix),
        ae.setValue(C, "normalMatrix", O.normalMatrix),
        ae.setValue(C, "modelMatrix", O.matrixWorld),
        X.isShaderMaterial || X.isRawShaderMaterial)
      ) {
        let Te = X.uniformsGroups;
        for (let Ce = 0, ta = Te.length; Ce < ta; Ce++) {
          let Xn = Te[Ce];
          (Vt.update(Xn, Ne), Vt.bind(Xn, Ne));
        }
      }
      return Ne;
    }
    function Hh(S, F) {
      ((S.ambientLightColor.needsUpdate = F),
        (S.lightProbe.needsUpdate = F),
        (S.directionalLights.needsUpdate = F),
        (S.directionalLightShadows.needsUpdate = F),
        (S.pointLights.needsUpdate = F),
        (S.pointLightShadows.needsUpdate = F),
        (S.spotLights.needsUpdate = F),
        (S.spotLightShadows.needsUpdate = F),
        (S.rectAreaLights.needsUpdate = F),
        (S.hemisphereLights.needsUpdate = F));
    }
    function Gh(S) {
      return (
        S.isMeshLambertMaterial ||
        S.isMeshToonMaterial ||
        S.isMeshPhongMaterial ||
        S.isMeshStandardMaterial ||
        S.isShadowMaterial ||
        (S.isShaderMaterial && S.lights === !0)
      );
    }
    ((this.getActiveCubeFace = function () {
      return R;
    }),
      (this.getActiveMipmapLevel = function () {
        return I;
      }),
      (this.getRenderTarget = function () {
        return U;
      }),
      (this.setRenderTargetTextures = function (S, F, W) {
        let X = H.get(S);
        ((X.__autoAllocateDepthBuffer = S.resolveDepthBuffer === !1),
          X.__autoAllocateDepthBuffer === !1 && (X.__useRenderToTexture = !1),
          (H.get(S.texture).__webglTexture = F),
          (H.get(S.depthTexture).__webglTexture = X.__autoAllocateDepthBuffer
            ? void 0
            : W),
          (X.__hasExternalTextures = !0));
      }),
      (this.setRenderTargetFramebuffer = function (S, F) {
        let W = H.get(S);
        ((W.__webglFramebuffer = F),
          (W.__useDefaultFramebuffer = F === void 0));
      }));
    let Wh = C.createFramebuffer();
    ((this.setRenderTarget = function (S, F = 0, W = 0) {
      ((U = S), (R = F), (I = W));
      let X = !0,
        O = null,
        at = !1,
        _t = !1;
      if (S) {
        let Mt = H.get(S);
        if (Mt.__useDefaultFramebuffer !== void 0)
          (z.bindFramebuffer(C.FRAMEBUFFER, null), (X = !1));
        else if (Mt.__webglFramebuffer === void 0) tt.setupRenderTarget(S);
        else if (Mt.__hasExternalTextures)
          tt.rebindTextures(
            S,
            H.get(S.texture).__webglTexture,
            H.get(S.depthTexture).__webglTexture,
          );
        else if (S.depthBuffer) {
          let Dt = S.depthTexture;
          if (Mt.__boundDepthTexture !== Dt) {
            if (
              Dt !== null &&
              H.has(Dt) &&
              (S.width !== Dt.image.width || S.height !== Dt.image.height)
            )
              throw new Error(
                "WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.",
              );
            tt.setupDepthRenderbuffer(S);
          }
        }
        let Nt = S.texture;
        (Nt.isData3DTexture ||
          Nt.isDataArrayTexture ||
          Nt.isCompressedArrayTexture) &&
          (_t = !0);
        let Ot = H.get(S).__webglFramebuffer;
        (S.isWebGLCubeRenderTarget
          ? (Array.isArray(Ot[F]) ? (O = Ot[F][W]) : (O = Ot[F]), (at = !0))
          : S.samples > 0 && tt.useMultisampledRTT(S) === !1
            ? (O = H.get(S).__webglMultisampledFramebuffer)
            : Array.isArray(Ot)
              ? (O = Ot[W])
              : (O = Ot),
          P.copy(S.viewport),
          V.copy(S.scissor),
          (G = S.scissorTest));
      } else
        (P.copy(vt).multiplyScalar(Z).floor(),
          V.copy(Ut).multiplyScalar(Z).floor(),
          (G = kt));
      if (
        (W !== 0 && (O = Wh),
        z.bindFramebuffer(C.FRAMEBUFFER, O) && X && z.drawBuffers(S, O),
        z.viewport(P),
        z.scissor(V),
        z.setScissorTest(G),
        at)
      ) {
        let Mt = H.get(S.texture);
        C.framebufferTexture2D(
          C.FRAMEBUFFER,
          C.COLOR_ATTACHMENT0,
          C.TEXTURE_CUBE_MAP_POSITIVE_X + F,
          Mt.__webglTexture,
          W,
        );
      } else if (_t) {
        let Mt = F;
        for (let Nt = 0; Nt < S.textures.length; Nt++) {
          let Ot = H.get(S.textures[Nt]);
          C.framebufferTextureLayer(
            C.FRAMEBUFFER,
            C.COLOR_ATTACHMENT0 + Nt,
            Ot.__webglTexture,
            W,
            Mt,
          );
        }
      } else if (S !== null && W !== 0) {
        let Mt = H.get(S.texture);
        C.framebufferTexture2D(
          C.FRAMEBUFFER,
          C.COLOR_ATTACHMENT0,
          C.TEXTURE_2D,
          Mt.__webglTexture,
          W,
        );
      }
      b = -1;
    }),
      (this.readRenderTargetPixels = function (S, F, W, X, O, at, _t, Tt = 0) {
        if (!(S && S.isWebGLRenderTarget)) {
          console.error(
            "THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.",
          );
          return;
        }
        let Mt = H.get(S).__webglFramebuffer;
        if ((S.isWebGLCubeRenderTarget && _t !== void 0 && (Mt = Mt[_t]), Mt)) {
          z.bindFramebuffer(C.FRAMEBUFFER, Mt);
          try {
            let Nt = S.textures[Tt],
              Ot = Nt.format,
              Dt = Nt.type;
            if (!B.textureFormatReadable(Ot)) {
              console.error(
                "THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.",
              );
              return;
            }
            if (!B.textureTypeReadable(Dt)) {
              console.error(
                "THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.",
              );
              return;
            }
            F >= 0 &&
              F <= S.width - X &&
              W >= 0 &&
              W <= S.height - O &&
              (S.textures.length > 1 && C.readBuffer(C.COLOR_ATTACHMENT0 + Tt),
              C.readPixels(F, W, X, O, Pt.convert(Ot), Pt.convert(Dt), at));
          } finally {
            let Nt = U !== null ? H.get(U).__webglFramebuffer : null;
            z.bindFramebuffer(C.FRAMEBUFFER, Nt);
          }
        }
      }),
      (this.readRenderTargetPixelsAsync = async function (
        S,
        F,
        W,
        X,
        O,
        at,
        _t,
        Tt = 0,
      ) {
        if (!(S && S.isWebGLRenderTarget))
          throw new Error(
            "THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.",
          );
        let Mt = H.get(S).__webglFramebuffer;
        if ((S.isWebGLCubeRenderTarget && _t !== void 0 && (Mt = Mt[_t]), Mt))
          if (F >= 0 && F <= S.width - X && W >= 0 && W <= S.height - O) {
            z.bindFramebuffer(C.FRAMEBUFFER, Mt);
            let Nt = S.textures[Tt],
              Ot = Nt.format,
              Dt = Nt.type;
            if (!B.textureFormatReadable(Ot))
              throw new Error(
                "THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.",
              );
            if (!B.textureTypeReadable(Dt))
              throw new Error(
                "THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.",
              );
            let Xt = C.createBuffer();
            (C.bindBuffer(C.PIXEL_PACK_BUFFER, Xt),
              C.bufferData(C.PIXEL_PACK_BUFFER, at.byteLength, C.STREAM_READ),
              S.textures.length > 1 && C.readBuffer(C.COLOR_ATTACHMENT0 + Tt),
              C.readPixels(F, W, X, O, Pt.convert(Ot), Pt.convert(Dt), 0));
            let te = U !== null ? H.get(U).__webglFramebuffer : null;
            z.bindFramebuffer(C.FRAMEBUFFER, te);
            let he = C.fenceSync(C.SYNC_GPU_COMMANDS_COMPLETE, 0);
            return (
              C.flush(),
              await qc(C, he, 4),
              C.bindBuffer(C.PIXEL_PACK_BUFFER, Xt),
              C.getBufferSubData(C.PIXEL_PACK_BUFFER, 0, at),
              C.deleteBuffer(Xt),
              C.deleteSync(he),
              at
            );
          } else
            throw new Error(
              "THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.",
            );
      }),
      (this.copyFramebufferToTexture = function (S, F = null, W = 0) {
        let X = Math.pow(2, -W),
          O = Math.floor(S.image.width * X),
          at = Math.floor(S.image.height * X),
          _t = F !== null ? F.x : 0,
          Tt = F !== null ? F.y : 0;
        (tt.setTexture2D(S, 0),
          C.copyTexSubImage2D(C.TEXTURE_2D, W, 0, 0, _t, Tt, O, at),
          z.unbindTexture());
      }));
    let Xh = C.createFramebuffer(),
      qh = C.createFramebuffer();
    ((this.copyTextureToTexture = function (
      S,
      F,
      W = null,
      X = null,
      O = 0,
      at = null,
    ) {
      at === null &&
        (O !== 0
          ? (Li(
              "WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels.",
            ),
            (at = O),
            (O = 0))
          : (at = 0));
      let _t,
        Tt,
        Mt,
        Nt,
        Ot,
        Dt,
        Xt,
        te,
        he,
        se = S.isCompressedTexture ? S.mipmaps[at] : S.image;
      if (W !== null)
        ((_t = W.max.x - W.min.x),
          (Tt = W.max.y - W.min.y),
          (Mt = W.isBox3 ? W.max.z - W.min.z : 1),
          (Nt = W.min.x),
          (Ot = W.min.y),
          (Dt = W.isBox3 ? W.min.z : 0));
      else {
        let He = Math.pow(2, -O);
        ((_t = Math.floor(se.width * He)),
          (Tt = Math.floor(se.height * He)),
          S.isDataArrayTexture
            ? (Mt = se.depth)
            : S.isData3DTexture
              ? (Mt = Math.floor(se.depth * He))
              : (Mt = 1),
          (Nt = 0),
          (Ot = 0),
          (Dt = 0));
      }
      X !== null
        ? ((Xt = X.x), (te = X.y), (he = X.z))
        : ((Xt = 0), (te = 0), (he = 0));
      let ne = Pt.convert(F.format),
        Lt = Pt.convert(F.type),
        oe;
      (F.isData3DTexture
        ? (tt.setTexture3D(F, 0), (oe = C.TEXTURE_3D))
        : F.isDataArrayTexture || F.isCompressedArrayTexture
          ? (tt.setTexture2DArray(F, 0), (oe = C.TEXTURE_2D_ARRAY))
          : (tt.setTexture2D(F, 0), (oe = C.TEXTURE_2D)),
        C.pixelStorei(C.UNPACK_FLIP_Y_WEBGL, F.flipY),
        C.pixelStorei(C.UNPACK_PREMULTIPLY_ALPHA_WEBGL, F.premultiplyAlpha),
        C.pixelStorei(C.UNPACK_ALIGNMENT, F.unpackAlignment));
      let $t = C.getParameter(C.UNPACK_ROW_LENGTH),
        Ne = C.getParameter(C.UNPACK_IMAGE_HEIGHT),
        gi = C.getParameter(C.UNPACK_SKIP_PIXELS),
        Fe = C.getParameter(C.UNPACK_SKIP_ROWS),
        ns = C.getParameter(C.UNPACK_SKIP_IMAGES);
      (C.pixelStorei(C.UNPACK_ROW_LENGTH, se.width),
        C.pixelStorei(C.UNPACK_IMAGE_HEIGHT, se.height),
        C.pixelStorei(C.UNPACK_SKIP_PIXELS, Nt),
        C.pixelStorei(C.UNPACK_SKIP_ROWS, Ot),
        C.pixelStorei(C.UNPACK_SKIP_IMAGES, Dt));
      let ae = S.isDataArrayTexture || S.isData3DTexture,
        Ve = F.isDataArrayTexture || F.isData3DTexture;
      if (S.isDepthTexture) {
        let He = H.get(S),
          Te = H.get(F),
          Ce = H.get(He.__renderTarget),
          ta = H.get(Te.__renderTarget);
        (z.bindFramebuffer(C.READ_FRAMEBUFFER, Ce.__webglFramebuffer),
          z.bindFramebuffer(C.DRAW_FRAMEBUFFER, ta.__webglFramebuffer));
        for (let Xn = 0; Xn < Mt; Xn++)
          (ae &&
            (C.framebufferTextureLayer(
              C.READ_FRAMEBUFFER,
              C.COLOR_ATTACHMENT0,
              H.get(S).__webglTexture,
              O,
              Dt + Xn,
            ),
            C.framebufferTextureLayer(
              C.DRAW_FRAMEBUFFER,
              C.COLOR_ATTACHMENT0,
              H.get(F).__webglTexture,
              at,
              he + Xn,
            )),
            C.blitFramebuffer(
              Nt,
              Ot,
              _t,
              Tt,
              Xt,
              te,
              _t,
              Tt,
              C.DEPTH_BUFFER_BIT,
              C.NEAREST,
            ));
        (z.bindFramebuffer(C.READ_FRAMEBUFFER, null),
          z.bindFramebuffer(C.DRAW_FRAMEBUFFER, null));
      } else if (O !== 0 || S.isRenderTargetTexture || H.has(S)) {
        let He = H.get(S),
          Te = H.get(F);
        (z.bindFramebuffer(C.READ_FRAMEBUFFER, Xh),
          z.bindFramebuffer(C.DRAW_FRAMEBUFFER, qh));
        for (let Ce = 0; Ce < Mt; Ce++)
          (ae
            ? C.framebufferTextureLayer(
                C.READ_FRAMEBUFFER,
                C.COLOR_ATTACHMENT0,
                He.__webglTexture,
                O,
                Dt + Ce,
              )
            : C.framebufferTexture2D(
                C.READ_FRAMEBUFFER,
                C.COLOR_ATTACHMENT0,
                C.TEXTURE_2D,
                He.__webglTexture,
                O,
              ),
            Ve
              ? C.framebufferTextureLayer(
                  C.DRAW_FRAMEBUFFER,
                  C.COLOR_ATTACHMENT0,
                  Te.__webglTexture,
                  at,
                  he + Ce,
                )
              : C.framebufferTexture2D(
                  C.DRAW_FRAMEBUFFER,
                  C.COLOR_ATTACHMENT0,
                  C.TEXTURE_2D,
                  Te.__webglTexture,
                  at,
                ),
            O !== 0
              ? C.blitFramebuffer(
                  Nt,
                  Ot,
                  _t,
                  Tt,
                  Xt,
                  te,
                  _t,
                  Tt,
                  C.COLOR_BUFFER_BIT,
                  C.NEAREST,
                )
              : Ve
                ? C.copyTexSubImage3D(oe, at, Xt, te, he + Ce, Nt, Ot, _t, Tt)
                : C.copyTexSubImage2D(oe, at, Xt, te, Nt, Ot, _t, Tt));
        (z.bindFramebuffer(C.READ_FRAMEBUFFER, null),
          z.bindFramebuffer(C.DRAW_FRAMEBUFFER, null));
      } else
        Ve
          ? S.isDataTexture || S.isData3DTexture
            ? C.texSubImage3D(oe, at, Xt, te, he, _t, Tt, Mt, ne, Lt, se.data)
            : F.isCompressedArrayTexture
              ? C.compressedTexSubImage3D(
                  oe,
                  at,
                  Xt,
                  te,
                  he,
                  _t,
                  Tt,
                  Mt,
                  ne,
                  se.data,
                )
              : C.texSubImage3D(oe, at, Xt, te, he, _t, Tt, Mt, ne, Lt, se)
          : S.isDataTexture
            ? C.texSubImage2D(C.TEXTURE_2D, at, Xt, te, _t, Tt, ne, Lt, se.data)
            : S.isCompressedTexture
              ? C.compressedTexSubImage2D(
                  C.TEXTURE_2D,
                  at,
                  Xt,
                  te,
                  se.width,
                  se.height,
                  ne,
                  se.data,
                )
              : C.texSubImage2D(C.TEXTURE_2D, at, Xt, te, _t, Tt, ne, Lt, se);
      (C.pixelStorei(C.UNPACK_ROW_LENGTH, $t),
        C.pixelStorei(C.UNPACK_IMAGE_HEIGHT, Ne),
        C.pixelStorei(C.UNPACK_SKIP_PIXELS, gi),
        C.pixelStorei(C.UNPACK_SKIP_ROWS, Fe),
        C.pixelStorei(C.UNPACK_SKIP_IMAGES, ns),
        at === 0 && F.generateMipmaps && C.generateMipmap(oe),
        z.unbindTexture());
    }),
      (this.initRenderTarget = function (S) {
        H.get(S).__webglFramebuffer === void 0 && tt.setupRenderTarget(S);
      }),
      (this.initTexture = function (S) {
        (S.isCubeTexture
          ? tt.setTextureCube(S, 0)
          : S.isData3DTexture
            ? tt.setTexture3D(S, 0)
            : S.isDataArrayTexture || S.isCompressedArrayTexture
              ? tt.setTexture2DArray(S, 0)
              : tt.setTexture2D(S, 0),
          z.unbindTexture());
      }),
      (this.resetState = function () {
        ((R = 0), (I = 0), (U = null), z.reset(), gt.reset());
      }),
      typeof __THREE_DEVTOOLS__ < "u" &&
        __THREE_DEVTOOLS__.dispatchEvent(
          new CustomEvent("observe", { detail: this }),
        ));
  }
  get coordinateSystem() {
    return je;
  }
  get outputColorSpace() {
    return this._outputColorSpace;
  }
  set outputColorSpace(t) {
    this._outputColorSpace = t;
    let e = this.getContext();
    ((e.drawingBufferColorSpace = Jt._getDrawingBufferColorSpace(t)),
      (e.unpackColorSpace = Jt._getUnpackColorSpace()));
  }
};
var Ch = { type: "change" },
  wl = { type: "start" },
  Ph = { type: "end" },
  Yo = new Fi(),
  Ih = new We(),
  Zg = Math.cos(70 * il.DEG2RAD),
  _e = new D(),
  Ue = 2 * Math.PI,
  ee = {
    NONE: -1,
    ROTATE: 0,
    DOLLY: 1,
    PAN: 2,
    TOUCH_ROTATE: 3,
    TOUCH_PAN: 4,
    TOUCH_DOLLY_PAN: 5,
    TOUCH_DOLLY_ROTATE: 6,
  },
  Tl = 1e-6,
  Zo = class extends Vs {
    constructor(t, e = null) {
      (super(t, e),
        (this.state = ee.NONE),
        (this.target = new D()),
        (this.cursor = new D()),
        (this.minDistance = 0),
        (this.maxDistance = 1 / 0),
        (this.minZoom = 0),
        (this.maxZoom = 1 / 0),
        (this.minTargetRadius = 0),
        (this.maxTargetRadius = 1 / 0),
        (this.minPolarAngle = 0),
        (this.maxPolarAngle = Math.PI),
        (this.minAzimuthAngle = -1 / 0),
        (this.maxAzimuthAngle = 1 / 0),
        (this.enableDamping = !1),
        (this.dampingFactor = 0.05),
        (this.enableZoom = !0),
        (this.zoomSpeed = 1),
        (this.enableRotate = !0),
        (this.rotateSpeed = 1),
        (this.keyRotateSpeed = 1),
        (this.enablePan = !0),
        (this.panSpeed = 1),
        (this.screenSpacePanning = !0),
        (this.keyPanSpeed = 7),
        (this.zoomToCursor = !1),
        (this.autoRotate = !1),
        (this.autoRotateSpeed = 2),
        (this.keys = {
          LEFT: "ArrowLeft",
          UP: "ArrowUp",
          RIGHT: "ArrowRight",
          BOTTOM: "ArrowDown",
        }),
        (this.mouseButtons = {
          LEFT: kn.ROTATE,
          MIDDLE: kn.DOLLY,
          RIGHT: kn.PAN,
        }),
        (this.touches = { ONE: Vn.ROTATE, TWO: Vn.DOLLY_PAN }),
        (this.target0 = this.target.clone()),
        (this.position0 = this.object.position.clone()),
        (this.zoom0 = this.object.zoom),
        (this._domElementKeyEvents = null),
        (this._lastPosition = new D()),
        (this._lastQuaternion = new qe()),
        (this._lastTargetPosition = new D()),
        (this._quat = new qe().setFromUnitVectors(t.up, new D(0, 1, 0))),
        (this._quatInverse = this._quat.clone().invert()),
        (this._spherical = new zn()),
        (this._sphericalDelta = new zn()),
        (this._scale = 1),
        (this._panOffset = new D()),
        (this._rotateStart = new lt()),
        (this._rotateEnd = new lt()),
        (this._rotateDelta = new lt()),
        (this._panStart = new lt()),
        (this._panEnd = new lt()),
        (this._panDelta = new lt()),
        (this._dollyStart = new lt()),
        (this._dollyEnd = new lt()),
        (this._dollyDelta = new lt()),
        (this._dollyDirection = new D()),
        (this._mouse = new lt()),
        (this._performCursorZoom = !1),
        (this._pointers = []),
        (this._pointerPositions = {}),
        (this._controlActive = !1),
        (this._onPointerMove = $g.bind(this)),
        (this._onPointerDown = Jg.bind(this)),
        (this._onPointerUp = Kg.bind(this)),
        (this._onContextMenu = s0.bind(this)),
        (this._onMouseWheel = t0.bind(this)),
        (this._onKeyDown = e0.bind(this)),
        (this._onTouchStart = n0.bind(this)),
        (this._onTouchMove = i0.bind(this)),
        (this._onMouseDown = jg.bind(this)),
        (this._onMouseMove = Qg.bind(this)),
        (this._interceptControlDown = r0.bind(this)),
        (this._interceptControlUp = o0.bind(this)),
        this.domElement !== null && this.connect(this.domElement),
        this.update());
    }
    connect(t) {
      (super.connect(t),
        this.domElement.addEventListener("pointerdown", this._onPointerDown),
        this.domElement.addEventListener("pointercancel", this._onPointerUp),
        this.domElement.addEventListener("contextmenu", this._onContextMenu),
        this.domElement.addEventListener("wheel", this._onMouseWheel, {
          passive: !1,
        }),
        this.domElement
          .getRootNode()
          .addEventListener("keydown", this._interceptControlDown, {
            passive: !0,
            capture: !0,
          }),
        (this.domElement.style.touchAction = "none"));
    }
    disconnect() {
      (this.domElement.removeEventListener("pointerdown", this._onPointerDown),
        this.domElement.removeEventListener("pointermove", this._onPointerMove),
        this.domElement.removeEventListener("pointerup", this._onPointerUp),
        this.domElement.removeEventListener("pointercancel", this._onPointerUp),
        this.domElement.removeEventListener("wheel", this._onMouseWheel),
        this.domElement.removeEventListener("contextmenu", this._onContextMenu),
        this.stopListenToKeyEvents(),
        this.domElement
          .getRootNode()
          .removeEventListener("keydown", this._interceptControlDown, {
            capture: !0,
          }),
        (this.domElement.style.touchAction = "auto"));
    }
    dispose() {
      this.disconnect();
    }
    getPolarAngle() {
      return this._spherical.phi;
    }
    getAzimuthalAngle() {
      return this._spherical.theta;
    }
    getDistance() {
      return this.object.position.distanceTo(this.target);
    }
    listenToKeyEvents(t) {
      (t.addEventListener("keydown", this._onKeyDown),
        (this._domElementKeyEvents = t));
    }
    stopListenToKeyEvents() {
      this._domElementKeyEvents !== null &&
        (this._domElementKeyEvents.removeEventListener(
          "keydown",
          this._onKeyDown,
        ),
        (this._domElementKeyEvents = null));
    }
    saveState() {
      (this.target0.copy(this.target),
        this.position0.copy(this.object.position),
        (this.zoom0 = this.object.zoom));
    }
    reset() {
      (this.target.copy(this.target0),
        this.object.position.copy(this.position0),
        (this.object.zoom = this.zoom0),
        this.object.updateProjectionMatrix(),
        this.dispatchEvent(Ch),
        this.update(),
        (this.state = ee.NONE));
    }
    update(t = null) {
      let e = this.object.position;
      (_e.copy(e).sub(this.target),
        _e.applyQuaternion(this._quat),
        this._spherical.setFromVector3(_e),
        this.autoRotate &&
          this.state === ee.NONE &&
          this._rotateLeft(this._getAutoRotationAngle(t)),
        this.enableDamping
          ? ((this._spherical.theta +=
              this._sphericalDelta.theta * this.dampingFactor),
            (this._spherical.phi +=
              this._sphericalDelta.phi * this.dampingFactor))
          : ((this._spherical.theta += this._sphericalDelta.theta),
            (this._spherical.phi += this._sphericalDelta.phi)));
      let n = this.minAzimuthAngle,
        s = this.maxAzimuthAngle;
      (isFinite(n) &&
        isFinite(s) &&
        (n < -Math.PI ? (n += Ue) : n > Math.PI && (n -= Ue),
        s < -Math.PI ? (s += Ue) : s > Math.PI && (s -= Ue),
        n <= s
          ? (this._spherical.theta = Math.max(
              n,
              Math.min(s, this._spherical.theta),
            ))
          : (this._spherical.theta =
              this._spherical.theta > (n + s) / 2
                ? Math.max(n, this._spherical.theta)
                : Math.min(s, this._spherical.theta))),
        (this._spherical.phi = Math.max(
          this.minPolarAngle,
          Math.min(this.maxPolarAngle, this._spherical.phi),
        )),
        this._spherical.makeSafe(),
        this.enableDamping === !0
          ? this.target.addScaledVector(this._panOffset, this.dampingFactor)
          : this.target.add(this._panOffset),
        this.target.sub(this.cursor),
        this.target.clampLength(this.minTargetRadius, this.maxTargetRadius),
        this.target.add(this.cursor));
      let r = !1;
      if (
        (this.zoomToCursor && this._performCursorZoom) ||
        this.object.isOrthographicCamera
      )
        this._spherical.radius = this._clampDistance(this._spherical.radius);
      else {
        let o = this._spherical.radius;
        ((this._spherical.radius = this._clampDistance(
          this._spherical.radius * this._scale,
        )),
          (r = o != this._spherical.radius));
      }
      if (
        (_e.setFromSpherical(this._spherical),
        _e.applyQuaternion(this._quatInverse),
        e.copy(this.target).add(_e),
        this.object.lookAt(this.target),
        this.enableDamping === !0
          ? ((this._sphericalDelta.theta *= 1 - this.dampingFactor),
            (this._sphericalDelta.phi *= 1 - this.dampingFactor),
            this._panOffset.multiplyScalar(1 - this.dampingFactor))
          : (this._sphericalDelta.set(0, 0, 0), this._panOffset.set(0, 0, 0)),
        this.zoomToCursor && this._performCursorZoom)
      ) {
        let o = null;
        if (this.object.isPerspectiveCamera) {
          let a = _e.length();
          o = this._clampDistance(a * this._scale);
          let c = a - o;
          (this.object.position.addScaledVector(this._dollyDirection, c),
            this.object.updateMatrixWorld(),
            (r = !!c));
        } else if (this.object.isOrthographicCamera) {
          let a = new D(this._mouse.x, this._mouse.y, 0);
          a.unproject(this.object);
          let c = this.object.zoom;
          ((this.object.zoom = Math.max(
            this.minZoom,
            Math.min(this.maxZoom, this.object.zoom / this._scale),
          )),
            this.object.updateProjectionMatrix(),
            (r = c !== this.object.zoom));
          let l = new D(this._mouse.x, this._mouse.y, 0);
          (l.unproject(this.object),
            this.object.position.sub(l).add(a),
            this.object.updateMatrixWorld(),
            (o = _e.length()));
        } else
          (console.warn(
            "WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled.",
          ),
            (this.zoomToCursor = !1));
        o !== null &&
          (this.screenSpacePanning
            ? this.target
                .set(0, 0, -1)
                .transformDirection(this.object.matrix)
                .multiplyScalar(o)
                .add(this.object.position)
            : (Yo.origin.copy(this.object.position),
              Yo.direction.set(0, 0, -1).transformDirection(this.object.matrix),
              Math.abs(this.object.up.dot(Yo.direction)) < Zg
                ? this.object.lookAt(this.target)
                : (Ih.setFromNormalAndCoplanarPoint(
                    this.object.up,
                    this.target,
                  ),
                  Yo.intersectPlane(Ih, this.target))));
      } else if (this.object.isOrthographicCamera) {
        let o = this.object.zoom;
        ((this.object.zoom = Math.max(
          this.minZoom,
          Math.min(this.maxZoom, this.object.zoom / this._scale),
        )),
          o !== this.object.zoom &&
            (this.object.updateProjectionMatrix(), (r = !0)));
      }
      return (
        (this._scale = 1),
        (this._performCursorZoom = !1),
        r ||
        this._lastPosition.distanceToSquared(this.object.position) > Tl ||
        8 * (1 - this._lastQuaternion.dot(this.object.quaternion)) > Tl ||
        this._lastTargetPosition.distanceToSquared(this.target) > Tl
          ? (this.dispatchEvent(Ch),
            this._lastPosition.copy(this.object.position),
            this._lastQuaternion.copy(this.object.quaternion),
            this._lastTargetPosition.copy(this.target),
            !0)
          : !1
      );
    }
    _getAutoRotationAngle(t) {
      return t !== null
        ? (Ue / 60) * this.autoRotateSpeed * t
        : (Ue / 60 / 60) * this.autoRotateSpeed;
    }
    _getZoomScale(t) {
      let e = Math.abs(t * 0.01);
      return Math.pow(0.95, this.zoomSpeed * e);
    }
    _rotateLeft(t) {
      this._sphericalDelta.theta -= t;
    }
    _rotateUp(t) {
      this._sphericalDelta.phi -= t;
    }
    _panLeft(t, e) {
      (_e.setFromMatrixColumn(e, 0),
        _e.multiplyScalar(-t),
        this._panOffset.add(_e));
    }
    _panUp(t, e) {
      (this.screenSpacePanning === !0
        ? _e.setFromMatrixColumn(e, 1)
        : (_e.setFromMatrixColumn(e, 0), _e.crossVectors(this.object.up, _e)),
        _e.multiplyScalar(t),
        this._panOffset.add(_e));
    }
    _pan(t, e) {
      let n = this.domElement;
      if (this.object.isPerspectiveCamera) {
        let s = this.object.position;
        _e.copy(s).sub(this.target);
        let r = _e.length();
        ((r *= Math.tan(((this.object.fov / 2) * Math.PI) / 180)),
          this._panLeft((2 * t * r) / n.clientHeight, this.object.matrix),
          this._panUp((2 * e * r) / n.clientHeight, this.object.matrix));
      } else
        this.object.isOrthographicCamera
          ? (this._panLeft(
              (t * (this.object.right - this.object.left)) /
                this.object.zoom /
                n.clientWidth,
              this.object.matrix,
            ),
            this._panUp(
              (e * (this.object.top - this.object.bottom)) /
                this.object.zoom /
                n.clientHeight,
              this.object.matrix,
            ))
          : (console.warn(
              "WARNING: OrbitControls.js encountered an unknown camera type - pan disabled.",
            ),
            (this.enablePan = !1));
    }
    _dollyOut(t) {
      this.object.isPerspectiveCamera || this.object.isOrthographicCamera
        ? (this._scale /= t)
        : (console.warn(
            "WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled.",
          ),
          (this.enableZoom = !1));
    }
    _dollyIn(t) {
      this.object.isPerspectiveCamera || this.object.isOrthographicCamera
        ? (this._scale *= t)
        : (console.warn(
            "WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled.",
          ),
          (this.enableZoom = !1));
    }
    _updateZoomParameters(t, e) {
      if (!this.zoomToCursor) return;
      this._performCursorZoom = !0;
      let n = this.domElement.getBoundingClientRect(),
        s = t - n.left,
        r = e - n.top,
        o = n.width,
        a = n.height;
      ((this._mouse.x = (s / o) * 2 - 1),
        (this._mouse.y = -(r / a) * 2 + 1),
        this._dollyDirection
          .set(this._mouse.x, this._mouse.y, 1)
          .unproject(this.object)
          .sub(this.object.position)
          .normalize());
    }
    _clampDistance(t) {
      return Math.max(this.minDistance, Math.min(this.maxDistance, t));
    }
    _handleMouseDownRotate(t) {
      this._rotateStart.set(t.clientX, t.clientY);
    }
    _handleMouseDownDolly(t) {
      (this._updateZoomParameters(t.clientX, t.clientX),
        this._dollyStart.set(t.clientX, t.clientY));
    }
    _handleMouseDownPan(t) {
      this._panStart.set(t.clientX, t.clientY);
    }
    _handleMouseMoveRotate(t) {
      (this._rotateEnd.set(t.clientX, t.clientY),
        this._rotateDelta
          .subVectors(this._rotateEnd, this._rotateStart)
          .multiplyScalar(this.rotateSpeed));
      let e = this.domElement;
      (this._rotateLeft((Ue * this._rotateDelta.x) / e.clientHeight),
        this._rotateUp((Ue * this._rotateDelta.y) / e.clientHeight),
        this._rotateStart.copy(this._rotateEnd),
        this.update());
    }
    _handleMouseMoveDolly(t) {
      (this._dollyEnd.set(t.clientX, t.clientY),
        this._dollyDelta.subVectors(this._dollyEnd, this._dollyStart),
        this._dollyDelta.y > 0
          ? this._dollyOut(this._getZoomScale(this._dollyDelta.y))
          : this._dollyDelta.y < 0 &&
            this._dollyIn(this._getZoomScale(this._dollyDelta.y)),
        this._dollyStart.copy(this._dollyEnd),
        this.update());
    }
    _handleMouseMovePan(t) {
      (this._panEnd.set(t.clientX, t.clientY),
        this._panDelta
          .subVectors(this._panEnd, this._panStart)
          .multiplyScalar(this.panSpeed),
        this._pan(this._panDelta.x, this._panDelta.y),
        this._panStart.copy(this._panEnd),
        this.update());
    }
    _handleMouseWheel(t) {
      (this._updateZoomParameters(t.clientX, t.clientY),
        t.deltaY < 0
          ? this._dollyIn(this._getZoomScale(t.deltaY))
          : t.deltaY > 0 && this._dollyOut(this._getZoomScale(t.deltaY)),
        this.update());
    }
    _handleKeyDown(t) {
      let e = !1;
      switch (t.code) {
        case this.keys.UP:
          (t.ctrlKey || t.metaKey || t.shiftKey
            ? this.enableRotate &&
              this._rotateUp(
                (Ue * this.keyRotateSpeed) / this.domElement.clientHeight,
              )
            : this.enablePan && this._pan(0, this.keyPanSpeed),
            (e = !0));
          break;
        case this.keys.BOTTOM:
          (t.ctrlKey || t.metaKey || t.shiftKey
            ? this.enableRotate &&
              this._rotateUp(
                (-Ue * this.keyRotateSpeed) / this.domElement.clientHeight,
              )
            : this.enablePan && this._pan(0, -this.keyPanSpeed),
            (e = !0));
          break;
        case this.keys.LEFT:
          (t.ctrlKey || t.metaKey || t.shiftKey
            ? this.enableRotate &&
              this._rotateLeft(
                (Ue * this.keyRotateSpeed) / this.domElement.clientHeight,
              )
            : this.enablePan && this._pan(this.keyPanSpeed, 0),
            (e = !0));
          break;
        case this.keys.RIGHT:
          (t.ctrlKey || t.metaKey || t.shiftKey
            ? this.enableRotate &&
              this._rotateLeft(
                (-Ue * this.keyRotateSpeed) / this.domElement.clientHeight,
              )
            : this.enablePan && this._pan(-this.keyPanSpeed, 0),
            (e = !0));
          break;
      }
      e && (t.preventDefault(), this.update());
    }
    _handleTouchStartRotate(t) {
      if (this._pointers.length === 1) this._rotateStart.set(t.pageX, t.pageY);
      else {
        let e = this._getSecondPointerPosition(t),
          n = 0.5 * (t.pageX + e.x),
          s = 0.5 * (t.pageY + e.y);
        this._rotateStart.set(n, s);
      }
    }
    _handleTouchStartPan(t) {
      if (this._pointers.length === 1) this._panStart.set(t.pageX, t.pageY);
      else {
        let e = this._getSecondPointerPosition(t),
          n = 0.5 * (t.pageX + e.x),
          s = 0.5 * (t.pageY + e.y);
        this._panStart.set(n, s);
      }
    }
    _handleTouchStartDolly(t) {
      let e = this._getSecondPointerPosition(t),
        n = t.pageX - e.x,
        s = t.pageY - e.y,
        r = Math.sqrt(n * n + s * s);
      this._dollyStart.set(0, r);
    }
    _handleTouchStartDollyPan(t) {
      (this.enableZoom && this._handleTouchStartDolly(t),
        this.enablePan && this._handleTouchStartPan(t));
    }
    _handleTouchStartDollyRotate(t) {
      (this.enableZoom && this._handleTouchStartDolly(t),
        this.enableRotate && this._handleTouchStartRotate(t));
    }
    _handleTouchMoveRotate(t) {
      if (this._pointers.length == 1) this._rotateEnd.set(t.pageX, t.pageY);
      else {
        let n = this._getSecondPointerPosition(t),
          s = 0.5 * (t.pageX + n.x),
          r = 0.5 * (t.pageY + n.y);
        this._rotateEnd.set(s, r);
      }
      this._rotateDelta
        .subVectors(this._rotateEnd, this._rotateStart)
        .multiplyScalar(this.rotateSpeed);
      let e = this.domElement;
      (this._rotateLeft((Ue * this._rotateDelta.x) / e.clientHeight),
        this._rotateUp((Ue * this._rotateDelta.y) / e.clientHeight),
        this._rotateStart.copy(this._rotateEnd));
    }
    _handleTouchMovePan(t) {
      if (this._pointers.length === 1) this._panEnd.set(t.pageX, t.pageY);
      else {
        let e = this._getSecondPointerPosition(t),
          n = 0.5 * (t.pageX + e.x),
          s = 0.5 * (t.pageY + e.y);
        this._panEnd.set(n, s);
      }
      (this._panDelta
        .subVectors(this._panEnd, this._panStart)
        .multiplyScalar(this.panSpeed),
        this._pan(this._panDelta.x, this._panDelta.y),
        this._panStart.copy(this._panEnd));
    }
    _handleTouchMoveDolly(t) {
      let e = this._getSecondPointerPosition(t),
        n = t.pageX - e.x,
        s = t.pageY - e.y,
        r = Math.sqrt(n * n + s * s);
      (this._dollyEnd.set(0, r),
        this._dollyDelta.set(
          0,
          Math.pow(this._dollyEnd.y / this._dollyStart.y, this.zoomSpeed),
        ),
        this._dollyOut(this._dollyDelta.y),
        this._dollyStart.copy(this._dollyEnd));
      let o = (t.pageX + e.x) * 0.5,
        a = (t.pageY + e.y) * 0.5;
      this._updateZoomParameters(o, a);
    }
    _handleTouchMoveDollyPan(t) {
      (this.enableZoom && this._handleTouchMoveDolly(t),
        this.enablePan && this._handleTouchMovePan(t));
    }
    _handleTouchMoveDollyRotate(t) {
      (this.enableZoom && this._handleTouchMoveDolly(t),
        this.enableRotate && this._handleTouchMoveRotate(t));
    }
    _addPointer(t) {
      this._pointers.push(t.pointerId);
    }
    _removePointer(t) {
      delete this._pointerPositions[t.pointerId];
      for (let e = 0; e < this._pointers.length; e++)
        if (this._pointers[e] == t.pointerId) {
          this._pointers.splice(e, 1);
          return;
        }
    }
    _isTrackingPointer(t) {
      for (let e = 0; e < this._pointers.length; e++)
        if (this._pointers[e] == t.pointerId) return !0;
      return !1;
    }
    _trackPointer(t) {
      let e = this._pointerPositions[t.pointerId];
      (e === void 0 &&
        ((e = new lt()), (this._pointerPositions[t.pointerId] = e)),
        e.set(t.pageX, t.pageY));
    }
    _getSecondPointerPosition(t) {
      let e =
        t.pointerId === this._pointers[0]
          ? this._pointers[1]
          : this._pointers[0];
      return this._pointerPositions[e];
    }
    _customWheelEvent(t) {
      let e = t.deltaMode,
        n = { clientX: t.clientX, clientY: t.clientY, deltaY: t.deltaY };
      switch (e) {
        case 1:
          n.deltaY *= 16;
          break;
        case 2:
          n.deltaY *= 100;
          break;
      }
      return (t.ctrlKey && !this._controlActive && (n.deltaY *= 10), n);
    }
  };
function Jg(i) {
  this.enabled !== !1 &&
    (this._pointers.length === 0 &&
      (this.domElement.setPointerCapture(i.pointerId),
      this.domElement.addEventListener("pointermove", this._onPointerMove),
      this.domElement.addEventListener("pointerup", this._onPointerUp)),
    !this._isTrackingPointer(i) &&
      (this._addPointer(i),
      i.pointerType === "touch"
        ? this._onTouchStart(i)
        : this._onMouseDown(i)));
}
function $g(i) {
  this.enabled !== !1 &&
    (i.pointerType === "touch" ? this._onTouchMove(i) : this._onMouseMove(i));
}
function Kg(i) {
  switch ((this._removePointer(i), this._pointers.length)) {
    case 0:
      (this.domElement.releasePointerCapture(i.pointerId),
        this.domElement.removeEventListener("pointermove", this._onPointerMove),
        this.domElement.removeEventListener("pointerup", this._onPointerUp),
        this.dispatchEvent(Ph),
        (this.state = ee.NONE));
      break;
    case 1:
      let t = this._pointers[0],
        e = this._pointerPositions[t];
      this._onTouchStart({ pointerId: t, pageX: e.x, pageY: e.y });
      break;
  }
}
function jg(i) {
  let t;
  switch (i.button) {
    case 0:
      t = this.mouseButtons.LEFT;
      break;
    case 1:
      t = this.mouseButtons.MIDDLE;
      break;
    case 2:
      t = this.mouseButtons.RIGHT;
      break;
    default:
      t = -1;
  }
  switch (t) {
    case kn.DOLLY:
      if (this.enableZoom === !1) return;
      (this._handleMouseDownDolly(i), (this.state = ee.DOLLY));
      break;
    case kn.ROTATE:
      if (i.ctrlKey || i.metaKey || i.shiftKey) {
        if (this.enablePan === !1) return;
        (this._handleMouseDownPan(i), (this.state = ee.PAN));
      } else {
        if (this.enableRotate === !1) return;
        (this._handleMouseDownRotate(i), (this.state = ee.ROTATE));
      }
      break;
    case kn.PAN:
      if (i.ctrlKey || i.metaKey || i.shiftKey) {
        if (this.enableRotate === !1) return;
        (this._handleMouseDownRotate(i), (this.state = ee.ROTATE));
      } else {
        if (this.enablePan === !1) return;
        (this._handleMouseDownPan(i), (this.state = ee.PAN));
      }
      break;
    default:
      this.state = ee.NONE;
  }
  this.state !== ee.NONE && this.dispatchEvent(wl);
}
function Qg(i) {
  switch (this.state) {
    case ee.ROTATE:
      if (this.enableRotate === !1) return;
      this._handleMouseMoveRotate(i);
      break;
    case ee.DOLLY:
      if (this.enableZoom === !1) return;
      this._handleMouseMoveDolly(i);
      break;
    case ee.PAN:
      if (this.enablePan === !1) return;
      this._handleMouseMovePan(i);
      break;
  }
}
function t0(i) {
  this.enabled === !1 ||
    this.enableZoom === !1 ||
    this.state !== ee.NONE ||
    (i.preventDefault(),
    this.dispatchEvent(wl),
    this._handleMouseWheel(this._customWheelEvent(i)),
    this.dispatchEvent(Ph));
}
function e0(i) {
  this.enabled !== !1 && this._handleKeyDown(i);
}
function n0(i) {
  switch ((this._trackPointer(i), this._pointers.length)) {
    case 1:
      switch (this.touches.ONE) {
        case Vn.ROTATE:
          if (this.enableRotate === !1) return;
          (this._handleTouchStartRotate(i), (this.state = ee.TOUCH_ROTATE));
          break;
        case Vn.PAN:
          if (this.enablePan === !1) return;
          (this._handleTouchStartPan(i), (this.state = ee.TOUCH_PAN));
          break;
        default:
          this.state = ee.NONE;
      }
      break;
    case 2:
      switch (this.touches.TWO) {
        case Vn.DOLLY_PAN:
          if (this.enableZoom === !1 && this.enablePan === !1) return;
          (this._handleTouchStartDollyPan(i),
            (this.state = ee.TOUCH_DOLLY_PAN));
          break;
        case Vn.DOLLY_ROTATE:
          if (this.enableZoom === !1 && this.enableRotate === !1) return;
          (this._handleTouchStartDollyRotate(i),
            (this.state = ee.TOUCH_DOLLY_ROTATE));
          break;
        default:
          this.state = ee.NONE;
      }
      break;
    default:
      this.state = ee.NONE;
  }
  this.state !== ee.NONE && this.dispatchEvent(wl);
}
function i0(i) {
  switch ((this._trackPointer(i), this.state)) {
    case ee.TOUCH_ROTATE:
      if (this.enableRotate === !1) return;
      (this._handleTouchMoveRotate(i), this.update());
      break;
    case ee.TOUCH_PAN:
      if (this.enablePan === !1) return;
      (this._handleTouchMovePan(i), this.update());
      break;
    case ee.TOUCH_DOLLY_PAN:
      if (this.enableZoom === !1 && this.enablePan === !1) return;
      (this._handleTouchMoveDollyPan(i), this.update());
      break;
    case ee.TOUCH_DOLLY_ROTATE:
      if (this.enableZoom === !1 && this.enableRotate === !1) return;
      (this._handleTouchMoveDollyRotate(i), this.update());
      break;
    default:
      this.state = ee.NONE;
  }
}
function s0(i) {
  this.enabled !== !1 && i.preventDefault();
}
function r0(i) {
  i.key === "Control" &&
    ((this._controlActive = !0),
    this.domElement
      .getRootNode()
      .addEventListener("keyup", this._interceptControlUp, {
        passive: !0,
        capture: !0,
      }));
}
function o0(i) {
  i.key === "Control" &&
    ((this._controlActive = !1),
    this.domElement
      .getRootNode()
      .removeEventListener("keyup", this._interceptControlUp, {
        passive: !0,
        capture: !0,
      }));
}
var Js = new D();
function Ze(i, t, e, n, s, r) {
  let o = (2 * Math.PI * s) / 4,
    a = Math.max(r - 2 * s, 0),
    c = Math.PI / 4;
  (Js.copy(t), (Js[n] = 0), Js.normalize());
  let l = (0.5 * o) / (o + a),
    h = 1 - Js.angleTo(i) / c;
  return Math.sign(Js[e]) === 1 ? h * l : a / (o + a) + l + l * (1 - h);
}
var Jo = class i extends Fn {
  constructor(t = 1, e = 1, n = 1, s = 2, r = 0.1) {
    let o = s * 2 + 1;
    if (
      ((r = Math.min(t / 2, e / 2, n / 2, r)),
      super(1, 1, 1, o, o, o),
      (this.type = "RoundedBoxGeometry"),
      (this.parameters = {
        width: t,
        height: e,
        depth: n,
        segments: s,
        radius: r,
      }),
      o === 1)
    )
      return;
    let a = this.toNonIndexed();
    ((this.index = null),
      (this.attributes.position = a.attributes.position),
      (this.attributes.normal = a.attributes.normal),
      (this.attributes.uv = a.attributes.uv));
    let c = new D(),
      l = new D(),
      h = new D(t, e, n).divideScalar(2).subScalar(r),
      u = this.attributes.position.array,
      d = this.attributes.normal.array,
      f = this.attributes.uv.array,
      g = u.length / 6,
      y = new D(),
      m = 0.5 / o;
    for (let p = 0, A = 0; p < u.length; p += 3, A += 2)
      switch (
        (c.fromArray(u, p),
        l.copy(c),
        (l.x -= Math.sign(l.x) * m),
        (l.y -= Math.sign(l.y) * m),
        (l.z -= Math.sign(l.z) * m),
        l.normalize(),
        (u[p + 0] = h.x * Math.sign(c.x) + l.x * r),
        (u[p + 1] = h.y * Math.sign(c.y) + l.y * r),
        (u[p + 2] = h.z * Math.sign(c.z) + l.z * r),
        (d[p + 0] = l.x),
        (d[p + 1] = l.y),
        (d[p + 2] = l.z),
        Math.floor(p / g))
      ) {
        case 0:
          (y.set(1, 0, 0),
            (f[A + 0] = Ze(y, l, "z", "y", r, n)),
            (f[A + 1] = 1 - Ze(y, l, "y", "z", r, e)));
          break;
        case 1:
          (y.set(-1, 0, 0),
            (f[A + 0] = 1 - Ze(y, l, "z", "y", r, n)),
            (f[A + 1] = 1 - Ze(y, l, "y", "z", r, e)));
          break;
        case 2:
          (y.set(0, 1, 0),
            (f[A + 0] = 1 - Ze(y, l, "x", "z", r, t)),
            (f[A + 1] = Ze(y, l, "z", "x", r, n)));
          break;
        case 3:
          (y.set(0, -1, 0),
            (f[A + 0] = 1 - Ze(y, l, "x", "z", r, t)),
            (f[A + 1] = 1 - Ze(y, l, "z", "x", r, n)));
          break;
        case 4:
          (y.set(0, 0, 1),
            (f[A + 0] = 1 - Ze(y, l, "x", "y", r, t)),
            (f[A + 1] = 1 - Ze(y, l, "y", "x", r, e)));
          break;
        case 5:
          (y.set(0, 0, -1),
            (f[A + 0] = Ze(y, l, "x", "y", r, t)),
            (f[A + 1] = 1 - Ze(y, l, "y", "x", r, e)));
          break;
      }
  }
  static fromJSON(t) {
    return new i(t.width, t.height, t.depth, t.segments, t.radius);
  }
};
function Lh(i, t = !1) {
  let e = i[0].index !== null,
    n = new Set(Object.keys(i[0].attributes)),
    s = new Set(Object.keys(i[0].morphAttributes)),
    r = {},
    o = {},
    a = i[0].morphTargetsRelative,
    c = new Le(),
    l = 0;
  for (let h = 0; h < i.length; ++h) {
    let u = i[h],
      d = 0;
    if (e !== (u.index !== null))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
            h +
            ". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.",
        ),
        null
      );
    for (let f in u.attributes) {
      if (!n.has(f))
        return (
          console.error(
            "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
              h +
              '. All geometries must have compatible attributes; make sure "' +
              f +
              '" attribute exists among all geometries, or in none of them.',
          ),
          null
        );
      (r[f] === void 0 && (r[f] = []), r[f].push(u.attributes[f]), d++);
    }
    if (d !== n.size)
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
            h +
            ". Make sure all geometries have the same number of attributes.",
        ),
        null
      );
    if (a !== u.morphTargetsRelative)
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
            h +
            ". .morphTargetsRelative must be consistent throughout all geometries.",
        ),
        null
      );
    for (let f in u.morphAttributes) {
      if (!s.has(f))
        return (
          console.error(
            "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
              h +
              ".  .morphAttributes must be consistent throughout all geometries.",
          ),
          null
        );
      (o[f] === void 0 && (o[f] = []), o[f].push(u.morphAttributes[f]));
    }
    if (t) {
      let f;
      if (e) f = u.index.count;
      else if (u.attributes.position !== void 0)
        f = u.attributes.position.count;
      else
        return (
          console.error(
            "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
              h +
              ". The geometry must have either an index or a position attribute",
          ),
          null
        );
      (c.addGroup(l, f, h), (l += f));
    }
  }
  if (e) {
    let h = 0,
      u = [];
    for (let d = 0; d < i.length; ++d) {
      let f = i[d].index;
      for (let g = 0; g < f.count; ++g) u.push(f.getX(g) + h);
      h += i[d].attributes.position.count;
    }
    c.setIndex(u);
  }
  for (let h in r) {
    let u = Dh(r[h]);
    if (!u)
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " +
            h +
            " attribute.",
        ),
        null
      );
    c.setAttribute(h, u);
  }
  for (let h in o) {
    let u = o[h][0].length;
    if (u === 0) break;
    ((c.morphAttributes = c.morphAttributes || {}),
      (c.morphAttributes[h] = []));
    for (let d = 0; d < u; ++d) {
      let f = [];
      for (let y = 0; y < o[h].length; ++y) f.push(o[h][y][d]);
      let g = Dh(f);
      if (!g)
        return (
          console.error(
            "THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " +
              h +
              " morphAttribute.",
          ),
          null
        );
      c.morphAttributes[h].push(g);
    }
  }
  return c;
}
function Dh(i) {
  let t,
    e,
    n,
    s = -1,
    r = 0;
  for (let l = 0; l < i.length; ++l) {
    let h = i[l];
    if ((t === void 0 && (t = h.array.constructor), t !== h.array.constructor))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.",
        ),
        null
      );
    if ((e === void 0 && (e = h.itemSize), e !== h.itemSize))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.",
        ),
        null
      );
    if ((n === void 0 && (n = h.normalized), n !== h.normalized))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.",
        ),
        null
      );
    if ((s === -1 && (s = h.gpuType), s !== h.gpuType))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.",
        ),
        null
      );
    r += h.count * e;
  }
  let o = new t(r),
    a = new Ae(o, e, n),
    c = 0;
  for (let l = 0; l < i.length; ++l) {
    let h = i[l];
    if (h.isInterleavedBufferAttribute) {
      let u = c / e;
      for (let d = 0, f = h.count; d < f; d++)
        for (let g = 0; g < e; g++) {
          let y = h.getComponent(d, g);
          a.setComponent(d + u, g, y);
        }
    } else o.set(h.array, c);
    c += h.count * e;
  }
  return (s !== void 0 && (a.gpuType = s), a);
}
function Uh(i, t = 1e-4) {
  t = Math.max(t, Number.EPSILON);
  let e = {},
    n = i.getIndex(),
    s = i.getAttribute("position"),
    r = n ? n.count : s.count,
    o = 0,
    a = Object.keys(i.attributes),
    c = {},
    l = {},
    h = [],
    u = ["getX", "getY", "getZ", "getW"],
    d = ["setX", "setY", "setZ", "setW"];
  for (let A = 0, E = a.length; A < E; A++) {
    let x = a[A],
      M = i.attributes[x];
    c[x] = new M.constructor(
      new M.array.constructor(M.count * M.itemSize),
      M.itemSize,
      M.normalized,
    );
    let R = i.morphAttributes[x];
    R &&
      (l[x] || (l[x] = []),
      R.forEach((I, U) => {
        let b = new I.array.constructor(I.count * I.itemSize);
        l[x][U] = new I.constructor(b, I.itemSize, I.normalized);
      }));
  }
  let f = t * 0.5,
    g = Math.log10(1 / t),
    y = Math.pow(10, g),
    m = f * y;
  for (let A = 0; A < r; A++) {
    let E = n ? n.getX(A) : A,
      x = "";
    for (let M = 0, R = a.length; M < R; M++) {
      let I = a[M],
        U = i.getAttribute(I),
        b = U.itemSize;
      for (let v = 0; v < b; v++) x += `${~~(U[u[v]](E) * y + m)},`;
    }
    if (x in e) h.push(e[x]);
    else {
      for (let M = 0, R = a.length; M < R; M++) {
        let I = a[M],
          U = i.getAttribute(I),
          b = i.morphAttributes[I],
          v = U.itemSize,
          P = c[I],
          V = l[I];
        for (let G = 0; G < v; G++) {
          let $ = u[G],
            Y = d[G];
          if ((P[Y](o, U[$](E)), b))
            for (let q = 0, st = b.length; q < st; q++) V[q][Y](o, b[q][$](E));
        }
      }
      ((e[x] = o), h.push(o), o++);
    }
  }
  let p = i.clone();
  for (let A in i.attributes) {
    let E = c[A];
    if (
      (p.setAttribute(
        A,
        new E.constructor(
          E.array.slice(0, o * E.itemSize),
          E.itemSize,
          E.normalized,
        ),
      ),
      A in l)
    )
      for (let x = 0; x < l[A].length; x++) {
        let M = l[A][x];
        p.morphAttributes[A][x] = new M.constructor(
          M.array.slice(0, o * M.itemSize),
          M.itemSize,
          M.normalized,
        );
      }
  }
  return (p.setIndex(h), p);
}
function Nh({ articulated: i = !1 } = {}) {
  let t = new Pe();
  ((t.name = "469 Franklin \u2014 exterior miniature"),
    (t.userData = {
      description:
        "Exterior study from September 7 reference photographs; dimensions and concealed structure approximate.",
    }));
  let e = (T, L = 0.85) => new Os({ color: T, roughness: L }),
    n = e("#a45b43"),
    s = e("#b4674b"),
    r = e("#9c533e"),
    o = e("#454744"),
    a = e("#c8cbc3"),
    c = e("#8e9692"),
    l = e("#854a40"),
    h = e("#7baaaa"),
    u = e("#29342f"),
    d = e("#ded9c6"),
    f = e("#f1e9d7"),
    g = e("#40504f", 0.38),
    y = e("#89918a", 0.4),
    m = e("#35463e"),
    p = e("#d1cfbd"),
    A = e("#77755b"),
    E = [e("#63774e"), e("#7a8d5d"), e("#526c45")];
  function x(T, L, B, z, K, H = "") {
    let tt = new ve(T, L);
    return (
      tt.position.set(B, z, K),
      (tt.castShadow = !0),
      (tt.receiveShadow = !0),
      (tt.name = H),
      t.add(tt),
      tt
    );
  }
  function M(T, L, B, z, K, H, tt, mt = 0.025) {
    return x(
      new Jo(T, L, B, 1, Math.min(mt, T / 4, L / 4, B / 4)),
      tt,
      z,
      K,
      H,
    );
  }
  function R(T, L, B, z, K, H) {
    return x(new As(T, T, L, 24), H, B, z, K);
  }
  function I(T, L, B, z, K) {
    let H = new D(...T),
      tt = new D(...L),
      mt = H.clone().add(tt).multiplyScalar(0.5),
      wt = M(B, H.distanceTo(tt), z, mt.x, mt.y, mt.z, K);
    return (
      wt.quaternion.setFromUnitVectors(new D(0, 1, 0), tt.sub(H).normalize()),
      wt
    );
  }
  function U(T, L, B, z, K, H, tt) {
    let mt = new ni();
    return (
      mt.moveTo(-T / 2, 0),
      mt.lineTo(T / 2, 0),
      mt.lineTo(0, L),
      mt.closePath(),
      x(new Hi(mt, { depth: B, bevelEnabled: !1 }), tt, z, K, H - B / 2)
    );
  }
  function b(T, L, B, z, K, H) {
    let tt = Math.hypot(T / 2, L);
    for (let mt of [-1, 1]) {
      let wt = M(tt, 0.17, B, z + (mt * T) / 4, K + L / 2, H, o, 0.035);
      wt.rotation.z = -mt * Math.atan2(L, T / 2);
      for (let w of [-1, 1])
        I(
          [z, K + L + 0.03, H + (w * B) / 2],
          [z + (mt * T) / 2, K + 0.03, H + (w * B) / 2],
          0.16,
          0.19,
          u,
        );
      for (let w = 1; w < 7; w++) {
        let _ = w / 7;
        M(
          0.035,
          0.035,
          B - 0.12,
          z + ((mt * T) / 2) * _,
          K + L * (1 - _) + 0.1,
          H,
          u,
          0.006,
        );
      }
    }
    M(0.18, 0.16, B + 0.05, z, K + L + 0.04, H, u, 0.06);
  }
  function v(T, L, B, z = 0.86, K = 1.6, H = !1, tt = 0) {
    let mt = new Pe(),
      wt = t.children.length;
    (M(z + 0.18, K + 0.18, 0.14, 0, 0, 0, f),
      M(z, K, 0.08, 0, 0, 0.095, g),
      M(z - 0.1, K * 0.42, 0.025, 0, K * 0.25, 0.145, y, 0.006),
      M(z, 0.055, 0.05, 0, 0, 0.16, f, 0.008),
      M(0.045, K, 0.05, 0, 0, 0.16, f, 0.008),
      M(z + 0.32, 0.13, 0.28, 0, -K / 2 - 0.1, 0.06, d),
      M(z + 0.28, 0.16, 0.18, 0, K / 2 + 0.13, 0, d));
    for (let w of t.children.slice(wt)) mt.add(w);
    ((mt.rotation.y = H ? -Math.PI / 2 : tt),
      mt.position.set(T, L, B),
      (mt.name = "Window"),
      t.add(mt));
  }
  (M(13.3, 0.3, 23, 1.05, 0, -0.85, d, 0.2),
    M(13.05, 0.1, 22.75, 1.05, 0.19, -0.85, p, 0.12),
    M(12.3, 0.14, 1.35, 0.65, 0.31, 9.8, f, 0.05));
  for (let T = -4.6; T < 6; T += 1.4)
    M(0.025, 0.01, 1.3, T, 0.386, 9.8, p, 0.003);
  (M(1.25, 0.06, 6.5, 1.65, 0.32, 6.4, r),
    M(6.2, 5.7, 6.9, -0.35, 3.18, -0.3, n, 0.06),
    M(6.3, 0.25, 7, -0.35, 0.58, -0.3, d),
    U(6.2, 2.25, 6.9, -0.35, 6.03, -0.3, n),
    b(6.85, 2.5, 7.4, -0.35, 5.98, -0.3),
    M(3.1, 5.45, 5.4, 4.29, 3.03, -0.2, r, 0.05));
  let P = new Pe(),
    V = t.children.length;
  (U(5.4, 1.8, 5.85, 0, 5.76, 0, n), b(5.8, 1.98, 6.15, 0, 5.68, 0));
  for (let T of t.children.slice(V)) P.add(T);
  ((P.rotation.y = Math.PI / 2),
    P.position.set(2.9, 0, -0.2),
    t.add(P),
    M(5.1, 3.45, 4.6, -0.75, 2.08, -6.02, s, 0.04),
    U(5.1, 1.15, 4.6, -0.75, 3.8, -6.02, n),
    b(5.65, 1.36, 5, -0.75, 3.73, -6.02));
  let G = e("#d3ccb5");
  (M(5.1, 4.9, 2.5, -0.75, 2.78, -9.65, G, 0.025),
    M(5.34, 0.16, 2.72, -0.75, 5.27, -9.65, s),
    M(4.95, 0.12, 2.35, -0.75, 5.31, -9.65, o),
    v(-3.34, 2.8, -9.64, 1.42, 2.5, !0));
  for (let T = 0; T < 6; T++)
    M(0.045, 2.55, 0.032, -3.54, 2.8, -10.3 + T * 0.26, m, 0.004);
  (M(0.18, 3.6, 0.2, -3.34, 2.9, -10.78, d),
    M(0.18, 3.6, 0.2, -3.34, 2.9, -8.52, d));
  for (let T of [-2.35, -0.35, 1.65]) v(T, 4.68, 3.19, 0.76, 1.8);
  for (let T of [-0.59, -0.11]) {
    let L = new ni();
    (L.moveTo(-0.19, -0.45),
      L.lineTo(0.19, -0.45),
      L.lineTo(0.19, 0.26),
      L.absarc(0, 0.26, 0.19, 0, Math.PI, !1),
      L.lineTo(-0.19, -0.45));
    let B = x(new Hi(L, { depth: 0.06, bevelEnabled: !1 }), f, T, 7.08, 3.2),
      z = B.clone();
    ((z.geometry = B.geometry.clone()),
      (z.material = y),
      z.scale.set(0.73, 0.84, 1),
      (z.position.z = 3.27),
      t.add(z));
    for (let K = 0; K < 8; K++)
      M(0.29, 0.035, 0.04, T, 6.75 + K * 0.08, 3.35, f, 0.004);
  }
  (M(1.05, 0.1, 0.18, -0.35, 6.58, 3.21, d),
    M(2.72, 2.24, 0.15, -1.53, 1.76, 3.21, f),
    M(2.48, 2.03, 0.1, -1.53, 1.76, 3.31, g));
  for (let T of [-2.32, -0.74]) M(0.07, 2.03, 0.05, T, 1.76, 3.39, f);
  M(2.9, 0.14, 0.25, -1.53, 2.94, 3.21, d);
  for (let T of [3.48, 5.08])
    (v(T, 4.5, 2.56, 0.73, 1.67), v(T, 1.69, 2.56, 0.73, 1.78));
  (v(-3.5, 4.6, -2.2, 0.78, 1.5, !0),
    M(0.36, 0.42, 0.64, -3.72, 4.05, -2.2, c),
    M(0.1, 1.5, 0.52, -3.51, 4.6, -0.65, a),
    M(0.44, 2.05, 2.1, -3.64, 1.66, -2.02, a));
  for (let T of [-2.69, -2.02, -1.35]) v(-3.89, 1.66, T, 0.52, 1.72, !0);
  M(0.65, 0.13, 2.28, -3.65, 2.77, -2.02, m);
  for (let T of [-5.25, -7.05]) v(-3.33, 3.12, T, 0.68, 0.73, !0);
  M(0.45, 1.65, 1.75, -3.53, 1.49, -4.82, a);
  for (let T of [-5.25, -4.4]) v(-3.8, 1.48, T, 0.68, 1.38, !0);
  for (let T of [-0.3]) {
    M(0.12, 0.75, 0.8, 5.87, 1.75, T, y);
    for (let L = -1; L <= 1; L++)
      (M(0.14, 0.025, 0.8, 5.89, 1.75 + L * 0.24, T, f, 0.002),
        M(0.14, 0.75, 0.025, 5.89, 1.75, T + L * 0.25, f, 0.002));
  }
  M(0.14, 2.75, 3.4, 1.92, 1.79, -6.1, g);
  for (let T of [-7.8, -6.95, -6.1, -5.25, -4.4])
    M(0.22, 2.88, 0.09, 1.98, 1.82, T, l);
  for (let T of [0.4, 1.65, 3.25]) M(0.24, 0.12, 3.6, 1.98, T, -6.1, l);
  (M(3.75, 2.3, 2.5, 3.68, 4.08, -9.65, G),
    M(0.5, 2.62, 0.55, 5.29, 1.63, -8.65, d),
    M(3.8, 0.17, 2.65, 3.7, 5.28, -9.65, s),
    M(3.58, 0.08, 2.34, 3.7, 5.4, -9.65, o),
    v(4.12, 4.14, -8.34, 1.05, 1.23));
  for (let T = 0; T < 6; T++)
    M(0.035, 1.3, 0.04, 3.57 + T * 0.22, 4.13, -8.12, m, 0.004);
  for (let T of [4.62, 5.09]) M(0.045, 2.35, 0.07, T, 1.53, -8.25, h);
  for (let T of [0.45, 1.2, 2, 2.67]) M(0.55, 0.045, 0.07, 4.855, T, -8.25, h);
  for (let T of [0.85, 1.65, 2.3])
    x(new Wi(0.19, 0.022, 6, 16), h, 4.855, T, -8.24);
  let $ = e("#456e51");
  (M(2.32, 0.18, 3.62, 3, 3.37, -4.83, d),
    M(2.2, 0.045, 3.5, 3, 3.48, -4.83, $, 0.008));
  for (let T of [-3.02, -6.64]) {
    M(2.32, 0.045, 0.045, 3, 4.22, T, m, 0.005);
    for (let L = 0; L <= 8; L++) R(0.016, 0.74, 1.84 + L * 0.29, 3.85, T, m);
  }
  M(0.045, 0.045, 3.62, 4.16, 4.22, -4.83, m, 0.005);
  for (let T = 0; T <= 13; T++)
    R(0.016, 0.74, 4.16, 3.85, -3.02 - (T * 3.62) / 13, m);
  for (let T of [-3.15, -6.51]) M(0.1, 2.94, 0.1, 4.08, 1.82, T, l);
  let Y = e("#a9a590"),
    q = e("#b49b88"),
    st = e("#8d3935");
  M(2.3, 3.02, 1.45, 3, 1.84, -4.6, n);
  function Z(T, L, B, z) {
    (M(0.15, 2.26, 1.05, T, B + 1.13, L, d),
      M(0.08, 2.06, 0.83, T + 0.1, B + 1.05, L, z),
      M(0.07, 0.06, 0.07, T + 0.18, B + 0.98, L + 0.29, c),
      M(0.29, 0.12, 1.15, T + 0.09, B, L, d));
  }
  function ut(T, L, B) {
    let z = T + 0.58,
      K = T + 1.12;
    (Z(T, L, 0.98, B), M(1.06, 0.62, 1.2, z, 0.64, L, Y));
    for (let H = 0; H < 3; H++) {
      let tt = 0.2 * (H + 1),
        mt = L + 1.42 - H * 0.35;
      (M(1.08, tt, 0.35, z, 0.33 + tt / 2, mt, Y),
        M(1.12, 0.065, 0.38, z, 0.33 + tt, mt, q));
    }
    for (let H = 0; H < 6; H++) {
      let tt = L + 1.59 - H * 0.37,
        mt = H < 3 ? 0.53 + H * 0.2 : 0.98;
      R(0.02, 0.76, K, mt + 0.38, tt, m);
    }
    (I([K, 1.29, L + 1.59], [K, 1.74, L + 0.47], 0.045, 0.045, m),
      M(0.045, 0.045, 1.03, K, 1.74, L - 0.03, m));
  }
  (ut(5.88, 1.65, st),
    ut(5.88, -1.95, f),
    M(0.5, 0.055, 8, 7.32, 0.3, 0.28, A));
  for (let T = 0; T < 13; T++)
    M(0.46, 0.08, 0.57, 7.32, 0.35, 3.98 - T * 0.61, T % 3 === 0 ? q : Y);
  let pt = new ki([
      new D(7.32, 0.35, -3.35),
      new D(6.9, 0.35, -5),
      new D(6.85, 0.35, -6.85),
      new D(6.25, 0.35, -8),
      new D(4.35, 0.35, -8.12),
      new D(3.4, 0.35, -9.2),
      new D(3.4, 0.35, -10.65),
    ]),
    vt = Math.ceil(pt.getLength() / 0.48);
  for (let T = 0; T <= vt; T++) {
    let L = T / vt,
      B = pt.getPointAt(L),
      z = pt.getTangentAt(L),
      K = M(0.88, 0.08, 0.45, B.x, B.y, B.z, T % 3 === 0 ? q : Y);
    K.rotation.y = Math.atan2(z.x, z.z);
  }
  (Z(1.84, -9.57, 0.73, f),
    M(0.64, 0.4, 1.1, 2.18, 0.53, -9.57, Y),
    M(0.38, 0.2, 1.1, 2.69, 0.43, -9.57, q));
  let Ut = 5.45,
    kt = -6.85;
  (M(1.1, 0.2, 1.1, Ut, 0.44, kt, d),
    R(0.37, 0.85, Ut, 0.96, kt, d),
    M(1.25, 0.3, 1.1, Ut, 1.48, kt, d));
  for (let T of [Ut - 0.46, Ut + 0.46])
    x(new Wi(0.22, 0.09, 8, 16), d, T, 1.4, kt + 0.56);
  (R(0.69, 0.22, Ut, 1.71, kt, d),
    M(1.26, 2.55, 0.2, 1.65, 1.83, 3.25, f),
    M(0.94, 2.2, 0.12, 1.65, 1.73, 3.39, m),
    M(0.73, 0.45, 0.04, 1.65, 2.38, 3.47, y),
    M(0.73, 1.1, 0.04, 1.65, 1.5, 3.47, g),
    M(0.045, 1.5, 0.05, 1.65, 1.69, 3.51, f),
    (R(0.046, 0.14, 1.89, 1.44, 3.57, d).rotation.x = Math.PI / 2),
    U(1.56, 0.32, 0.27, 1.65, 3.2, 3.3, m),
    M(1.7, 0.13, 0.38, 1.65, 3.15, 3.32, d));
  for (let T = 0; T < 3; T++)
    M(
      1.64,
      0.14 * (T + 1),
      0.42,
      1.65,
      0.35 + 0.07 * (T + 1),
      4.34 - T * 0.39,
      d,
    );
  let Zt = new Pe(),
    Yt = t.children.length;
  (M(1.6, 1.48, 1.4, 0, 0.74, 0, a),
    U(1.6, 0.58, 1.4, 0, 1.48, 0, a),
    b(1.92, 0.69, 1.72, 0, 1.43, 0),
    v(-0.38, 0.83, 0.73, 0.44, 1.08),
    v(0.38, 0.83, 0.73, 0.44, 1.08));
  for (let T of t.children.slice(Yt)) Zt.add(T);
  (Zt.position.set(-2.35, 6.55, -0.8),
    (Zt.rotation.y = -Math.PI / 2),
    t.add(Zt),
    M(0.65, 2.24, 0.95, -2.4, 7.66, 0.58, n),
    M(0.74, 0.13, 1.04, -2.4, 8.82, 0.58, c),
    M(0.78, 0.4, 1.08, -2.4, 6.66, 0.58, a),
    M(0.48, 1.7, 0.6, 2.45, 8.03, -1.15, s),
    M(0.55, 0.12, 0.68, 2.45, 8.85, -1.15, s),
    M(0.34, 0.04, 0.44, 2.45, 8.93, -1.15, u));
  for (let T of [-1, 1])
    for (let L = 1; L < 6; L++) {
      let B = L / 6;
      M(
        0.09,
        0.24,
        0.21,
        -0.35 + T * 3.22 * B,
        8.34 - 2.38 * B - 0.15,
        3.28,
        u,
        0.008,
      );
    }
  for (let T of [-3.25, 4.45]) {
    (R(0.77, 0.1, T, 0.42, 8.8, d), R(0.68, 2.18, T, 1.53, 8.8, d));
    for (let L = 0; L < 22; L++) {
      let B = (L / 22) * Math.PI * 2;
      R(0.062, 2.1, T + Math.sin(B) * 0.66, 1.53, 8.8 + Math.cos(B) * 0.66, f);
    }
    R(0.74, 0.08, T, 2.66, 8.8, d);
  }
  for (let [T, L] of [
    [-1.9, 5.8],
    [4.6, 3.65],
  ]) {
    (M(L, 0.11, 4.6, T, 0.3, 6.43, A),
      M(L, 0.09, 4.4, T, 0.38, 6.43, E[1]),
      M(L, 0.18, 0.18, T, 0.42, 8.8, d),
      M(L, 0.045, 0.045, T, 1.22, 7.25, m, 0.005));
    for (let B = 0; B <= L / 0.25; B++)
      R(0.014, 0.7, T - L / 2 + B * 0.25, 0.91, 7.25, m);
  }
  for (let T of [0.85, 2.45])
    (M(0.5, 1.85, 0.55, T, 1.25, 6.8, c), M(0.57, 0.13, 0.62, T, 2.22, 6.8, c));
  (M(0.25, 0.65, 3.7, -4.8, 0.65, 6.7, r),
    M(0.34, 0.12, 3.8, -4.8, 1.01, 6.7, d),
    M(0.11, 0.22, 14.8, -4.5, 0.77, -3.1, c));
  for (let T = -10; T < 4; T += 1.8) M(0.1, 0.65, 0.1, -4.5, 0.57, T, c);
  for (let T of [-4.25, 6]) R(0.028, 7.1, T, 3.9, 6.15, c);
  M(0.8, 0.08, 9.7, -4, 0.34, -1.75, A);
  function Q(T, L, B, z, K) {
    for (let H = 0; H < 5; H++) {
      let tt = (H + K) * 2.4;
      x(
        new Gi(z * (0.75 + H * 0.06), 1),
        E[(H + K) % 3],
        T + Math.cos(tt) * z * 0.52,
        L + Math.sin(H * 1.7) * z * 0.6,
        B + Math.sin(tt) * z * 0.38,
      ).scale.set(1, 0.9, 0.75);
    }
  }
  for (let T = 0; T < 6; T++) Q(-3.77, 0.61, -7.1 + T * 1.52, 0.23, T);
  for (let T = 0; T < 13; T++)
    Q(2.63 + Math.sin(T * 0.8) * 0.13, 0.8 + T * 0.4, 3.32, 0.26, T);
  for (let T = 0; T < 7; T++)
    Q(-3.52, 1 + T * 0.4, 1.15 + Math.sin(T) * 0.18, 0.28, T);
  for (let T = 0; T < 8; T++) Q(-3.4 + T * 0.55, 0.55, 6.02, 0.25, T);
  for (let T = 0; T < 7; T++) Q(2.8, 0.6 + T * 0.3, 5.4, 0.36, T);
  for (let T = 0; T < 7; T++) Q(3.45 + T * 0.38, 0.57, 7.73, 0.28, T);
  (Q(4.93, 0.65, 3.2, 0.45, 1), Q(Ut, 1.99, kt, 0.43, 1));
  for (let T = 0; T < 65; T++) {
    let L = 0.65 + (T % 10) * 0.48,
      B = -0.6 + Math.sin(T * 2.4) * (1.65 - L * 0.15);
    x(new Gi(0.31, 1), E[T % 3], -3.53, L, B).scale.set(0.28, 1, 1.2);
  }
  for (let T = 0; T < 7; T++)
    M(0.18, 0.23, 0.16, -3.65, 0.68, 0.2 + T * 0.3, c);
  for (let T of [0.72, 2.57]) {
    for (let L = 0; L < 4; L++)
      R(0.025, 0.6, T, 0.93 + L * 0.06, 4.45 - L * 0.28, m);
    I([T, 1.25, 4.45], [T, 1.43, 3.6], 0.045, 0.045, m);
  }
  let nt = document.createElement("canvas");
  ((nt.width = 256), (nt.height = 128));
  let yt = nt.getContext("2d");
  ((yt.fillStyle = "#c7b19a"), yt.fillRect(0, 0, 256, 128));
  for (let T = 0; T < 2; T++)
    for (let L = -1; L < 3; L++)
      ((yt.fillStyle = T === 0 ? "#f2e3d6" : "#e8d7c5"),
        yt.fillRect(L * 128 + T * 64 + 2, T * 64 + 2, 124, 60));
  let Et = new Es(nt);
  ((Et.wrapS = ti), (Et.wrapT = ti), (Et.colorSpace = ye), (Et.anisotropy = 4));
  for (let T of [n, s, r]) T.map = Et;
  t.updateMatrixWorld(!0);
  let St = new Map(),
    Wt = new Map();
  function Qt(T) {
    if (!i) return "building";
    T.computeBoundingBox();
    let L = T.boundingBox.getCenter(new D());
    return L.y < 0.5
      ? "site"
      : L.z > 7.8 && L.y > 0.65
        ? L.x < 0
          ? "north-column"
          : "south-column"
        : L.z > 3.6
          ? "garden"
          : L.y > 5.95
            ? "roof"
            : L.z < -8.25
              ? "studio"
              : L.z < -3
                ? "courtyard"
                : L.x > 2.8
                  ? "wing"
                  : "house";
  }
  t.traverse((T) => {
    if (!T.isMesh) return;
    let L = T.geometry.clone().applyMatrix4(T.matrixWorld);
    if ([n, s, r].includes(T.material)) {
      let H = L.attributes.position,
        tt = L.attributes.normal,
        mt = L.attributes.uv;
      for (let wt = 0; wt < H.count; wt++) {
        let w = Math.abs(tt.getX(wt)) > 0.5 ? H.getZ(wt) : H.getX(wt);
        mt.setXY(wt, w * 1.4, H.getY(wt) * 2.6);
      }
    }
    let B = Qt(L),
      z = `${B}:${T.material.uuid}`,
      K = St.get(z);
    K
      ? K.geometries.push(L)
      : St.set(z, { surface: T.material, section: B, geometries: [L] });
  });
  let C = new Pe();
  ((C.name = t.name), (C.userData = t.userData));
  for (let { surface: T, section: L, geometries: B } of St.values()) {
    let z = Lh(B.map((H) => (H.index ? H.toNonIndexed() : H))),
      K = new ve(Uh(z), T);
    if ((z.dispose(), (K.castShadow = !0), (K.receiveShadow = !0), i)) {
      let H = Wt.get(L);
      (H || ((H = new Pe()), (H.name = L), Wt.set(L, H), C.add(H)), H.add(K));
    } else C.add(K);
    for (let H of B) H.dispose();
  }
  return (
    t.traverse((T) => {
      T.isMesh && T.geometry.dispose();
    }),
    C
  );
}
var $o = document.querySelector("#scene"),
  Al = document.querySelector("#loading"),
  fn = new Xo({ antialias: !0, alpha: !0, preserveDrawingBuffer: !0 });
fn.setPixelRatio(Math.min(devicePixelRatio, 2));
var Fh = new URLSearchParams(location.search).has("embed");
fn.setClearColor("#f7f7f4", Fh ? 0 : 1);
fn.shadowMap.enabled = !0;
fn.shadowMap.type = Zr;
fn.outputColorSpace = ye;
fn.toneMapping = no;
fn.toneMappingExposure = 1.05;
var mi = fn.domElement;
mi.tabIndex = 0;
mi.setAttribute("role", "img");
mi.setAttribute(
  "aria-label",
  "3D exterior of 469 Franklin. Drag or use arrow keys to turn; Home resets the view.",
);
$o.append(mi);
var ts = new bs(),
  dn = new oi(-11, 11, 9, -9, 0.1, 100);
dn.position.set(-14, 11, 22);
var fe = new Zo(dn, mi);
fe.target.set(0, 3.1, 0);
fe.enableZoom = !1;
fe.enablePan = !1;
fe.enableDamping = !1;
fe.minPolarAngle = Math.PI / 4;
fe.maxPolarAngle = Math.PI / 2.4;
fe.rotateSpeed = 0.65;
fe.update();
fe.saveState();
var a0 = Nh();
ts.add(a0);
ts.add(new ks("#f9f8f1", "#9a9e8c", 1.8));
var sn = new Xi("#fff1d7", 2.8);
sn.position.set(-7, 15, 10);
sn.castShadow = !0;
sn.shadow.mapSize.set(2048, 2048);
sn.shadow.camera.left = -14;
sn.shadow.camera.right = 14;
sn.shadow.camera.top = 14;
sn.shadow.camera.bottom = -14;
sn.shadow.normalBias = 0.035;
sn.shadow.bias = -15e-5;
sn.shadow.radius = 4;
ts.add(sn);
var Oh = new Xi("#dbeaf2", 1.1);
Oh.position.set(8, 8, -8);
ts.add(Oh);
var Ko = new ve(new si(200, 200), new Fs({ opacity: 0.12 }));
Ko.rotation.x = -Math.PI / 2;
Ko.position.y = -0.24;
Ko.receiveShadow = !0;
ts.add(Ko);
var Rl = 0,
  $s = 0,
  Cl = matchMedia("(prefers-reduced-motion: reduce)"),
  Bh = document.querySelector("#spin");
fe.autoRotate = !Cl.matches;
fe.autoRotateSpeed = 0.65;
function zh() {
  Bh.textContent = fe.autoRotate ? "Pause rotation" : "Resume rotation";
}
function jo(i) {
  ((fe.autoRotate = i), ($s = 0), zh(), es());
}
Bh.addEventListener("click", () => jo(!fe.autoRotate));
fe.addEventListener("start", () => jo(!1));
Cl.addEventListener("change", () => jo(!Cl.matches));
document.addEventListener("visibilitychange", () => {
  (($s = 0), es());
});
zh();
function l0(i = 0) {
  if (((Rl = 0), fe.autoRotate && !document.hidden)) {
    let t = $s ? Math.min((i - $s) / 1e3, 0.05) : 0;
    (($s = i), fe.update(t), es());
  }
  fn.render(ts, dn);
}
function es() {
  Rl || (Rl = requestAnimationFrame(l0));
}
function kh() {
  let i = $o.clientWidth,
    t = $o.clientHeight,
    e = Math.max(9.5, (14 * t) / i);
  ((dn.left = (-e * i) / t),
    (dn.right = (e * i) / t),
    (dn.top = e),
    (dn.bottom = -e),
    dn.updateProjectionMatrix(),
    fn.setSize(i, t),
    es());
}
new ResizeObserver(kh).observe($o);
fe.addEventListener("change", es);
function c0(i) {
  let t = dn.position.clone().sub(fe.target),
    e = new zn().setFromVector3(t);
  ((e.theta += i),
    dn.position.copy(fe.target).add(new D().setFromSpherical(e)),
    fe.update(),
    es());
}
mi.addEventListener("keydown", (i) => {
  ["ArrowLeft", "ArrowRight", "Home"].includes(i.key) &&
    (i.preventDefault(),
    jo(!1),
    i.key === "Home" ? fe.reset() : c0(i.key === "ArrowLeft" ? -0.2 : 0.2));
});
mi.addEventListener("webglcontextlost", (i) => {
  (i.preventDefault(),
    (Al.hidden = !1),
    (Al.textContent = "The 3D view paused. Reload to restore it."));
});
Al.hidden = !0;
kh();
Fh &&
  document.addEventListener("keydown", (i) => {
    i.key === "Escape" &&
      parent.postMessage("franklin:escape", location.origin);
  });
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2025 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
