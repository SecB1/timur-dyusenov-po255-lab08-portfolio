// Геометрия и освещение. Оси X, Y направлены вправо и вверх, Z — к зрителю.
const Sculpture = (() => {
  const { sin, cos, PI, sqrt, abs, max, min } = Math;
  const tau = PI * 2;
  const unit = ([x,y,z]) => {
    const d = Math.hypot(x,y,z) || 1;
    return [x/d,y/d,z/d];
  };
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];

  // Осевая линия трубки и её радиус в каждой точке.
  function spine(id, t) {
    if (id === 0) {
      return [1.12*sin(t)+2.28*sin(2*t), 1.12*cos(t)-2.28*cos(2*t), -1.03*sin(3*t),
        .810 + .113*cos(3*t+.8)];
    }
    if (id === 1) {
      const r = 2.35 + .36*cos(4*t);
      return [r*cos(t),r*sin(t),1.19*sin(4*t),.86+.18*sin(4*t-.6)];
    }
    const r = 1.95 + .96*cos(5*t);
    return [r*cos(2*t),r*sin(2*t),1.05*sin(5*t),.565+.09*sin(5*t)];
  }

  function mesh(id) {
    const steps = id === 2 ? 384 : 288;
    const sides = 64;
    const count = steps*sides;
    const points = [];
    const samples = Array.from({length:72}, (_,i)=>spine(id,tau*i/72));
    let radius = 0;
    for (let i=0; i<steps; i++) {
      const t = tau*i/steps;
      const p = spine(id,t);
      const tangent = unit(sub(spine(id,t+.001),spine(id,t-.001)));
      const a = unit(cross(tangent,[0,0,1]));
      const b = cross(tangent,a);
      for (let j=0; j<sides; j++) {
        const u = tau*j/sides;
        const r = p[3]*(1+.106*cos(2*u+3*t)+.048*cos(3*u-3*t)+.018*sin(5*u+6*t)+.004*cos(9*u-6*t));
        const v = [0,1,2].map(k => p[k]+r*(cos(u)*a[k]+sin(u)*b[k]));
        points.push(v);
        radius = max(radius,Math.hypot(...v));
      }
    }
    const index = (i,j) => (i+steps)%steps*sides + (j+sides)%sides;
    const vertices = new Float32Array(count*7);
    const faces = new Uint16Array(count*6);
    for (let i=0; i<steps; i++) {
      for (let j=0; j<sides; j++) {
        const k = index(i,j), v = points[k];
        const du = sub(points[index(i,j+1)],points[index(i,j-1)]);
        const dt = sub(points[index(i+1,j)],points[index(i-1,j)]);
        const n = unit(cross(du,dt));
        // Близкие участки модели заслоняют часть света в изгибах.
        let occlusion = 0;
        for (const p of samples) {
          const x = p[0]-v[0], y = p[1]-v[1], z = p[2]-v[2];
          const d2 = x*x+y*y+z*z;
          const exposure = max(0,x*n[0]+y*n[1]+z*n[2]+p[3]*.24);
          occlusion += exposure*p[3]/(d2*d2);
        }
        const light = 1/(1+.48*occlusion);
        vertices.set([v[0]/radius,v[1]/radius,v[2]/radius,...n,light],k*7);
        const right = index(i,j+1), top = index(i+1,j);
        faces.set([k,right,top,right,index(i+1,j+1),top],k*6);
      }
    }
    return {vertices,faces};
  }

  // Карта отражений: каждой нормали соответствует цвет металлической поверхности.
  function metal(size=512) {
    const map = new Uint8ClampedArray(size*size*4);
    const colors = [
      [-1,16,10,35],[-.82,35,17,90],[-.65,75,39,212],
      [-.60,162,113,255],[-.53,248,210,255],[-.44,102,63,232],
      [-.38,43,18,105],[-.24,8,6,21],[-.17,13,9,32],
      [-.134,64,29,148],[-.10,245,108,246],[-.084,255,222,252],
      [-.065,157,106,247],[-.02,40,20,97],[.08,13,8,29],
      [.18,20,17,46],[.19,100,90,164],[.23,214,215,255],
      [.32,252,249,255],[.45,210,209,233],[.68,89,85,136],
      [.78,22,15,51],[.81,123,107,170],[.88,241,233,255],[1,147,129,194]
    ];
    for (let i=0;i<size*size;i++) {
      const x=(i%size+.5)*2/size-1, y=1-((i/size|0)+.5)*2/size;
      const z=sqrt(max(0,1-x*x-y*y));
      const X=2*x*z, Y=2*y*z, Z=2*z*z-1;
      const h=min(1,max(-1,Y+.28*X+.15*Z+.10*sin(4*X+1.7*Z)*cos(2*Y)+.016*cos(10*X-3*Y)+.009*sin(23*X+4*Z)));
      let k=1;
      while(h>colors[k][0]) k++;
      const a=colors[k-1], b=colors[k], t=(h-a[0])/(b[0]-a[0]);
      const panel=max(0,1-abs(X+.84-.36*Y+.04*sin(8*Y))*9);
      const white=panel*panel*235 + 182*max(0,1-abs(X-.825-.42*Y)*12)*max(0,1+Z);
      const edge=195*Math.pow(1-z,5);
      const blue=max(0,(X-.56)*2.3)*max(0,1-abs(Y)*2);
      const shine=max(0,1-abs(x+.55)*2)*max(0,y+.15);
      for (let c=0;c<3;c++) {
        const base=a[c+1]+(b[c+1]-a[c+1])*t;
        map[4*i+c]=base+white+edge+shine*72+blue*[25,40,151][c];
      }
      map[4*i+3]=255;
    }
    return {map,size};
  }

  function rotation(x,y,z) {
    const a=cos(x), b=sin(x), c=cos(y), d=sin(y), e=cos(z), f=sin(z);
    return new Float64Array([
      e*c, f*c, -d, e*d*b-f*a, f*d*b+e*a, c*b, e*d*a+f*b, f*d*a-e*b, c*a
    ]);
  }

  // Поворот в осях экрана: движение вправо остаётся движением вправо
  // даже после того, как сама фигура сделала пол-оборота.
  function combine(a,b) {
    const result=new Float64Array(9);
    for (let col=0; col<9; col+=3) {
      for (let row=0; row<3; row++) {
        result[col+row]=a[row]*b[col]+a[row+3]*b[col+1]+a[row+6]*b[col+2];
      }
    }
    return result;
  }

  // Программный 3D-рендерер для браузеров без WebGL. Глубина хранится для каждого пикселя.
  function software(width,{map,size}) {
    const depth = new Float32Array(width*width);
    const pixels = new Uint8ClampedArray(width*width*4);
    const projected = new Float32Array(65536*6);
    function draw({vertices:v,faces},m,scale) {
      depth.fill(-2);
      pixels.fill(0);
      const p = projected, half = width/2, s = half*scale;
      for (let i=0,j=0;i<v.length;i+=7,j+=6) {
        const x=v[i], y=v[i+1], z=v[i+2], a=v[i+3], b=v[i+4], c=v[i+5];
        p[j]=half+s*(x*m[0]+y*m[3]+z*m[6]);
        p[j+1]=half-s*(x*m[1]+y*m[4]+z*m[7]);
        p[j+2]=x*m[2]+y*m[5]+z*m[8];
        p[j+3]=(1+a*m[0]+b*m[3]+c*m[6])*.5*size;
        p[j+4]=(1-a*m[1]-b*m[4]-c*m[7])*.5*size;
        p[j+5]=v[i+6];
      }
      for(let i=0;i<faces.length;i+=3) {
        const a=6*faces[i], b=6*faces[i+1], c=6*faces[i+2];
        const x=p[a], y=p[a+1], ux=p[b]-x, uy=p[b+1]-y, vx=p[c]-x, vy=p[c+1]-y;
        const det=ux*vy-uy*vx;
        if(det>=0) continue;
        const l=max(0,Math.ceil(x+min(0,ux,vx))), r=min(width-1,x+max(0,ux,vx));
        const t=max(0,Math.ceil(y+min(0,uy,vy))), d=min(width-1,y+max(0,uy,vy));
        for(let j=t;j<=d;j++) for(let k=l;k<=r;k++) {
          const U=((k-x)*vy-(j-y)*vx)/det, V=((j-y)*ux-(k-x)*uy)/det, W=1-U-V;
          if(U<0||V<0||W<0) continue;
          const id=j*width+k, z=W*p[a+2]+U*p[b+2]+V*p[c+2];
          if(z<depth[id]) continue;
          depth[id]=z;
          const tx=W*p[a+3]+U*p[b+3]+V*p[c+3], ty=W*p[a+4]+U*p[b+4]+V*p[c+4];
          const light=W*p[a+5]+U*p[b+5]+V*p[c+5];
          const pos=4*((ty|0)*size+(tx|0));
          pixels[4*id]=map[pos]*light;
          pixels[4*id+1]=map[pos+1]*light;
          pixels[4*id+2]=map[pos+2]*light;
          pixels[4*id+3]=255;
        }
      }
      return pixels;
    }
    return draw;
  }

  // На видеокарте один и тот же меш поворачивается матрицей без пересчёта геометрии.
  function graphics(gl, {map,size}) {
    const program = gl.createProgram();
    function shader(type,source) {
      const part = gl.createShader(type);
      gl.shaderSource(part,source);
      gl.compileShader(part);
      if (!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
      gl.attachShader(program,part);
      gl.deleteShader(part);
    }
    shader(gl.VERTEX_SHADER,`
      attribute vec3 position, normal;
      attribute float brightness;
      uniform mat3 rotation;
      uniform float scale;
      varying vec3 n;
      varying float light;
      void main(){
        vec3 point = rotation*position;
        gl_Position = vec4(point.xy*scale, -point.z, 1.0);
        n = rotation*normal;
        light = brightness;
      }`);
    shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      uniform sampler2D metal;
      varying vec3 n;
      varying float light;
      void main(){
        vec2 uv = normalize(n).xy * vec2(0.5,-0.5) + 0.5;
        gl_FragColor = vec4(texture2D(metal,uv).rgb*light,1.0);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const matrix = gl.getUniformLocation(program,'rotation');
    const zoom = gl.getUniformLocation(program,'scale');
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(map.buffer));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    for (const [name,length,offset] of [['position',3,0],['normal',3,12],['brightness',1,24]]) {
      const loc = gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,length,gl.FLOAT,false,28,offset);
    }
    let current;
    return (model,m,s) => {
      if (model !== current) {
        gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.faces,gl.STATIC_DRAW);
        current = model;
      }
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(matrix,false,m);
      gl.uniform1f(zoom,s);
      gl.drawElements(gl.TRIANGLES,model.faces.length,gl.UNSIGNED_SHORT,0);
    };
  }

  function create(canvas) {
    const models = [], material = metal();
    let gl;
    try {
      gl = canvas.getContext('webgl',{alpha:true,antialias:true,failIfMajorPerformanceCaveat:true});
    } catch {}
    let render;
    const ctx = gl ? null : canvas.getContext('2d');
    if (gl) render = graphics(gl,material);
    function resize() {
      const w = canvas.getBoundingClientRect().width;
      const pixels = Math.min(gl?1200:632, Math.round(w*max(1.35,devicePixelRatio)));
      if (canvas.width === pixels && render) return;
      canvas.width=canvas.height=pixels;
      if (ctx) {
        const draw=software(pixels, material);
        const img = ctx.createImageData(pixels,pixels);
        render = (model,m,s) => {
          img.data.set(draw(model,m,s));
          ctx.putImageData(img,0,0);
        };
      }
    }
    resize();
    canvas.addEventListener('webglcontextlost', e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored', ()=>{ render=graphics(gl,material); resize(); });
    return {
      resize,
      fps:gl?60:32,
      paint(id,x,y,z,s,view) {
        if (!models[id]) models[id]=mesh(id);
        render(models[id], new Float32Array(combine(view,rotation(x,y,z))), s);
      }
    };
  }
  return {create,mesh,metal,rotation,combine,software};
})();
