/**
 * The enclave: a raymarched glass monolith in one fragment shader (raw WebGL 1).
 *
 * A rounded slab of glass (IOR 1.45, with R/G/B refracted at slightly different
 * indices) stands in a dark studio lit by a violet-to-pink key softbox, a cool
 * rim strip and a violet back strip. Rays refract in, bounce internally up to
 * twice, and refract out. Inside sits the model: a small luminous core. Three
 * prompt beams arrive from the left, bend by Snell's law as they cross the
 * glass, and reach the core; one answer beam leaves. Nothing else does.
 *
 * Everything is analytic (no noise, no sampling), so a frame is clean at any
 * resolution. The pointer turns the slab on a spring, scrolling turns it
 * face-on and smaller, and the canvas renders only while it is on screen.
 */

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uOff;
uniform float uZoom;
uniform float uYaw;
uniform float uPitch;
uniform float uBeamX;
uniform float uBeamGain;
uniform vec3 uA[4];
uniform vec3 uE[4];

const float IOR=1.45;
const vec3 HB=vec3(.38,.92,.2);
const float RR=.05;
const vec3 CORE=vec3(0.,.06,0.);
const float CR=.062;
const float FOC=4.;
const vec3 CAM=vec3(0.,0.,12.);
const vec3 VIO=vec3(.2,.107,1.);
const vec3 PNK=vec3(1.,.195,.69);
const vec3 KEY=vec3(-.55,.45,.7);

