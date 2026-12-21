import * as T from 'three'
const v = (...xyz) => new T.Vector3(...xyz),
  pi = Math.PI,
  rad = pi / 180,
  { sin, cos } = Math
// A procedural atlas in arbitrary drawing coordinates. +Y cranial, +Z anterior.
// Shape, motion range, opacity and colour encode illustrations, not measured anatomy.
export class Anatomy {
  constructor(canvas) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    }))
    renderer.setClearColor(0x000000, 0)
    const scene = (this.scene = new T.Scene()),
      camera = (this.camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 90))
    const add = (parent, obj, x = 0, y = 0, z = 0) => {
      obj.position.set(x, y, z)
      parent.add(obj)
      return obj
    }
    const group = (parent, ...p) => add(parent, new T.Group(), ...p)
    const mat = (color, opacity = 1, shine = 42) =>
      new T.MeshPhongMaterial({
        color,
        shininess: shine,
        transparent: opacity < 1,
        opacity,
        side: T.DoubleSide,
        depthWrite: opacity === 1,
        specular: 0x456275,
      })
    const bone = mat(0x91bad6, 0.56),
      disc = mat(0x8bb8ce, 0.24),
      joint = mat(0x72bde8, 0.26),
      spine = mat(0x98bbcb, 0.36)
    const skin = new T.ShaderMaterial({
      vertexShader: `varying vec3 n; void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 n;void main(){float k=pow(1.-abs(normalize(n).z),2.);gl_FragColor=vec4(.37,.80,1.,.056+.48*k);}`,
      transparent: true,
      depthWrite: false,
    })
    const mesh = (g, geo, m, ...p) => add(g, new T.Mesh(geo, m), ...p)
    const sphere = new T.SphereGeometry(1, 32, 22)
    const oval = (g, m, x, y, z, a, b, c) => {
      const o = mesh(g, sphere, m, x, y, z)
      o.scale.set(a, b, c)
      return o
    }
    const tube = (g, m, pts, r, closed = false) =>
      mesh(
        g,
        new T.TubeGeometry(
          new T.CatmullRomCurve3(
            pts.map((p) => v(...p)),
            closed,
          ),
          Math.max(14, 5 * pts.length),
          r,
          9,
          closed,
        ),
        m,
      )
    const shape = (g, m, f, cols = 36, rows = 18) => {
      const geom = new T.BufferGeometry(),
        pts = [],
        faces = []
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          pts.push(...f(i / cols, j / rows))
          if (i < cols && j < rows) {
            const k = j * (cols + 1) + i,
              l = k + cols + 1
            faces.push(k, l, k + 1, l, l + 1, k + 1)
          }
        }
      geom.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
      geom.setIndex(faces)
      geom.computeVertexNormals()
      return mesh(g, geom, m)
    }
    const shell = (g, m, rings) =>
      shape(
        g,
        m,
        (u, w) => {
          const i = Math.min(rings.length - 2, Math.floor(w * (rings.length - 1))),
            [y, x, z, c] = rings[i].map(
              (a, k) => a + (rings[i + 1][k] - a) * (w * (rings.length - 1) - i),
            )
          return [x * cos(2 * pi * u), y, c + z * sin(2 * pi * u)]
        },
        42,
        rings.length - 1,
      )
    scene.add(new T.HemisphereLight(0xf1faff, 0x345783, 1.5))
    add(scene, new T.DirectionalLight(0xb5f6ff, 1.8), 3, 6, 5)
    add(scene, new T.DirectionalLight(0x5f96ff, 2.1), -4, -1, -3)
    const root = (this.root = group(scene)),
      hip = (this.hip = group(root)),
      torso = (this.torso = group(root, 0, 0.34, -0.22))
    const glute = (this.glute = mat(0xc3636e, 0.38)),
      abs = (this.abs = mat(0xd58a65, 0.23))
    const bladder = (this.bladder = group(hip)),
      rectum = mat(0xcd8e93, 0.64),
      dome = (this.dome = group(torso, 0, 1.38, 0))
    const pf = (this.floor = group(hip, 0, -0.39, 0)),
      muscle = (this.muscle = mat(0x06d3a5, 0.94)),
      fiber = mat(0x6bffdb, 0.76),
      fascia = mat(0x94eaef, 0.72)
    this.legs = []
    this.glutes = []
    shell(torso, skin, [
      [-0.13, 0.89, 0.59, 0.13],
      [0.49, 0.85, 0.56, 0.16],
      [0.96, 0.86, 0.61, 0.18],
      [1.58, 1, 0.69, 0.17],
      [2.12, 1.12, 0.75, 0.18],
      [2.58, 1.22, 0.71, 0.13],
      [2.85, 1.2, 0.62, 0.08],
      [3.04, 0.83, 0.46, 0.04],
      [3.22, 0.35, 0.35, 0],
      [3.55, 0.32, 0.34, 0],
    ])
    shell(torso, skin, [
      [3.32, 0.12, 0.2, 0.28],
      [3.41, 0.34, 0.45, 0.16],
      [3.88, 0.51, 0.59, 0.1],
      [4.26, 0.51, 0.57, 0.04],
      [4.56, 0.4, 0.45, 0.02],
      [4.7, 0.13, 0.13, 0],
      [4.71, 0, 0, 0],
    ])
    shell(hip, skin, [
      [-0.59, 0.65, 0.49, -0.03],
      [-0.27, 1, 0.61, -0.07],
      [0.32, 1.04, 0.65, -0.06],
      [0.88, 0.88, 0.55, -0.04],
    ])
    // Vertebral bodies, discs, sacrum and the lower ribs.
    for (let i = 0; i < 16; i++) {
      const y = i * 0.194,
        z = -0.22 + 0.11 * sin(i * 0.4)
      oval(torso, spine, 0, y, z, 0.177, 0.092, 0.14)
      oval(torso, disc, 0, y + 0.097, z, 0.15, 0.024, 0.12)
      oval(torso, spine, 0, y, z - 0.125, 0.055, 0.055, 0.105)
    }
    for (let i = 0; i < 5; i++)
      oval(hip, bone, 0, 0.46 - i * 0.147, -0.53 + 0.034 * i, 0.35 - i * 0.056, 0.115, 0.134 - i * 0.014)
    for (let i = 0; i < 7; i++) {
      const y = 1.44 + i * 0.185,
        w = 1 - 0.013 * (i - 2) ** 2
      for (const s of [-1, 1])
        tube(
          torso,
          disc,
          [
            [0, y + 0.22, -0.25],
            [s * w * 0.64, y + 0.22, -0.26],
            [s * w * 0.93, y, 0.12],
            [s * w * 0.73, y - 0.12, 0.52],
            [0, y + 0.18, 0.76],
          ],
          0.032,
        )
    }
    shape(dome, mat(0x33cbe7, 0.67), (u, w) => [
      0.89 * w * cos(2 * pi * u),
      0.34 * (1 - w * w),
      0.16 + 0.57 * w * sin(2 * pi * u),
    ])
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 2 * pi
      tube(
        dome,
        fascia,
        [0, 0.5, 1].map((r) => [0.89 * r * cos(a), 0.34 * (1 - r * r), 0.16 + 0.57 * r * sin(a)]),
        0.006,
      )
    }
    for (const s of [-1, 1]) {
      // Ilium flares outward from acetabulum; pelvic rim and obturator foramen.
      const wing = (u, w) => {
        const a = (u - 0.55) * 2.4
        return [
          s * (0.66 + 0.43 * w - 0.27 * cos(a + 1.5) * (0.25 + w) - 0.18 * sin(w * pi) - 0.15 * u),
          0.75 * w + 0.12 * sin(u * pi) * w - 0.28 * (u - 0.56) ** 2,
          -0.29 + 0.41 * u + 0.46 * sin(a) * w,
        ]
      }
      shape(hip, bone, wing)
      tube(
        hip,
        bone,
        Array.from({ length: 13 }, (_, j) => wing(j / 12, 1)),
        0.047,
      )
      tube(
        hip,
        bone,
        [
          [0, 0.35, -0.47],
          [s * 0.46, 0.24, -0.42],
          [s * 0.67, -0.03, -0.14],
          [s * 0.49, -0.15, 0.32],
          [s * 0.1, -0.22, 0.62],
          [0, -0.22, 0.62],
        ],
        0.079,
      )
      tube(
        hip,
        bone,
        [
          [s * 0.62, -0.08, 0.01],
          [s * 0.55, -0.46, -0.12],
          [s * 0.42, -0.61, -0.03],
          [s * 0.2, -0.45, 0.36],
          [s * 0.06, -0.28, 0.61],
        ],
        0.086,
      )
      oval(hip, bone, s * 0.68, -0.095, 0, 0.184, 0.18, 0.18)
      const butt = oval(hip, glute, s * 0.46, -0.05, -0.46, 0.47, 0.52, 0.32)
      butt.rotation.z = s * -0.29
      this.glutes.push(butt)
      for (let j = 0; j < 8; j++) {
        const m = j / 7
        tube(
          hip,
          glute,
          [
            [s * (0.08 + 0.1 * m), 0.35 - 0.51 * m, -0.6],
            [s * 0.48, 0.23 - 0.65 * m, -0.74],
            [s * 0.83, -0.05 - 0.4 * m, -0.43],
          ],
          0.024,
        )
      }
      // Paired levator sheets and sloping fibre bundles.
      function sling(u, w) {
        const taper = 0.33 + 0.67 * Math.pow(Math.max(0, sin(u * pi)), 0.67)
        return [
          s * (0.063 + 0.51 * w) * taper,
          0.24 * w * w + 0.12 * cos(2 * pi * u) - 0.064,
          -0.47 + 0.99 * u,
        ]
      }
      shape(pf, muscle, sling)
      for (let j = 1; j < 20; j++)
        tube(
          pf,
          fiber,
          [0, 0.24, 0.52, 0.8, 1].map((w) => sling(j / 20, w)),
          0.007,
        )
      const leg = group(root, s * 0.72, -0.11, 0),
        thigh = group(leg),
        knee = group(thigh, 0, -2.08, 0)
      this.legs.push({ leg, thigh, knee, s })
      tube(
        thigh,
        bone,
        [
          [0, 0, 0],
          [s * 0.19, -0.17, 0],
          [s * 0.16, -0.56, 0],
          [0, -2.02, 0],
        ],
        0.11,
      )
      oval(thigh, joint, 0, -2, 0, 0.18, 0.21, 0.19)
      shell(thigh, skin, [
        [0, 0.36, 0.38, 0],
        [-0.42, 0.45, 0.47, 0.025],
        [-1, 0.39, 0.44, 0.06],
        [-1.72, 0.28, 0.34, 0.01],
        [-2.06, 0.25, 0.28, 0],
      ])
      shell(knee, skin, [
        [0, 0.25, 0.28, 0],
        [-0.53, 0.28, 0.32, -0.08],
        [-1.56, 0.15, 0.17, -0.05],
        [-1.95, 0.14, 0.16, 0],
      ])
      tube(
        knee,
        spine,
        [
          [0, 0, 0],
          [0, -1.86, 0],
        ],
        0.08,
      )
      oval(knee, skin, 0, -1.98, 0.23, 0.206, 0.165, 0.48)
      oval(torso, skin, s * 1.27, 2.01, 0.06, 0.29, 0.91, 0.316).rotation.z = s * 0.13
      oval(torso, skin, s * 1.43, 0.56, 0.19, 0.215, 0.76, 0.228).rotation.x = -0.18
      oval(torso, skin, s * 1.44, -0.3, 0.39, 0.16, 0.36, 0.15)
      for (let i = 0; i < 4; i++)
        oval(torso, abs, s * 0.204, 0.07 + i * 0.36, 0.733, 0.196, 0.185, 0.057)
    }
    // Anterior bladder, bladder neck, urethra and posterior rectum.
    oval(bladder, mat(0xf2ba58, 0.86), 0, 0.055, 0.265, 0.32, 0.31, 0.29)
    tube(
      hip,
      mat(0xe6a059, 0.9),
      [
        [0, -0.17, 0.26],
        [0, -0.42, 0.2],
        [0, -0.59, 0.3],
      ],
      0.049,
    )
    tube(
      hip,
      rectum,
      [
        [0.12, 0.95, -0.27],
        [-0.11, 0.56, -0.325],
        [0, 0.08, -0.32],
        [0, -0.33, -0.184],
        [0, -0.63, -0.26],
      ],
      0.113,
    )
    const male = (this.male = group(hip))
    for (const s of [-1, 1]) {
      oval(male, mat(0xfc9862, 0.93), s * 0.255, -0.62, 0.235, 0.065, 0.077, 0.282).rotation.y =
        -s * 0.48
      oval(male, mat(0x7bb7fe, 0.97), s * 0.058, -0.665, 0.2, 0.058, 0.067, 0.18)
    }
    this.markers = {
      floor: [pf, 0, 0, 0.035],
      bladder: [bladder, 0, 0.06, 0.36],
      glutes: [hip, 0.52, -0.11, -0.59],
      dome: [dome, 0, 0.28, 0.4],
      rectum: [hip, 0, 0.4, -0.33],
      abs: [torso, 0.26, 0.72, 0.77],
      bulb: [male, 0, -0.67, 0.22],
      isch: [male, 0.26, -0.62, 0.23],
    }
  }
  project(name) {
    const [obj, ...point] = this.markers[name],
      q = obj.localToWorld(v(...point)).project(this.camera)
    return [(q.x + 1) / 2, (1 - q.y) / 2]
  }
  render({
    t = 0,
    focus = 'pelvis',
    action = 'target',
    effort = 50,
    posture = 'standing',
    legs = 0,
    pelvis = 0,
    trunk = 0,
    angle,
    zoom = 1,
    tilt,
    release = false,
    breath = 'natural',
    contract,
    center,
    height,
  } = {}) {
    const full = focus === 'body',
      lying = ['side', 'supine'].includes(posture),
      inhale =
        breath === 'hold'
          ? 0
          : breath === 'inhale'
            ? 1
            : breath === 'exhale'
              ? 0
              : -cos((t * pi) / 2) * 0.5 + 0.5
    const q =
      ((contract ?? (release ? Math.max(0, 1 - (t % 3) / 1.7) : 0.5 - 0.5 * cos(t * 2.2))) * effort) /
      100
    const lift = ['glutes', 'brace'].includes(action) ? 0 : q,
      clench = ['glutes', 'co'].includes(action) ? q : 0,
      brace = ['brace', 'co'].includes(action) ? q : 0
    this.male.visible = focus === 'male'
    this.hip.rotation.x = pelvis * rad
    this.torso.rotation.x = trunk * rad
    this.floor.position.y = -0.39 + 0.2 * lift - 0.05 * inhale - 0.08 * brace
    this.floor.scale.x = 1 - 0.18 * lift
    this.bladder.position.y = 0.095 * lift - 0.05 * inhale - 0.04 * brace
    this.glute.opacity = 0.24 + 0.7 * clench
    this.abs.opacity = 0.16 + 0.66 * brace
    this.glute.color.setRGB(0.68 + 0.31 * clench, 0.15 + 0.09 * clench, 0.21 - 0.13 * clench)
    this.muscle.color.setRGB(0.02 + 0.94 * lift, 0.64 + 0.22 * lift, 0.54 - 0.46 * lift)
    this.dome.position.y = 1.38 - 0.24 * inhale
    this.glutes.forEach((o, i) => (o.position.x = (i ? 1 : -1) * (0.46 - 0.065 * clench)))
    for (const { leg, thigh, knee, s } of this.legs) {
      leg.rotation.y = s * legs * 0.5 * rad
      thigh.rotation.order = 'ZXY'
      thigh.rotation.x = posture === 'seated' ? -pi / 2 : posture === 'squat' ? -pi / 4 : 0
      thigh.rotation.z = s * (posture === 'seated' ? 0 : legs * 0.5 * rad)
      knee.rotation.x = posture === 'seated' ? pi / 2 : posture === 'squat' ? pi * 0.5 : 0
    }
    this.root.rotation.set(
      lying && posture === 'supine' ? -pi / 2 : 0,
      0,
      posture === 'side' ? -pi / 2 : 0,
    )
    const y =
      center ??
      (focus === 'breath'
        ? 0.99
        : full
          ? lying
            ? 0
            : posture === 'seated'
              ? 1.2
              : 0.35
          : focus === 'male'
            ? -0.3
            : 0.045)
    const a = angle ?? (focus === 'breath' ? 0.55 : full ? 0.78 : 0.35 + 0.45 * sin(t * 0.45)),
      e = tilt ?? (focus === 'male' ? -0.76 : full ? 0.06 : 0.175)
    const cam = this.camera,
      canvas = this.renderer.domElement,
      aspect = canvas.width / canvas.height,
      h =
        (height ??
          (full
            ? lying
              ? Math.max(4, 10.5 / aspect)
              : 10
            : focus === 'breath'
              ? 4.3
              : focus === 'male'
                ? 2.75
                : 2.68)) / zoom
    cam.position.set(17 * sin(a) * cos(e), y + 17 * sin(e), 17 * cos(a) * cos(e))
    cam.lookAt(0, y, 0)
    cam.left = (-h / 2) * aspect
    cam.right = (h / 2) * aspect
    cam.top = h / 2
    cam.bottom = -h / 2
    cam.updateProjectionMatrix()
    this.renderer.render(this.scene, cam)
  }
  dispose() {
    this.scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose()
    })
    this.renderer.dispose()
  }
}
