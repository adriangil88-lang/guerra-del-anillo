// Visor 3D en WebGL2 (sin librerías): tablero texturizado, miniaturas del mod (OBJ + texturas), sombras y luz direccional.
const M = {
  id: () => { const o = new Float32Array(16); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(l, r, b, t, n, f) { const o = M.id(); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); return o; },
  look(e, c, u) { let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; let l = Math.hypot(...z); z = z.map((v) => v / l);
    let x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]; l = Math.hypot(...x); x = x.map((v) => v / l);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; const o = M.id();
    o[0] = x[0]; o[4] = x[1]; o[8] = x[2]; o[1] = y[0]; o[5] = y[1]; o[9] = y[2]; o[2] = z[0]; o[6] = z[1]; o[10] = z[2];
    o[12] = -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]); o[13] = -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]); o[14] = -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]); return o; },
  model(x, y, z, yaw, s) { const c = Math.cos(yaw) * s, n = Math.sin(yaw) * s, o = M.id(); o[0] = c; o[2] = -n; o[5] = s; o[8] = n; o[10] = c; o[12] = x; o[13] = y; o[14] = z; return o; },
  inv(m) { const a = m, o = new Float32Array(16); const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6],
    b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return o; d = 1 / d;
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d; return o; },
  ry(a) { const c = Math.cos(a), n = Math.sin(a), o = M.id(); o[0] = c; o[2] = -n; o[8] = n; o[10] = c; return o; },
  rx(a) { const c = Math.cos(a), n = Math.sin(a), o = M.id(); o[5] = c; o[6] = n; o[9] = -n; o[10] = c; return o; },
  rz(a) { const c = Math.cos(a), n = Math.sin(a), o = M.id(); o[0] = c; o[1] = n; o[4] = -n; o[5] = c; return o; },
  sc(x, y, z) { const o = M.id(); o[0] = x; o[5] = y; o[10] = z; return o; },
  tr(x, y, z) { const o = M.id(); o[12] = x; o[13] = y; o[14] = z; return o; },
  tf(m, v) { const x = v[0], y = v[1], z = v[2], w = v[3] ?? 1; return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w]; },
};

const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec2 v_uv; in vec3 v_n; in vec3 v_w; in vec4 v_ls;
uniform sampler2D u_tex; uniform sampler2DShadow u_sh; uniform vec3 u_L; uniform vec3 u_cam; uniform vec4 u_col; uniform int u_mode; uniform float u_recv; uniform float u_shin; uniform float u_unit; uniform vec3 u_tint; uniform vec2 u_ctr;
out vec4 o;
float shadow(){ vec3 p=v_ls.xyz/v_ls.w*0.5+0.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.; float s=0.; float t=1./4096.;
  for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) s+=texture(u_sh,vec3(p.xy+vec2(float(i),float(j))*t*1.35,p.z-0.0008)); return s/25.; }
