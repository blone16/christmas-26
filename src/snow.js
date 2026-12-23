import * as THREE from "three";

/** Soft flakes fall through the scene, with a shared breeze and varied depth. */
export function createSnowfall({ world, reducedMotion = false }) {
  const count = 650;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 2);
  const unit = (index, salt) => {
    const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
    return value - Math.floor(value);
  };
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (unit(i, 1) - 0.5) * 2.5;
    positions[i * 3 + 1] = (unit(i, 2) - 0.5) * 2.5;
    positions[i * 3 + 2] = 6 + unit(i, 3) * 24;
    seeds[i * 2] = unit(i, 4);
    seeds[i * 2 + 1] = unit(i, 5);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 2));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: 720 },
    },
    vertexShader: `
      attribute vec2 aSeed;
      uniform float uTime;
      uniform float uHeight;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        // Overscan the viewport so the particle field has no visible box edge.
        p.y = mod(position.y + 1.25 - uTime * (0.08 + aSeed.x * 0.08), 2.5) - 1.25;
        p.x += sin(uTime * 0.32 + aSeed.y * 6.283185) * 0.06;
        vec4 viewPos = vec4(
          p.x * p.z / projectionMatrix[0][0],
          p.y * p.z / projectionMatrix[1][1], -p.z, 1.0
        );
        gl_Position = projectionMatrix * viewPos;
        gl_PointSize = clamp((0.035 + aSeed.x * 0.035) * uHeight / max(-viewPos.z, 1.0), 1.2, 6.0);
        vAlpha = (0.4 + aSeed.y * 0.35);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float radius = length(gl_PointCoord - vec2(0.5)) * 2.0;
        float alpha = (1.0 - smoothstep(0.25, 1.0, radius)) * vAlpha;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(0.9, 0.95, 1.0, alpha);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.name = "SceneSnowfall";
  points.frustumCulled = false;
  points.raycast = () => {};
  world.scene.add(points);

  const animationKey = Symbol("Snowfall");
  const unsubscribe = world.onFrame((dt) => {
    if (!reducedMotion) {
      material.uniforms.uTime.value += Math.min(0.1, Math.max(0, dt));
    }
    material.uniforms.uHeight.value = world.renderer.domElement.height;
  });
  material.uniforms.uHeight.value = world.renderer.domElement.height;
  world.setAnimationActive(animationKey, !reducedMotion);
  world.invalidate();

  return {
    dispose() {
      unsubscribe();
      world.setAnimationActive(animationKey, false);
      points.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
