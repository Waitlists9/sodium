import { useEffect, useRef } from "react";

interface WebGLContext {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  startTime: number;
  animationId: number;
}

const vertexShaderSource = `#version 300 es
precision highp float;
in vec3 aVertexPosition;
in vec2 aTextureCoord;
out vec2 vTextureCoord;

void main() {
  gl_Position = vec4(aVertexPosition, 1.0);
  vTextureCoord = aTextureCoord;
}`;

const fragmentShaderSource = `#version 300 es
precision highp float;
in vec2 vTextureCoord;
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uMousePos;

out vec4 fragColor;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

// PCG hash for high-quality randomness
uvec2 pcg2d(uvec2 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.y * 1664525u + 1013904223u;
  v.y += v.x * v.x * 1664525u + 1013904223u;
  v ^= v >> 16u;
  v.x += v.y * v.y * 1664525u + 1013904223u;
  v.y += v.x * v.x * 1664525u + 1013904223u;
  return v;
}

float randFibo(vec2 p) {
  uvec2 v = floatBitsToUint(p);
  v = pcg2d(v);
  uint r = v.x ^ v.y;
  return float(r) / float(0xffffffffu);
}

// Hash function for Voronoi
vec3 hash3(vec2 p) {
  vec3 q = vec3(
    dot(p, vec2(127.1, 311.7)),
    dot(p, vec2(269.5, 183.3)),
    dot(p, vec2(419.2, 371.9))
  );
  return fract(sin(q) * 43758.5453);
}

// Voronoise function
float voronoise(vec2 uv, float time) {
  float u = 1.0;
  float v = 1.0;
  vec2 drift = vec2(0.0, 0.0);
  vec2 skew = vec2(0.5, 0.5);

  vec2 x = (uv * skew * 2.0) - drift * 2.0;
  vec2 p = floor(x);
  vec2 f = fract(x);
  float k = 1.0 + 63.0 * pow(1.0 - v, 4.0);
  float va = 0.0;
  float wt = 0.0;

  for(int j = -2; j <= 2; j++) {
    for(int i = -2; i <= 2; i++) {
      vec2 g = vec2(float(i), float(j));
      vec3 o = hash3(p + g) * vec3(u, u, 1.0);
      o.xy += 0.5 * vec2(
        sin(time * 0.1 + o.x * 6.28),
        cos(time * 0.1 + o.y * 6.28)
      );
      vec2 r = g - f + o.xy;
      float d = dot(r, r);
      float ww = pow(1.0 - smoothstep(0.0, 1.414, sqrt(d)), k);
      va += o.z * ww;
      wt += ww;
    }
  }
  return va / max(wt, 1e-5);
}

// Color palette interpolation
vec3 anchoredPal(float t, vec3 col1, vec3 col2) {
  vec3 mid = 0.5 * (col1 + col2);
  vec3 axisAmp = 0.5 * (col2 - col1);
  vec3 base = mid + axisAmp * cos(TAU * t);

  vec3 axis = length(axisAmp) > 0.0001 ? normalize(axisAmp) : vec3(1.0, 0.0, 0.0);
  vec3 ref = abs(axis.x) > 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent1 = normalize(cross(axis, ref));
  vec3 tangent2 = normalize(cross(axis, tangent1));

  float richness = 0.24 * length(axisAmp) + 0.02;
  vec3 ripple = tangent1 * sin(TAU * (t * 2.0 + 0.123)) +
                tangent2 * sin(TAU * (t * 3.0 + 0.437));

  vec3 col = base + (richness * 0.63) * ripple;
  col = clamp(col, -10.0, 10.0);
  col = 1.0 / (1.0 + exp(-col * 4.0 + 0.25) * 7.5);
  return clamp(col, 0.0, 1.0);
}

// Perlin noise for flow field
vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.11369, 0.13787));
  p3 += dot(p3, p3.yxz + 19.19);
  return -1.0 + 2.0 * fract(vec3(
    (p3.x + p3.y) * p3.z,
    (p3.x + p3.z) * p3.y,
    (p3.y + p3.z) * p3.x
  ));
}

float perlin_noise(vec3 p) {
  vec3 pi = floor(p);
  vec3 pf = p - pi;
  vec3 w = pf * pf * (3.0 - 2.0 * pf);

  float n000 = dot(pf - vec3(0.0, 0.0, 0.0), hash33(pi + vec3(0.0, 0.0, 0.0)));
  float n100 = dot(pf - vec3(1.0, 0.0, 0.0), hash33(pi + vec3(1.0, 0.0, 0.0)));
  float n010 = dot(pf - vec3(0.0, 1.0, 0.0), hash33(pi + vec3(0.0, 1.0, 0.0)));
  float n110 = dot(pf - vec3(1.0, 1.0, 0.0), hash33(pi + vec3(1.0, 1.0, 0.0)));
  float n001 = dot(pf - vec3(0.0, 0.0, 1.0), hash33(pi + vec3(0.0, 0.0, 1.0)));
  float n101 = dot(pf - vec3(1.0, 0.0, 1.0), hash33(pi + vec3(1.0, 0.0, 1.0)));
  float n011 = dot(pf - vec3(0.0, 1.0, 1.0), hash33(pi + vec3(0.0, 1.0, 1.0)));
  float n111 = dot(pf - vec3(1.0, 1.0, 1.0), hash33(pi + vec3(1.0, 1.0, 1.0)));

  float nx00 = mix(n000, n100, w.x);
  float nx01 = mix(n001, n101, w.x);
  float nx10 = mix(n010, n110, w.x);
  float nx11 = mix(n011, n111, w.x);

  float nxy0 = mix(nx00, nx10, w.y);
  float nxy1 = mix(nx01, nx11, w.y);

  return mix(nxy0, nxy1, w.z);
}

// Flow field distortion
vec2 flow(vec2 st, float time) {
  float aspectRatio = uResolution.x / max(uResolution.y, 0.001);
  vec2 aspectVec = vec2(aspectRatio, 1.0);

  float sprd = 0.21 / ((aspectRatio + 1.0) / 2.0);
  float amt = 1.6 * 0.01;

  float freq = 5.0 * sprd;
  float t = time * 0.0166;
  float rad = 360.0 * 3.0 * PI / 180.0;

  for(int i = 0; i < 8; i++) {
    vec2 clampedSt = clamp(st, -1.0, 2.0);
    vec2 scaled = (clampedSt - 0.5) * aspectVec + 0.5;
    float perlin = perlin_noise(vec3((scaled - 0.5) * freq, t)) - 0.5;
    float ang = perlin * rad;
    st += vec2(cos(ang), sin(ang)) * amt;
  }

  return clamp(st, 0.0, 1.0);
}

// Overlay blend mode
vec3 blendOverlay(vec3 src, vec3 dst) {
  return vec3(
    (dst.x <= 0.5) ? (2.0 * src.x * dst.x) : (1.0 - 2.0 * (1.0 - dst.x) * (1.0 - src.x)),
    (dst.y <= 0.5) ? (2.0 * src.y * dst.y) : (1.0 - 2.0 * (1.0 - dst.y) * (1.0 - src.y)),
    (dst.z <= 0.5) ? (2.0 * src.z * dst.z) : (1.0 - 2.0 * (1.0 - dst.z) * (1.0 - src.z))
  );
}

void main() {
  vec2 uv = vTextureCoord;
  float aspectRatio = uResolution.x / uResolution.y;
  vec2 aspect = vec2(aspectRatio, 1.0);

  // Apply flow field distortion
  vec2 flowUV = flow(uv, uTime);

  // Get Voronoi noise
  float scale = mix(1.0, 14.0, 0.12);
  vec2 st = (flowUV - 0.5) * aspect * scale;
  float noise = voronoise(st, uTime);
  noise = smoothstep(noise - 0.5, noise + 0.5, 0.5);

  // Apply color palette - cyan to pink
  float shift = 0.37 + (uTime * 0.01);
  vec3 col1 = vec3(0.0, 0.98, 0.93); // Cyan
  vec3 col2 = vec3(1.0, 0.46, 0.79); // Pink
  vec3 color = anchoredPal(noise + shift, col1, col2);

  // Add film grain
  float delta = fract(floor(uTime) / 20.0);
  vec3 grainRGB = vec3(
    randFibo(gl_FragCoord.xy + vec2(1.0, 2.0) + delta),
    randFibo(gl_FragCoord.xy + vec2(2.0, 3.0) + delta),
    randFibo(gl_FragCoord.xy + vec2(3.0, 4.0) + delta)
  );
  color = mix(color, blendOverlay(grainRGB, color), 0.13);

  // Dithering
  float dither = (randFibo(gl_FragCoord.xy) - 0.5) / 255.0;
  color += dither * 0.5;

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

function createShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("Shader compile error:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }

  return shader;
}

function createProgram(gl: WebGL2RenderingContext, vertexShader: WebGLShader, fragmentShader: WebGLShader): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Program link error:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  return program;
}

export function FlowGradientBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<WebGLContext | null>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      premultipliedAlpha: false
    });
    if (!gl) {
      console.error("WebGL2 not supported");
      return;
    }

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);

    if (!vertexShader || !fragmentShader) return;

    const program = createProgram(gl, vertexShader, fragmentShader);
    if (!program) return;

    // Create fullscreen quad
    const positions = new Float32Array([
      -1, -1, 0,
       1, -1, 0,
      -1,  1, 0,
       1,  1, 0,
    ]);

    const texCoords = new Float32Array([
      0, 0,
      1, 0,
      0, 1,
      1, 1,
    ]);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    const positionLocation = gl.getAttribLocation(program, "aVertexPosition");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);

    const texCoordBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texCoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW);

    const texCoordLocation = gl.getAttribLocation(program, "aTextureCoord");
    gl.enableVertexAttribArray(texCoordLocation);
    gl.vertexAttribPointer(texCoordLocation, 2, gl.FLOAT, false, 0, 0);

    const startTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 1.5);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    window.addEventListener("resize", resize);

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = {
        x: (e.clientX - rect.left) / rect.width,
        y: 1 - (e.clientY - rect.top) / rect.height,
      };
    };

    window.addEventListener("mousemove", handleMouseMove);

    let animationId: number;

    const render = () => {
      const time = (performance.now() - startTime) / 1000;

      gl.useProgram(program);

      const timeLocation = gl.getUniformLocation(program, "uTime");
      const resolutionLocation = gl.getUniformLocation(program, "uResolution");
      const mouseLocation = gl.getUniformLocation(program, "uMousePos");

      gl.uniform1f(timeLocation, time);
      gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
      gl.uniform2f(mouseLocation, mouseRef.current.x, mouseRef.current.y);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      animationId = requestAnimationFrame(render);
    };

    contextRef.current = { gl, program, startTime, animationId: 0 };
    render();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full"
      style={{ display: "block" }}
    />
  );
}
