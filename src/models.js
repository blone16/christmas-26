import * as THREE from "three";
export function fitModel(object, height, rotationX = 0) {
  object.rotation.x += rotationX;
  const size = new THREE.Box3()
    .setFromObject(object)
    .getSize(new THREE.Vector3());
  object.scale.multiplyScalar(height / size.y);
  const bounds = new THREE.Box3().setFromObject(object);
  const center = bounds.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= bounds.min.y;
  object.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  const group = new THREE.Group();
  group.add(object);
  return group;
}
