uniform sampler2D uGlyphs;
// One CSS pixel in texture coordinates, independent of device pixel ratio.
uniform vec2 uPixel;
uniform float uReveal;
varying vec2 vUv;

float glyph(float y) {
  // CanvasTexture flips Y on upload: positive UV offsets sample above the letter.
  return texture2D(uGlyphs, vUv + vec2(0.0, y) * uPixel).a;
}

float noise(float x) {
  return fract(sin(x * 7.13) * 4375.89);
}

void main() {
  float x = vUv.x / uPixel.x;
  float flurry = mix(noise(floor(x * 0.45)), noise(floor(x * 0.45) + 1.0),
                     smoothstep(0.0, 1.0, fract(x * 0.45)));
  float depth = 0.7 + 0.95 * flurry;
  float ink = glyph(0.0);
  float below = max(glyph(-0.55), glyph(-depth));
  float above = glyph(1.05);
  // Extend the cap into clear pixels directly over ink, tint its lower lip inside the glyph.
  float cap = max(ink, below) * (1.0 - above);
  float rim = (1.0 - ink) * max(glyph(-depth - 0.7) - below, 0.0);
  vec3 burgundy = vec3(0.425, 0.155, 0.175);
  vec3 snow = mix(vec3(0.63, 0.82, 0.89), vec3(0.94, 0.98, 1.0), flurry);
  vec3 color = mix(burgundy, snow, smoothstep(0.05, 0.85, cap));
  color = mix(color, vec3(0.48, 0.68, 0.74), rim);
  gl_FragColor = vec4(color, max(max(ink, cap), rim * 0.7) * uReveal);
}