vec3 ry(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
vec3 rx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 toW(vec3 d){return rx(ry(d,uYaw),uPitch);}
vec3 toL(vec3 d){return ry(rx(d,-uPitch),-uYaw);}

float sdf(vec3 p){vec3 q=abs(p)-HB+RR;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-RR;}
vec3 nrm(vec3 p){
  const vec2 k=vec2(1.,-1.);const float e=.0006;
  return normalize(k.xyy*sdf(p+k.xyy*e)+k.yyx*sdf(p+k.yyx*e)+k.yxy*sdf(p+k.yxy*e)+k.xxx*sdf(p+k.xxx*e));
}
vec2 boxHit(vec3 ro,vec3 rd,vec3 b){
  vec3 m=1./(rd+vec3(1e-7));vec3 n=m*ro;vec3 k=abs(m)*b;
  vec3 t1=-n-k;vec3 t2=-n+k;
  float tn=max(max(t1.x,t1.y),t1.z);float tf=min(min(t2.x,t2.y),t2.z);
  if(tn>tf||tf<0.)return vec2(-1.);
  return vec2(tn,tf);
}

float rect(vec2 uv,vec2 size,float soft){vec2 q=abs(uv)-size;float d=length(max(q,0.))+min(max(q.x,q.y),0.);return 1.-smoothstep(-soft,soft,d);}
float strip(vec3 d,vec3 f,vec2 size,float soft){
  f=normalize(f);vec3 r=normalize(cross(vec3(0.,1.,0.),f));vec3 u=cross(f,r);
  float w=dot(d,f);if(w<=0.)return 0.;
  return rect(vec2(dot(d,r),dot(d,u))/w,size,soft);
}

// the studio, in world space: a violet-to-pink key softbox front left, a cool
// face fill front right, a cool rim strip behind right, a violet strip behind left
vec3 env(vec3 d,float sharp){
  vec3 c=vec3(.0027,.0026,.0034)+vec3(.003,.0025,.008)*smoothstep(-.2,.9,d.y);
  vec3 kf=normalize(KEY);vec3 kr=normalize(cross(vec3(0.,1.,0.),kf));vec3 ku=cross(kf,kr);
  float kw=dot(d,kf);
  if(kw>0.){vec2 uv=vec2(dot(d,kr),dot(d,ku))/kw;c+=rect(uv,vec2(.6,.3),.08)*mix(VIO,PNK,smoothstep(-.6,.6,uv.x))*2.6;}
  c+=strip(d,vec3(.62,.2,.76),vec2(.3,.45),.14)*vec3(.55,.6,.78)*.55;
  // after internal bounces the narrow strips would alias into sparkle; widen them
  float so=mix(.25,.05,sharp);
  c+=strip(d,vec3(.85,.2,-.5),vec2(.12,.9),so)*vec3(.62,.78,1.)*mix(1.6,4.,sharp);
  c+=strip(d,vec3(-.9,.1,-.4),vec2(.1,.9),so)*VIO*mix(1.2,3.,sharp);
  c+=smoothstep(.6,.99,d.y)*vec3(.45,.43,.55)*.35;
  return c;
}

// closest approach of a ray (t in [0,tmax]) to segment a-b: (distance, s along the segment)
vec2 rs(vec3 ro,vec3 rd,float tmax,vec3 a,vec3 b){
  vec3 u=b-a;vec3 w=ro-a;
  float du=dot(rd,u),uu=dot(u,u),dw=dot(rd,w),uw=dot(u,w);
  float den=du*du-uu;
  float s=den<-1e-7?clamp((dw*du-uw)/den,0.,1.):0.;
  float t=clamp(dot(rd,a+u*s-ro),0.,tmax);
  s=clamp(dot(ro+rd*t-a,u)/uu,0.,1.);
  return vec2(length(ro+rd*t-(a+u*s)),s);
}
float line(float dist,float pw){float w=.0032;float w2=w*w+pw*pw;return (w/sqrt(w2))*exp(-dist*dist/w2)+.035*exp(-dist/(.02+pw));}
// a comet travelling along a beam: sharp head, short tail
float comet(float u,float ph,float len){float x=(u-ph)*len;return x>0.?exp(-x*x/.0016):exp(x/.3);}

float phase(int i){return fract(uTime*.2+float(i)*.333);}

// light emitted inside the glass along a path: the core, and the inner beam segments
vec3 inner(vec3 ro,vec3 rd,float tmax,float pw){
  vec3 c=vec3(0.);
  float flare=0.;
  for(int i=0;i<3;i++){
    vec3 E=uE[i];float lo=length(E-uA[i]);float li=length(CORE-E);float L=lo+li;
    vec2 h=rs(ro,rd,tmax,E,CORE);
    float u=(lo+h.y*li)/L;float ph=phase(i);
    c+=mix(vec3(.72,.66,1.),vec3(1.),.4)*line(h.x,pw)*(.14+1.4*comet(u,ph,L));
    flare+=exp(-pow((1.-ph)*9.,2.))+exp(-ph*14.);
  }
  {
    vec3 E=uE[3];float li=length(E-CORE);float lo=length(uA[3]-E);float L=lo+li;
    vec2 h=rs(ro,rd,tmax,CORE,E);
    float u=h.y*li/L;float ph=fract(uTime*.2+.5);
    c+=mix(PNK,vec3(1.),.25)*line(h.x,pw)*(.14+1.6*comet(u,ph,L));
  }
  float s=clamp(dot(CORE-ro,rd),0.,tmax);
  float d=length(ro+rd*s-CORE);
  float pulse=.82+.12*sin(uTime*1.25)+.35*min(flare,1.);
  float body=1.-smoothstep(CR*.72,CR,d);
  float halo=exp(-d*d/(CR*CR*3.5))*.45+.0007/(d*d+.0022);
  c+=(mix(vec3(.85,.75,1.),vec3(1.),.6)*body*2.4+mix(VIO,PNK,.3)*halo)*pulse;
  return c;
}

vec3 shade(vec3 P,vec3 rd,float pw){
  vec3 n=nrm(P);
  float ci=clamp(-dot(rd,n),0.,1.);
  float F=.034+.966*pow(1.-ci,5.);
  vec3 rw=toW(reflect(rd,n));
  vec3 col=env(rw,1.)*F+vec3(1.,.9,1.)*pow(max(dot(rw,normalize(KEY)),0.),900.)*5.;

  vec3 d=refract(rd,n,1./IOR);
  vec3 p=P-n*.002;
  vec3 acc=vec3(0.);float len=0.;vec3 tr=vec3(0.);
  for(int b=0;b<3;b++){
    float t=0.;
    for(int i=0;i<48;i++){float dd=-sdf(p+d*t);if(dd<.0004&&t>.01)break;t+=max(dd,.003);}
    vec3 q=p+d*t;
    acc+=inner(p,d,t,pw);
    len+=t;
    vec3 n2=nrm(q);
    vec3 g=refract(d,-n2,IOR);
    if(dot(g,g)>0.||b==2){
      if(dot(g,g)==0.)g=reflect(d,-n2);
      vec3 r=refract(d,-n2,IOR-.03);vec3 bl=refract(d,-n2,IOR+.03);
      if(dot(r,r)==0.)r=g;if(dot(bl,bl)==0.)bl=g;
      float sh=b==0?1.:0.;
      tr=vec3(env(toW(r),sh).r,env(toW(g),sh).g,env(toW(bl),sh).b);
      break;
    }
    d=reflect(d,-n2);p=q-n2*.002;
  }
  vec3 absorb=exp(-len*vec3(.55,.7,.25));
  float pulse=.85+.12*sin(uTime*1.25);
  vec3 trapped=mix(VIO,PNK,.25)*(.55*pow(1.-ci,3.)+.05)*exp(-length(P-CORE)*1.6)*pulse;
  return col+(1.-F)*(tr*absorb+acc)+trapped;
}

vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  vec3 rdw=normalize(vec3(uv-uOff,-FOC));
  vec3 ro=toL(CAM)/uZoom;vec3 rd=toL(rdw);
  float pa=1./(uRes.y*FOC);
  vec3 col=vec3(0.);float alpha=0.;float tHit=1e9;

  vec2 bb=boxHit(ro,rd,HB+.01);
  if(bb.y>0.){
    float t=max(bb.x,0.);float best=1e9;float bt=t;bool hit=false;
    for(int i=0;i<80;i++){
      float d=sdf(ro+rd*t);
      float k=d/(t*pa);
      if(k<best){best=k;bt=t;}
      if(d<.0002){hit=true;bt=t;break;}
      t+=d;if(t>bb.y)break;
    }
    float cov=hit?1.:1.-smoothstep(0.,1.,best);
    if(cov>0.){
      col=shade(ro+rd*bt,rd,length(CAM)/uZoom*pa)*cov;
      alpha=cov;tHit=bt;
    }
  }

  // beams in the air: in front of the glass only, fading in from the left
  float pw=length(CAM)/uZoom*pa;
  vec3 bc=vec3(0.);
  for(int i=0;i<3;i++){
    vec3 A=uA[i];vec3 E=uE[i];float lo=length(E-A);float L=lo+length(CORE-E);
    vec2 h=rs(ro,rd,tHit,A,E);
    float u=h.y*lo/L;
    bc+=mix(vec3(.72,.66,1.),vec3(1.),.4)*line(h.x,pw)*(.14+1.4*comet(u,phase(i),L))*smoothstep(0.,.7,h.y);
  }
  {
    vec3 E=uE[3];vec3 A=uA[3];float li=length(E-CORE);float lo=length(A-E);float L=lo+li;
    vec2 h=rs(ro,rd,tHit,E,A);
    float u=(li+h.y*lo)/L;
    bc+=mix(PNK,vec3(1.),.25)*line(h.x,pw)*(.14+1.6*comet(u,fract(uTime*.2+.5),L))*(1.-smoothstep(.3,1.,h.y));
  }
  col+=bc*uBeamGain*smoothstep(uBeamX,uBeamX+.2,uv.x);

  col=pow(aces(col*1.15),vec3(1./2.2));
  alpha=clamp(max(alpha,max(col.r,max(col.g,col.b))),0.,1.);
  gl_FragColor=vec4(col,alpha);
}`;

type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a: V3): V3 => mul(a, 1 / Math.hypot(...a));

const IOR = 1.45;
const HX = 0.38;
const CORE: V3 = [0, 0.06, 0];

/**
 * Beam geometry in the slab's own space. Each prompt enters through the left
 * face and runs straight to the core; its direction in the air follows from
 * Snell's law (the tangential component grows by the index), so the bend at
 * the surface is the physical one. The answer leaves the same way, reversed.
 */
const beams = (): { A: number[]; E: number[] } => {
	const air = (inside: V3, sign: number): V3 => {
		const ty = inside[1] * IOR;
		const tz = inside[2] * IOR;
		const nx = Math.sqrt(Math.max(0, 1 - ty * ty - tz * tz));
		return [sign * nx, ty, tz];
	};
	const entries: V3[] = [
		[-HX, 0.25, 0],
		[-HX, 0.07, 0.05],
		[-HX, -0.1, -0.04],
	];
	const A: number[] = [];
	const E: number[] = [];
	for (const e of entries) {
		const dIn = norm(sub(CORE, e));
		const dOut = air(dIn, 1);
		A.push(...add(e, mul(dOut, -1.45)));
		E.push(...e);
	}
	const exit: V3 = [-HX, -0.2, 0.02];
	const dIn = norm(sub(exit, CORE));
	const dOut = air(dIn, -1);
	A.push(...add(exit, mul(dOut, 1.15)));
	E.push(...exit);
	return { A, E };
};

export interface EnclaveLayout {
	/** object centre, in px relative to the canvas */
	x: number;
	y: number;
	/** on-screen height of the slab, px */
	height: number;
	/** canvas x (px) left of which beams fade out */
	beamX: number;
	beamGain: number;
	yaw: number;
	pitch: number;
}

interface Opts {
	still: boolean;
	target: HTMLElement;
	layout: (w: number, h: number) => EnclaveLayout;
	/** 0 at the top of the page, 1 once the slab should be face-on and small */
	scroll: () => number;
}

export function enclave(canvas: HTMLCanvasElement, opts: Opts): boolean {
	const gl = canvas.getContext("webgl", {
		alpha: true,
		premultipliedAlpha: true,
		antialias: false,
		depth: false,
		stencil: false,
		powerPreference: "high-performance",
	});
	if (!gl) return false;
	const sh = (type: number, src: string): WebGLShader | null => {
		const s = gl.createShader(type);
		if (!s) return null;
		gl.shaderSource(s, src);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
			console.warn("[enclave]", gl.getShaderInfoLog(s));
			return null;
		}
		return s;
	};
	const vs = sh(gl.VERTEX_SHADER, VERT);
	const fs = sh(gl.FRAGMENT_SHADER, FRAG);
	const prog = gl.createProgram();
	if (!vs || !fs || !prog) return false;
	gl.attachShader(prog, vs);
	gl.attachShader(prog, fs);
	gl.linkProgram(prog);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
	gl.useProgram(prog);

	const buf = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buf);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	const loc = gl.getAttribLocation(prog, "a");
	gl.enableVertexAttribArray(loc);
	gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

	const U = (n: string) => gl.getUniformLocation(prog, n);
	const u = {
		res: U("uRes"),
		time: U("uTime"),
		off: U("uOff"),
		zoom: U("uZoom"),
		yaw: U("uYaw"),
		pitch: U("uPitch"),
		beamX: U("uBeamX"),
		beamGain: U("uBeamGain"),
		A: U("uA"),
		E: U("uE"),
	};
	const geo = beams();
	gl.uniform3fv(u.A, new Float32Array(geo.A));
	gl.uniform3fv(u.E, new Float32Array(geo.E));

	// ---- size and adaptive resolution --------------------------------------------
	let cssW = 0;
	let cssH = 0;
	let quality = 1;
	let layout = opts.layout(1, 1);
	const size = (): void => {
		const r = canvas.getBoundingClientRect();
		if (!r.width || !r.height) return;
		cssW = r.width;
		cssH = r.height;
		const dpr = Math.min(2, Math.max(1.5, (window.devicePixelRatio || 1) * 1.5)) * quality;
		canvas.width = Math.max(1, Math.round(cssW * dpr));
		canvas.height = Math.max(1, Math.round(cssH * dpr));
		gl.viewport(0, 0, canvas.width, canvas.height);
		layout = opts.layout(cssW, cssH);
	};

	// ---- pointer, on a spring ----------------------------------------------------
	const spring = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
	const onMove = (e: PointerEvent): void => {
		if (e.pointerType === "touch") return;
		spring.tx = (e.clientX / window.innerWidth - 0.5) * 2;
		spring.ty = (e.clientY / window.innerHeight - 0.5) * 2;
	};
	const onLeave = (): void => {
		spring.tx = 0;
		spring.ty = 0;
	};
	if (!opts.still) {
		opts.target.addEventListener("pointermove", onMove, { passive: true });
		opts.target.addEventListener("pointerleave", onLeave);
	}

	const draw = (time: number): void => {
		const k = opts.still ? 0 : Math.min(1, Math.max(0, opts.scroll()));
		const e = 1 - Math.pow(1 - k, 3);
		const s = canvas.height / cssH;
		const zoomPx = layout.height * (1 - 0.3 * e);
		// at zoom 1 the slab spans 0.6 of the canvas height
		const zoom = zoomPx / (0.6 * cssH);
		gl.uniform2f(u.res, canvas.width, canvas.height);
		gl.uniform1f(u.time, time);
		gl.uniform2f(u.off, (layout.x - cssW / 2) / cssH, -(layout.y - cssH / 2) / cssH);
		gl.uniform1f(u.zoom, zoom);
		gl.uniform1f(u.yaw, layout.yaw * (1 - e) + spring.x * 0.075);
		gl.uniform1f(u.pitch, layout.pitch * (1 - e) - spring.y * 0.05);
		gl.uniform1f(u.beamX, (layout.beamX * s - canvas.width / 2) / canvas.height);
		gl.uniform1f(u.beamGain, layout.beamGain * (1 - 0.6 * e));
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};

	let visible = false;
	let raf = 0;
	let last = performance.now();
	let clock = 0;
	let shown = false;
	let warm = 0;
	let slowT = 0;
	let fastT = 0;
	let frameAvg = 16;
	const T0 = 2.2;
	const frame = (now: number): void => {
		raf = 0;
		if (!visible || document.hidden) return;
		const raw = (now - last) / 1000;
		const dt = Math.min(0.1, raw);
		last = now;
		clock += Math.min(dt, 0.05);
		// spring: slightly under-damped, so the slab settles with weight
		for (const ax of ["x", "y"] as const) {
			const v = ax === "x" ? "vx" : "vy";
			const t = ax === "x" ? "tx" : "ty";
			const a = 38 * (spring[t] - spring[ax]) - 9 * spring[v];
			spring[v] += a * Math.min(dt, 0.033);
			spring[ax] += spring[v] * Math.min(dt, 0.033);
		}
		draw(T0 + clock);
		if (!shown) {
			shown = true;
			canvas.classList.add("on");
		}
		// adaptive resolution: after the first frames (shader warm-up), step down once
		// frames have run long for over half a second, and back up after four calm ones
		if (++warm > 6) {
			frameAvg += (raw * 1000 - frameAvg) * 0.2;
			if (frameAvg > 24) {
				slowT += raw;
				if (slowT > 0.6 && quality > 0.4) {
					quality = Math.max(0.4, quality * 0.72);
					slowT = 0;
					warm = 0;
					frameAvg = 16;
					size();
				}
			} else slowT = 0;
			if (frameAvg < 11 && quality < 1) {
				fastT += raw;
				if (fastT > 4) {
					quality = Math.min(1, quality * 1.2);
					fastT = 0;
					size();
				}
			} else fastT = 0;
		}
		raf = requestAnimationFrame(frame);
	};
	const start = (): void => {
		if (raf || opts.still) return;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};

	new ResizeObserver(() => {
		size();
		if (opts.still) draw(T0);
	}).observe(canvas);
	size();
	new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) start();
	}).observe(canvas);
	document.addEventListener("visibilitychange", () => {
		if (!document.hidden && visible) start();
	});
	if (opts.still) {
		draw(T0);
		canvas.classList.add("on");
	}
	return true;
}
