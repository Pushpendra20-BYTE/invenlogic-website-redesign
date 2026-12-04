/**
 * Lightweight WebGL "aurora" background for the hero.
 * - Single full-screen triangle + fbm noise fragment shader (~3 KB).
 * - Renders at reduced resolution (scale 0.5, DPR capped at 1) – visually soft anyway.
 * - Pauses when off-screen or tab hidden. Falls back silently to CSS gradient.
 */
const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `
precision mediump float;
uniform vec2 r; uniform float t; uniform vec2 m;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 R=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){v+=a*n(p);p=R*p*2.02;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r; vec2 p=uv; p.x*=r.x/r.y;
  float T=t*.045;
  vec2 q=vec2(fbm(p*1.6+T),fbm(p*1.6-T+4.2));
  vec2 w=vec2(fbm(p*1.3+q*2.2+vec2(1.7,9.2)+T*1.4),fbm(p*1.3+q*2.2+vec2(8.3,2.8)-T));
  float f=fbm(p*1.2+w*1.8);
  vec3 ink=vec3(.027,.043,.102);
  vec3 blue=vec3(.18,.42,1.);
  vec3 green=vec3(.13,.76,.56);
  vec3 col=ink;
  col=mix(col,blue*.75,smoothstep(.35,.85,f)*(1.-uv.y*.55));
  col=mix(col,green*.6,smoothstep(.55,.95,w.x)*smoothstep(.2,.9,uv.y)*.75);
  float md=length((uv-m)*vec2(r.x/r.y,1.));
  col+=blue*.22*exp(-md*3.5);
  // beams
  float beam=smoothstep(.0,.9,1.-abs(uv.x-.5-sin(T*3.)*.15)*2.2)*smoothstep(.2,1.,uv.y);
  col+=vec3(.25,.4,.9)*beam*.12;
  col*=.55+.45*smoothstep(0.,.7,uv.y);
  gl_FragColor=vec4(col,1.);
}`;

export function initHeroGL(canvas) {
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
  if (!gl) return;
  // Skip on software rasterizers (no GPU) – the CSS gradient fallback stays
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) return;
  if (navigator.deviceMemory && navigator.deviceMemory < 3) return;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uR = gl.getUniformLocation(prog, 'r');
  const uT = gl.getUniformLocation(prog, 't');
  const uM = gl.getUniformLocation(prog, 'm');

  const SCALE = window.innerWidth < 768 ? 0.35 : 0.5;
  const mouse = { x: 0.5, y: 0.7, tx: 0.5, ty: 0.7 };
  let visible = true;
  let raf = 0;
  const start = performance.now();

  const resize = () => {
    const w = Math.max(1, Math.floor(canvas.clientWidth * SCALE));
    const h = Math.max(1, Math.floor(canvas.clientHeight * SCALE));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(uR, w, h);
  };

  const minDt = window.innerWidth < 768 ? 33 : 0; // ~30fps cap on phones
  let lastT = 0;
  const frame = (now) => {
    raf = 0;
    if (!visible || document.hidden) return;
    if (minDt && now - lastT < minDt) { raf = requestAnimationFrame(frame); return; }
    lastT = now;
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;
    gl.uniform1f(uT, (now - start) / 1000);
    gl.uniform2f(uM, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    raf = requestAnimationFrame(frame);
  };
  const play = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.tx = (e.clientX - rect.left) / rect.width;
    mouse.ty = 1 - (e.clientY - rect.top) / rect.height;
  }, { passive: true });
  document.addEventListener('visibilitychange', play);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play(); }).observe(canvas);

  canvas.style.opacity = '0';
  canvas.style.transition = 'opacity 1.2s ease';
  requestAnimationFrame(() => { canvas.style.opacity = '.9'; });
  play();
}