void main(){
  if(u_mode==3){ o=u_col; return; }
  vec3 N=normalize(v_n); vec3 V=normalize(u_cam-v_w); if(dot(N,V)<0.) N=-N;
  if(u_unit>1.5 && u_mode==0){ vec2 ts=1./vec2(textureSize(u_tex,0)); vec3 lw=vec3(.3,.59,.11);
    float gx=dot(texture(u_tex,v_uv+vec2(ts.x,0.)).rgb-texture(u_tex,v_uv-vec2(ts.x,0.)).rgb,lw), gy=dot(texture(u_tex,v_uv+vec2(0.,ts.y)).rgb-texture(u_tex,v_uv-vec2(0.,ts.y)).rgb,lw);
    N=normalize(N+vec3(-gx,0.,-gy)*2.2); }
  float d=max(dot(N,u_L),0.); float sh=mix(1.,shadow(),u_recv);
  vec4 base = u_mode==0 ? texture(u_tex,v_uv) : u_col;
  if(u_mode==2){ float r=length(v_w.xz-u_ctr)/7200.; float g=sin(v_w.z*.045+4.*sin(v_w.x*.0011)+1.6*sin(v_w.x*.013+v_w.z*.002))*.5+.5; float g2=sin(v_w.z*.21+v_w.x*.004)*.5+.5; float plank=step(.5,fract(v_w.x/900.)); vec3 wood=mix(vec3(.30,.18,.09),vec3(.42,.26,.13),g*.6+g2*.25+plank*.12); base.rgb=mix(wood,vec3(.04,.025,.015),clamp(r*r*1.1,0.,1.)); }
  if(u_mode==0 && base.a<.5 && u_recv<0.) discard;
  float amb=.50+.16*N.y; float lit=amb+.62*d*sh; vec3 H=normalize(u_L+V); float sp=pow(max(dot(N,H),0.),28.)*u_shin*sh;
  vec3 c;
  if(u_unit>.5&&u_unit<1.5){ vec3 al=pow(base.rgb,vec3(.74)); al=mix(vec3(dot(al,vec3(.3,.59,.11))),al,1.2)*1.32;
    float hemi=.62+.30*N.y; float key=.70*d*mix(.55,1.,sh); float rim=pow(1.-max(dot(N,V),0.),2.5)*.35*(.4+.6*max(N.y,0.)+.3*d);
    float sp2=pow(max(dot(N,H),0.),22.)*.30*sh;
    c=al*(hemi+key)+vec3(rim)*vec3(1.,.93,.82)+vec3(sp2); }
  else c=base.rgb*lit*.86+vec3(sp);
  o=vec4(c,base.a);
}`;
const VS_Q = `#version 300 es
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv;
uniform mat4 u_vp; uniform mat4 u_m; uniform mat4 u_lvp; uniform vec3 u_bmin; uniform vec3 u_bmax; uniform vec2 u_uvmin; uniform vec2 u_uvmax;
out vec2 v_uv; out vec3 v_n; out vec3 v_w; out vec4 v_ls;
void main(){ vec3 p=u_bmin+a_pos*(u_bmax-u_bmin); vec4 w=u_m*vec4(p,1.); v_w=w.xyz; v_n=mat3(u_m)*a_nrm; v_uv=u_uvmin+a_uv*(u_uvmax-u_uvmin); v_ls=u_lvp*w; gl_Position=u_vp*w; }`;
const VS_F = `#version 300 es
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv;
uniform mat4 u_vp; uniform mat4 u_m; uniform mat4 u_lvp;
out vec2 v_uv; out vec3 v_n; out vec3 v_w; out vec4 v_ls;
void main(){ vec4 w=u_m*vec4(a_pos,1.); v_w=w.xyz; v_n=mat3(u_m)*a_nrm; v_uv=a_uv; v_ls=u_lvp*w; gl_Position=u_vp*w; }`;

function prim(kind) { // geometría procedural: P,N,UV,idx
  const P = [], N = [], U = [], I = [];
  if (kind === 'cyl') { const n = 36; for (let i = 0; i <= n; i++) { const a = 2 * Math.PI * i / n, c = Math.cos(a), s = Math.sin(a); P.push(c, 0, s, c, 1, s); N.push(c, 0, s, c, 0, s); U.push(i / n, 0, i / n, 1); }
    for (let i = 0; i < n; i++) { const a = 2 * i; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const b = P.length / 3; P.push(0, 1, 0); N.push(0, 1, 0); U.push(.5, .5); for (let i = 0; i <= n; i++) { const a = 2 * Math.PI * i / n; P.push(Math.cos(a), 1, Math.sin(a)); N.push(0, 1, 0); U.push(.5, .5); } for (let i = 0; i < n; i++) I.push(b, b + 2 + i, b + 1 + i); }
  else if (kind === 'box') { const f = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
    for (const [n, u, v] of f) { const b = P.length / 3; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(.5 + .5 * (n[0] + a * u[0] + c * v[0]), .5 + .5 * (n[1] + a * u[1] + c * v[1]), .5 + .5 * (n[2] + a * u[2] + c * v[2])); N.push(...n); U.push((a + 1) / 2, 1 - (c + 1) / 2); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
  else if (kind === 'ring' || kind === 'disc') { const n = 48, ri = kind === 'ring' ? .86 : 0; for (let i = 0; i <= n; i++) { const a = 2 * Math.PI * i / n, c = Math.cos(a), s = Math.sin(a); P.push(c, 0, s, c * ri, 0, s * ri); N.push(0, 1, 0, 0, 1, 0); U.push(0, 0, 0, 0); }
    for (let i = 0; i < n; i++) { const a = 2 * i; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  else if (kind === 'flag') { const sg = 14; for (let j = 0; j <= sg; j++) { const u = j / sg, z = .09 * Math.sin(u * 5.2) * u; for (let k = 0; k < 2; k++) { P.push(u, k, z); N.push(0, 0, 1); U.push(u, 1 - k); } } for (let j = 0; j < sg; j++) { const a = 2 * j; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  return { P: new Float32Array(P), N: new Float32Array(N), U: new Float32Array(U), I: new Uint16Array(I) };
}

export class Board3D {
  static supported() { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } }
  constructor(host, o) {
    this.o = o; this.cv = document.createElement('canvas'); this.cv.id = 'gl3d'; host.insertBefore(this.cv, host.firstChild);
    const gl = this.gl = this.cv.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true }); if (!gl) throw new Error('webgl2');
    this.cam = { x: o.W / 2, z: o.H / 2, dist: 6500, yaw: 0, el: 35 }; this.items = []; this.models = {}; this.texs = {}; this.dirty = true; this.onFrame = null;
    this.pM = this.prog(VS_Q, FS); this.pF = this.prog(VS_F, FS);
    try { this.pS = this.prog(`#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,.999,1.); }`,
      `#version 300 es\nprecision highp float; uniform mat4 u_ivp; uniform vec2 u_res; uniform sampler2D u_sky; out vec4 o;
void main(){ vec2 n=gl_FragCoord.xy/u_res*2.-1.; vec4 a=u_ivp*vec4(n,-1.,1.), b=u_ivp*vec4(n,1.,1.); vec3 d=normalize(b.xyz/b.w-a.xyz/a.w);
 vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+.5, .5-asin(clamp(d.y,-1.,1.))/3.14159265); vec3 c=textureLod(u_sky,uv,0.).rgb; o=vec4(pow(c,vec3(1.05))*.78,1.); }`);
      this.skyTex = null; this.loadTex(this.o.models + 'sky.jpg', false, (t) => { this.skyTex = t; const g = this.gl; g.bindTexture(g.TEXTURE_2D, t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); }); } catch (e) { this.pS = null; }
    this.geo = {}; for (const k of ['cyl', 'box', 'flag', 'ring', 'disc']) this.geo[k] = this.upload(prim(k));
    this.quad = this.upload({ P: new Float32Array([0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1]), N: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), U: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), I: new Uint16Array([0, 2, 1, 0, 3, 2]) });
    this.white = this.mkTex(null);
    // sombra
    this.SZ = 4096; const dt = this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dt);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.SZ, this.SZ, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dt, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.dummy = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.dummy); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    // tablero y superposición
    this.board = this.loadTex(o.board, true, (t) => { this.boardTex = t; });
    this.tiles = []; this.tilesN = 0; const TC = 6, TR = 4; for (let r = 0; r < TR; r++) for (let c = 0; c < TC; c++) { const tl = { c, r, t: null }; this.tiles.push(tl); this.loadTex(`tiles/t_${c}_${r}.jpg`, true, (t) => { tl.t = t; this.tilesN++; }); }
    this.ovTex = this.mkTex(null); this.ovReady = false;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize(); this.loop();
  }
  prog(vs, fs) { const gl = this.gl; const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  upload(g) { const gl = this.gl; const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const bf = (d, loc, sz) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 0, 0); };
    bf(g.P, 0, 3); bf(g.N, 1, 3); bf(g.U, 2, 2); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.I, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: g.I.length }; }
  mkTex(src, mip) { const gl = this.gl; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  loadTex(url, mip, cb) { const im = new Image(); im.onload = () => { cb(this.mkTex(im, mip)); this.dirty = true; }; im.src = url; }
  async loadModel(key) {
    if (this.models[key]) return; const m = this.models[key] = { ready: false }; const gl = this.gl; const base = this.o.models + key;
    try { const b64 = await (await fetch(base + '.b64.txt')).text(); const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const buf = u8.buffer; const dv = new DataView(buf); const nv = dv.getUint32(0, true), ni = dv.getUint32(4, true); const f = (i) => dv.getFloat32(8 + i * 4, true);
      m.bmin = [f(0), f(1), f(2)]; m.bmax = [f(3), f(4), f(5)]; m.umin = [f(6), f(7)]; m.umax = [f(8), f(9)]; const off = 48;
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, off, nv * 16), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_SHORT, true, 16, 12);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(buf.slice(off + nv * 16, off + nv * 16 + ni * 2)), gl.STATIC_DRAW); gl.bindVertexArray(null); m.vao = vao; m.n = ni;
      await new Promise((ok) => { const im = new Image(); im.onload = () => { m.tex = this.mkTex(im, true); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); ok(); }; im.onerror = ok; im.src = key.startsWith('MT_') ? this.o.models + 'MT.jpg' : base + '.jpg'; });
      m.ready = true; this.dirty = true; } catch (e) { m.failed = true; }
  }
  tex(url) { if (this.texs[url]) return this.texs[url].t; const o = this.texs[url] = { t: null }; this.loadTex(url, true, (t) => { o.t = t; }); return null; }
  // items: {t:'mesh',key,x,z,h,yaw} | {t:'disc',x,z,r,hh,col:[r,g,b]} | {t:'pole',x,z,h} | {t:'flag',x,z,y,w,h,art,yaw}
  setScene(items, overlay) { this.items = items; for (const it of items) if (it.t === 'mesh') this.loadModel(it.key); if (overlay) this.setOverlay(overlay); this.dirty = true; }
  setOverlay(svg) { if (svg === this._svg) return; this._svg = svg; const im = new Image(); const id = ++this._ovId || (this._ovId = 1);
    im.onload = () => { if (id !== this._ovId) return; const w = this.o.ovW, h = Math.round(w * this.o.H / this.o.W); const c = this._oc || (this._oc = document.createElement('canvas')); c.width = w; c.height = h; const x = c.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.ovTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.ovReady = true; this.dirty = true; };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  setCamera(c) { Object.assign(this.cam, c); this.dirty = true; if (this.onFrame) this.onFrame(); }
  diag() { const gl = this.gl; return `cv ${this.cv.width}x${this.cv.height} buf ${gl.drawingBufferWidth}x${gl.drawingBufferHeight} dpr ${window.devicePixelRatio} css ${Math.round(this.cv.getBoundingClientRect().width)}x${Math.round(this.cv.getBoundingClientRect().height)} maxT ${gl.getParameter(gl.MAX_TEXTURE_SIZE)} tiles ${this.tilesN}/${this.tiles.length} aniso ${(gl.getExtension('EXT_texture_filter_anisotropic') && gl.getParameter(gl.getExtension('EXT_texture_filter_anisotropic').MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 0}`; }
  resize() { const r = this.cv.parentElement.getBoundingClientRect(); let d = Math.max(3, window.devicePixelRatio || 1); d = Math.min(d, Math.sqrt(10e6 / Math.max(1, r.width * r.height))); const w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d)); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } this.dirty = true; if (this.onFrame) this.onFrame(); }
  matrices() { const c = this.cam, el = c.el * Math.PI / 180, ya = c.yaw * Math.PI / 180; const eye = [c.x + c.dist * Math.sin(ya) * Math.cos(el), c.dist * Math.sin(el), c.z + c.dist * Math.cos(ya) * Math.cos(el)];
    const asp = this.cv.width / this.cv.height; const P = M.persp(this.o.fov * Math.PI / 180, asp, Math.max(40, c.dist * .06), c.dist * 4.5); const V = M.look(eye, [c.x, 0, c.z], [0, 1, 0]); this.eye = eye; this.vp = M.mul(P, V); this.ivp = M.inv(this.vp); return this.vp; }
  project(x, y, z) { this.matrices(); const p = M.tf(this.vp, [x, y, z, 1]); if (p[3] <= 0) return null; const r = this.cv.getBoundingClientRect(); return { x: (p[0] / p[3] * .5 + .5) * r.width, y: (1 - (p[1] / p[3] * .5 + .5)) * r.height, w: p[3] }; }
  pick(cx, cy, py = 0) { this.matrices(); const r = this.cv.getBoundingClientRect(); const nx = (cx - r.left) / r.width * 2 - 1, ny = 1 - (cy - r.top) / r.height * 2;
    const a = M.tf(this.ivp, [nx, ny, -1, 1]), b = M.tf(this.ivp, [nx, ny, 1, 1]); const A = a.slice(0, 3).map((v) => v / a[3]), B = b.slice(0, 3).map((v) => v / b[3]); const t = (A[1] - py) / (A[1] - B[1]); if (!isFinite(t)) return null; return { x: A[0] + (B[0] - A[0]) * t, z: A[2] + (B[2] - A[2]) * t }; }
  loop() { const f = (t) => { this.raf = requestAnimationFrame(f); this.t = t || 0; if (this.anim && t - (this._lt || 0) > 33) { this._lt = t; this.dirty = true; } if (!this.dirty) return; this.dirty = false; try { this.draw(); } catch (e) { console.error(e); } }; f(); }
  destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cv.remove(); }
  draw() {
    const gl = this.gl, W = this.o.W, H = this.o.H; const vp = this.matrices(); const cam = this.cam;
    // luz
    const L = [-.42, .78, .46]; const ln = Math.hypot(...L); const Ld = L.map((v) => v / ln); const hs = Math.min(3300, Math.max(900, cam.dist * .55)); const ctr = [Math.max(0, Math.min(W, cam.x)), 0, Math.max(0, Math.min(H, cam.z))];
    const lv = M.look([ctr[0] + Ld[0] * 3500, Ld[1] * 3500, ctr[2] + Ld[2] * 3500], ctr, [0, 0, -1]); const lvp = M.mul(M.ortho(-hs, hs, -hs, hs, 200, 8000), lv);
    const draws = this.collect();
    for (const pass of [0, 1]) {
      if (pass === 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, this.SZ, this.SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.colorMask(false, false, false, false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.colorMask(true, true, true, true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.clearColor(.04, .03, .025, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
      if (pass === 1 && this.pS && this.skyTex) { gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.useProgram(this.pS.p); gl.uniformMatrix4fv(this.pS.u.u_ivp, false, this.ivp); gl.uniform2f(this.pS.u.u_res, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.uniform1i(this.pS.u.u_sky, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.skyTex); gl.bindVertexArray(this.emptyVao || (this.emptyVao = gl.createVertexArray())); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.depthMask(true); }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      for (const d of draws) {
        if (pass === 0 && !d.cast) continue; if (pass === 1 && d.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
        const P = d.q ? this.pM : this.pF; gl.useProgram(P.p); const u = P.u;
        gl.uniformMatrix4fv(u.u_vp, false, pass === 0 ? lvp : vp); gl.uniformMatrix4fv(u.u_lvp, false, lvp); gl.uniformMatrix4fv(u.u_m, false, d.m);
        gl.uniform3fv(u.u_L, Ld); gl.uniform3fv(u.u_cam, this.eye); gl.uniform2f(u.u_ctr, W / 2, H / 2);
        gl.uniform1i(u.u_tex, 0); gl.uniform1i(u.u_sh, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pass === 0 ? this.dummy : this.shTex);
        gl.activeTexture(gl.TEXTURE0); if (d.tex) { gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.uniform1i(u.u_mode, 0); } else { gl.uniform1i(u.u_mode, d.mode ?? 1); gl.uniform4fv(u.u_col, d.col || [1, 1, 1, 1]); }
        gl.uniform1f(u.u_recv, d.recv ? 1 : 0); gl.uniform1f(u.u_shin, d.shin || 0); gl.uniform1f(u.u_unit, d.unit || 0); gl.uniform3fv(u.u_tint, d.tint || [1, 1, 1]);
        if (d.q) { gl.uniform3fv(u.u_bmin, d.q.bmin); gl.uniform3fv(u.u_bmax, d.q.bmax); gl.uniform2fv(u.u_uvmin, d.q.umin); gl.uniform2fv(u.u_uvmax, d.q.umax); }
        gl.bindVertexArray(d.g.vao); gl.drawElements(gl.TRIANGLES, d.g.n, d.g.n > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
        if (pass === 1 && d.blend) { gl.disable(gl.BLEND); gl.depthMask(true); }
      }
    }
  }
  collect() {
    const W = this.o.W, H = this.o.H, out = []; const T = 34; const mm = (sx, sy, sz, x, y, z) => { const o = M.id(); o[0] = sx; o[5] = sy; o[10] = sz; o[12] = x; o[13] = y; o[14] = z; return o; };
    out.push({ g: this.geo.box, m: mm(W * 3, 60, H * 3, -W, -T - 60, -H), mode: 2, recv: 1, cast: false });                       // mesa
    out.push({ g: this.geo.box, m: mm(W, T - 2, H, 0, -T, 0), col: [.10, .07, .05, 1], recv: 1, cast: true });                      // canto del tablero
    const full = this.tilesN === this.tiles.length;
    if (!this.hideMap && this.boardTex && !full) out.push({ g: this.quad, m: mm(W, 1, H, 0, 0, 0), tex: this.boardTex, recv: 1, cast: false, shin: .10, unit: 2 });
    for (const tl of this.tiles) if (tl.t && !this.hideMap) out.push({ g: this.quad, m: (() => { const P = 4 * W / 5690, x0 = tl.c * W / 6 - (tl.c ? P : 0), x1 = (tl.c + 1) * W / 6 + (tl.c < 5 ? P : 0), z0 = tl.r * H / 4 - (tl.r ? P : 0), z1 = (tl.r + 1) * H / 4 + (tl.r < 3 ? P : 0); return mm(x1 - x0, 1, z1 - z0, x0, full ? 0 : 0.6, z0); })(), tex: tl.t, recv: 1, cast: false, shin: .10, unit: 2 });
    if (this.ovReady) out.push({ g: this.quad, m: mm(W, 1, H, 0, 1.2, 0), tex: this.ovTex, recv: 0, cast: false, blend: true });
    for (const it of this.items) {
      if (it.t === 'disc') out.push({ g: this.geo.cyl, m: mm(it.r, it.hh || 7, it.r, it.x, 0, it.z), col: [...it.col, 1], recv: 1, cast: true, shin: .25 });
      else if (it.t === 'pole') { out.push({ g: this.geo.cyl, m: mm(2.6, it.h, 2.6, it.x, 0, it.z), col: [.28, .2, .12, 1], recv: 1, cast: true, shin: .2 }); out.push({ g: this.geo.cyl, m: mm(5, 5, 5, it.x, it.h, it.z), col: [.85, .68, .25, 1], recv: 1, cast: true, shin: .6 }); }
      else if (it.t === 'post') out.push({ g: this.geo.cyl, m: mm(it.r, it.h, it.r, it.x, 0, it.z), col: [...it.col, 1], recv: 1, cast: true, shin: .2 });
      else if (it.t === 'flag') { const tx = it.art ? this.tex(it.art) : null; if (tx || it.col) { const fy = (it.yaw || 0) + (it.face ? this.cam.yaw * Math.PI / 180 : 0); const c = Math.cos(fy), s = Math.sin(fy), m = M.id(); m[0] = c * it.w; m[2] = -s * it.w; m[5] = it.h; m[8] = s * it.w; m[10] = c * it.w; m[12] = it.x; m[13] = it.y; m[14] = it.z; out.push(tx ? { g: this.geo.flag, m, tex: tx, recv: 1, cast: true } : { g: this.geo.flag, m, col: [...it.col, 1], recv: 1, cast: true }); } }
      else if (it.t === 'mesh') { const mo = this.models[it.key]; if (!mo || !mo.ready) continue; out.push({ g: { vao: mo.vao, n: mo.n }, q: mo, tex: mo.tex, m: M.model(it.x, it.y || 0, it.z, (it.yaw || 0) + (it.face ? this.cam.yaw * Math.PI / 180 : 0) + (this.o.yaw?.[it.key] || 0) * Math.PI / 180, it.h), recv: 1, cast: true, shin: it.mt ? .04 : .18, unit: it.mt ? 0 : 1, tint: it.tint }); }
    }
    this.anim = false;
    for (const it of this.items) {
      if (it.t === 'ring' || it.t === 'bar') {
        let a = it.a ?? 1; if (it.pulse) { this.anim = true; a *= .6 + .4 * Math.sin(this.t / 230); }
        if (it.t === 'ring') { out.push({ g: this.geo.disc, m: mm(it.r, 1, it.r, it.x, it.y ?? 2.4, it.z), col: [...it.col, a * .30], mode: 3, blend: true }); out.push({ g: this.geo.ring, m: mm(it.r, 1, it.r, it.x, (it.y ?? 2.4) + .3, it.z), col: [...it.col, Math.min(1, a * 1.1)], mode: 3, blend: true }); }
        else { const c = Math.cos(it.yaw), s = Math.sin(it.yaw), m = M.id(); m[0] = c * it.l; m[2] = -s * it.l; m[5] = it.h; m[8] = s * it.w; m[10] = c * it.w; m[12] = it.x - .5 * (c * it.l + s * it.w); m[13] = it.y ?? 2; m[14] = it.z - .5 * (-s * it.l + c * it.w); out.push({ g: this.geo.box, m, col: [...it.col, a], mode: 3, blend: true }); }
      } else if (it.t === 'blk' || it.t === 'card') {
        const tx = it.url ? this.tex(it.url) : null; if (it.url && !tx) continue;
        const m = M.mul(M.tr(it.x, it.y ?? 0, it.z), M.mul(M.ry(it.yaw || 0), M.mul(M.sc(it.w, it.h, it.d), M.tr(-.5, 0, -.5))));
        out.push(tx ? { g: this.geo.box, m, tex: tx, recv: 1, cast: true, shin: .12 } : { g: this.geo.box, m, col: [...it.col, 1], recv: 1, cast: true });
      } else if (it.t === 'slab' || it.t === 'die') {
        const tx = this.plateTex(it.c); let m;
        if (it.t === 'die') { let x = it.x, y = (it.y ?? 0) + it.h / 2, z = it.z, ax = 0, az = 0; const r = it.roll;
          if (r) { const p = Math.min(1, Math.max(0, (performance.now() - r.t0 - r.delay) / r.dur)); if (p < 1) { this.anim = true; const e = 1 - Math.pow(1 - p, 3); x = it.x + (r.fx - it.x) * (1 - e); z = it.z + (r.fz - it.z) * (1 - e);
              y += 330 * Math.pow(1 - p, 2) * Math.abs(Math.cos(p * 5.2)) * (1 - p * .6) + 0; ax = (1 - e) * r.sx; az = (1 - e) * r.sz; if (performance.now() - r.t0 < r.delay) { x = r.fx; z = r.fz; y += 600; } } }
          m = M.mul(M.tr(x, y, z), M.mul(M.ry(it.yaw || 0), M.mul(M.rx(ax), M.mul(M.rz(az), M.mul(M.sc(it.w, it.h, it.d), M.tr(-.5, -.5, -.5)))))); }
        else m = M.mul(M.tr(it.x, it.y ?? 0, it.z), M.mul(M.ry(it.yaw || 0), M.mul(M.sc(it.w, it.h, it.d), M.tr(-.5, 0, -.5))));
        out.push({ g: this.geo.box, m, tex: tx.t, recv: 1, cast: true, shin: .15 });
      } else if (it.t === 'plate') {
        const tx = this.plateTex(it.c); const fy = it.face ? this.cam.yaw * Math.PI / 180 : 0; const h = it.h, w = h * tx.asp;
        const m = M.mul(M.tr(it.x, it.y ?? 2, it.z), M.mul(M.ry(fy), M.mul(M.rx(-(it.lean ?? .42)), M.mul(M.sc(w, h, 3), M.tr(-.5, 0, -.5)))));
        out.push({ g: this.geo.box, m, tex: tx.t, recv: 1, cast: true, shin: .1 });
      }
    }
    out.sort((a, b) => (a.blend ? 1 : 0) - (b.blend ? 1 : 0)); return out;
  }
  plateTex(c) { this.pt = this.pt || {}; if (this.pt[c.k]) return this.pt[c.k]; const gl = this.gl; const segs = c.segs || [], W = Math.max(1, segs.length) * 92 + 24, Hh = 84; const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = Hh * 2; const x = cv.getContext('2d'); x.scale(2, 2);
    const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
    if (c.draw) { cv.width = c.cw; cv.height = c.ch; c.draw(x, c.cw, c.ch); const t = this.mkTex(cv, true); return (this.pt[c.k] = { t, asp: c.cw / c.ch }); }
    if (c.bare) { x.font = '64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(c.bare, W / 2, Hh / 2); }
    else { x.fillStyle = '#d9b25a'; rr(0, 0, W, Hh, 20); x.fill(); x.fillStyle = c.bg || '#17120d'; rr(5, 5, W - 10, Hh - 10, 16); x.fill(); if (c.bg) { const gr = x.createLinearGradient(0, 5, 0, Hh - 5); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = gr; rr(5, 5, W - 10, Hh - 10, 16); x.fill(); }
      segs.forEach((sg, i) => { const cx = 12 + i * 92 + 30, cy = Hh / 2; x.fillStyle = sg.col || '#e8e2d2'; x.strokeStyle = '#000'; x.lineWidth = 3;
        if (sg.i === 'r') { x.beginPath(); x.arc(cx, cy, 15, 0, 7); x.fill(); x.stroke(); } else if (sg.i === 'e') { x.beginPath(); x.moveTo(cx, cy - 19); x.lineTo(cx + 16, cy); x.lineTo(cx, cy + 19); x.lineTo(cx - 16, cy); x.closePath(); x.fillStyle = '#e8c15a'; x.fill(); x.stroke(); }
        else if (sg.i === 'l') { x.fillStyle = '#e0603f'; x.fillRect(cx - 12, cy - 18, 3.5, 36); x.beginPath(); x.moveTo(cx - 9, cy - 18); x.lineTo(cx + 14, cy - 9); x.lineTo(cx - 9, cy); x.closePath(); x.fill(); } else { x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#c9a8e8'; x.fillText('☠', cx, cy + 2); }
        x.font = 'bold 44px system-ui, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(String(sg.n), cx + 24, cy + 2); }); }
    const t = this.mkTex(cv, true); return (this.pt[c.k] = { t, asp: W / Hh }); }
}
