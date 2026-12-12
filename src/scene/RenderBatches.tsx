import { addStreetEdges } from './streets';
import { addTowerFacade } from './towerFacade';
import { createContext, useContext, useLayoutEffect, useMemo, type ReactNode, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending, BoxGeometry, Color, DoubleSide, Group, DynamicDrawUsage, EdgesGeometry, Frustum,
  InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3,
  type BufferGeometry, type Material, type Mesh, type Object3D
} from 'three';

type BatchMaterial = Material & {
  color?: Color;
  emissive?: Color;
  emissiveIntensity?: number;
  map?: unknown;
  wireframe?: boolean;
  roughness?: number;
  metalness?: number;
  fog?: boolean;
};
type Source = { object: Mesh; material: BatchMaterial; dimensions: Vector3 | null; mask: number; z: number };
type Batch = {
  mesh: InstancedMesh;
  sources: Source[];
  capacity: number;
  group: Object3D;
  opacity: InstancedBufferAttribute;
  emissive: InstancedBufferAttribute | null;
  facade: InstancedBufferAttribute | null;
};
type Registry = { roots: Set<Object3D>; revision: number };
// Module-owned CPU templates; batches own and dispose their uploaded clones.
export const TOWER_BOX_GEOMETRY = new BoxGeometry();
export const TOWER_OUTLINE_GEOMETRY = new EdgesGeometry(TOWER_BOX_GEOMETRY);
// Only the tower parent animates. Recompose segment-local matrices on prop changes,
// while keeping world matrices live for growth, picking and instanced drawing.
export const SEGMENT_TRANSFORM = {
  matrixAutoUpdate: false,
  onUpdate: (object: Object3D) => object.updateMatrix()
};

const Context = createContext<Registry | null>(null);

/** Animation objects stay intact; only their equivalent render submissions are combined. */
export function useRenderBatchGroup(ref: RefObject<Object3D>) {
  const registry = useContext(Context);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!registry || !root) return;
    registry.roots.add(root);
    registry.revision++;
    return () => { registry.roots.delete(root); registry.revision++; };
  }, [ref, registry]);
  useLayoutEffect(() => { if (registry) registry.revision++; });
}

function materialKey(material: BatchMaterial) {
  return [material.type, material.transparent, material.blending, material.side,
    material.depthTest, material.depthWrite, material.colorWrite, material.toneMapped,
    material.polygonOffset, material.polygonOffsetFactor, material.polygonOffsetUnits,
    material.wireframe, material.roughness, material.metalness,
    material.alphaTest, material.premultipliedAlpha, material.fog].join(':');
}

const unitScale = new Vector3(1, 1, 1);

function geometryInfo(geometry: BufferGeometry) {
  const params = (geometry as BufferGeometry & { parameters?: Record<string, unknown> }).parameters;
  const box = geometry.type === 'BoxGeometry' ? geometry : geometry.type === 'EdgesGeometry' ? params?.geometry : null;
  if (box instanceof BoxGeometry) {
    const { width, height, depth, widthSegments, heightSegments, depthSegments } = box.parameters;
    if (widthSegments === 1 && heightSegments === 1 && depthSegments === 1) {
      return { key: geometry.type, dimensions: new Vector3(width, height, depth), normalized: true };
    }
  }
  return { key: geometry.type + ':' + JSON.stringify(params ?? geometry.uuid), dimensions: new Vector3(1, 1, 1), normalized: false };
}

function createBatch(source: Source, key: string, capacity: number, scene: Object3D): Batch {
  const info = geometryInfo(source.object.geometry);
  let geometry: BufferGeometry;
  if (info.normalized) {
    const box = new BoxGeometry();
    if (source.object.geometry.type === 'EdgesGeometry') { geometry = new EdgesGeometry(box); box.dispose(); }
    else geometry = box;
  } else geometry = source.object.geometry.clone();
  const material = source.material.clone() as BatchMaterial;
  material.visible = true;
  material.color?.setRGB(1, 1, 1);
  material.opacity = 1;
  const opacity = new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage);
  geometry.setAttribute('batchOpacity', opacity);
  const emissive = material.emissive
    ? new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage) : null;
  if (emissive) {
    geometry.setAttribute('batchEmissive', emissive);
    material.emissive!.setRGB(1, 1, 1);
    material.emissiveIntensity = 1;
  }
  const facade = source.object.userData.facadeSeed != null
    ? new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage) : null;
  const street = Boolean(source.object.userData.street);
  if (facade) geometry.setAttribute('facade', facade);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float batchOpacity;\nvarying float vBatchOpacity;'
      + (emissive ? '\nattribute vec3 batchEmissive;\nvarying vec3 vBatchEmissive;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBatchOpacity = batchOpacity;'
        + (emissive ? '\nvBatchEmissive = batchEmissive;' : ''));
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying float vBatchOpacity;'
      + (emissive ? '\nvarying vec3 vBatchEmissive;' : ''))
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );',
        'vec4 diffuseColor = vec4( diffuse, opacity * vBatchOpacity );');
    if (emissive) shader.fragmentShader = shader.fragmentShader.replace(
      'vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vBatchEmissive;');
    if (facade) addTowerFacade(shader);
    if (street) addStreetEdges(shader);
  };
  material.customProgramCacheKey = () => `web3-batch-v3:${Boolean(emissive)}:${Boolean(facade)}:${street}`;
  const mesh = new InstancedMesh(geometry, material, capacity);
  if (source.object.type === 'LineSegments') {
    // Three's instanced renderer supports lines, while InstancedMesh owns the GPU buffers.
    Object.defineProperties(mesh, { isMesh: { value: false }, isLine: { value: true }, isLineSegments: { value: true } });
  }
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false; // Individual source bounds are tested before inserting instances.
  mesh.renderOrder = source.object.renderOrder;
  mesh.count = 0;
  mesh.name = `render-batch:${key}`;
  const group = new Group();
  scene.add(group);
  group.add(mesh);
  return { mesh, sources: [], capacity, group, opacity, emissive, facade };
}

function disposeBatch(batch: Batch) {
  batch.group.removeFromParent();
  batch.mesh.dispose();
  batch.mesh.geometry.dispose();
  (batch.mesh.material as Material).dispose();
}

function writeFloat(attribute: InstancedBufferAttribute, offset: number, value: number) {
  const next = Math.fround(value);
  if (attribute.array[offset] === next) return false;
  attribute.array[offset] = next;
  return true;
}

function writeColor(attribute: InstancedBufferAttribute, offset: number, color: Color, intensity = 1) {
  const red = writeFloat(attribute, offset, color.r * intensity);
  const green = writeFloat(attribute, offset + 1, color.g * intensity);
  const blue = writeFloat(attribute, offset + 2, color.b * intensity);
  return red || green || blue;
}

function writeFloats(attribute: InstancedBufferAttribute, offset: number, values: ArrayLike<number>) {
  let changed = false;
  for (let i = 0; i < values.length; i++) {
    const value = Math.fround(values[i]);
    if (attribute.array[offset + i] !== value) { attribute.array[offset + i] = value; changed = true; }
  }
  return changed;
}

function BatchRenderer({ registry }: { registry: Registry }) {
  const { scene } = useThree();
  const state = useMemo(() => ({
    revision: -1, batches: new Map<string, Batch>(), sources: [] as Source[],
    matrix: new Matrix4(), projection: new Matrix4(), frustum: new Frustum(), position: new Vector3()
  }), []);
  useLayoutEffect(() => () => {
    for (const batch of state.batches.values()) disposeBatch(batch);
    state.batches.clear();
  }, [state]);

  useFrame(({ gl, camera }) => {
    if (state.revision !== registry.revision) {
      state.revision = registry.revision;
      state.sources.length = 0;
      const collected = new Map<string, Source[]>();
      const seen = new Set<Object3D>();
      for (const root of registry.roots) root.traverse((node) => {
        const object = node as Mesh;
        if (seen.has(node) || !object.geometry || object instanceof InstancedMesh || Array.isArray(object.material)) return;
        seen.add(node);
        const material = object.material as BatchMaterial;
        if (!material?.visible || material.map || !material.color || !material.colorWrite
          || (material.transparent && material.side === DoubleSide)) return;
        const info = geometryInfo(object.geometry);
        let groupOrder = 0;
        for (let parent = object.parent; parent; parent = parent.parent) {
          if ((parent as Object3D & { isGroup?: boolean }).isGroup) { groupOrder = parent.renderOrder; break; }
        }
        const surface = object.userData.facadeSeed != null ? 'facade' : object.userData.street ? 'street' : 'plain';
        const key = `${groupOrder}:${object.renderOrder}:${info.key}:${surface}:${materialKey(material)}`;
        const list = collected.get(key) ?? [];
        const source = { object, material, dimensions: info.dimensions.equals(unitScale) ? null : info.dimensions, mask: 0, z: 0 };
        list.push(source);
        state.sources.push(source);
        collected.set(key, list);
      });
      for (const [key, sources] of collected) {
        let batch = state.batches.get(key);
        if (batch && batch.capacity < sources.length) { disposeBatch(batch); state.batches.delete(key); batch = undefined; }
        if (!batch) {
          batch = createBatch(sources[0], key, Math.max(16, 2 ** Math.ceil(Math.log2(sources.length))), scene);
          batch.group.renderOrder = Number(key.split(':')[0]);
          state.batches.set(key, batch);
        }
        batch.sources = sources;
      }
      for (const [key, batch] of state.batches) if (!collected.has(key)) { disposeBatch(batch); state.batches.delete(key); }
    }

    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    state.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    state.frustum.setFromProjectionMatrix(state.projection);
    for (const batch of state.batches.values()) {
      const { mesh, sources } = batch;
      // Addition is order independent when fragments cannot update depth.
      // Keep stable instance slots for glow layers as the camera moves.
      const surface = mesh.material as Material;
      if (surface.transparent && (surface.depthWrite || surface.blending !== AdditiveBlending)) {
        for (const source of sources) source.z = state.position.setFromMatrixPosition(source.object.matrixWorld)
          .applyMatrix4(state.projection).z;
        sources.sort((a, b) => b.z - a.z || a.object.id - b.object.id);
      }
      let index = 0;
      let matrixDirty = false, colorDirty = false, opacityDirty = false, emissiveDirty = false, facadeDirty = false;
      for (const source of sources) {
        const { object, material } = source;
        if (material.transparent && material.opacity <= 1e-8) continue;
        let visible = true;
        for (let parent: Object3D | null = object; parent; parent = parent.parent) {
          if (!parent.visible) { visible = false; break; }
        }
        if (!visible || !object.layers.test(camera.layers)
          || (object.frustumCulled && !state.frustum.intersectsObject(object))) continue;
        const transform = source.dimensions
          ? state.matrix.copy(object.matrixWorld).scale(source.dimensions)
          : object.matrixWorld;
        matrixDirty = writeFloats(mesh.instanceMatrix, index * 16, transform.elements) || matrixDirty;
        colorDirty = writeColor(mesh.instanceColor!, index * 3, material.color!) || colorDirty;
        opacityDirty = writeFloat(batch.opacity, index, material.opacity) || opacityDirty;
        if (batch.emissive) {
          const color = material.emissive!;
          const intensity = material.emissiveIntensity ?? 1;
          emissiveDirty = writeColor(batch.emissive, index * 3, color, intensity) || emissiveDirty;
        }
        if (batch.facade) {
          const { facadeSeed, facadeHeight, facadeStyle, reveal } = object.userData;
          const intensity = Math.min(1.3, (material.emissiveIntensity ?? 0) * 20);
          facadeDirty = writeFloat(batch.facade, index * 4, facadeSeed) || facadeDirty;
          facadeDirty = writeFloat(batch.facade, index * 4 + 1, facadeHeight) || facadeDirty;
          facadeDirty = writeFloat(batch.facade, index * 4 + 2, intensity) || facadeDirty;
          facadeDirty = writeFloat(batch.facade, index * 4 + 3, facadeStyle + reveal * 0.5) || facadeDirty;
        }
        index++;
      }
      mesh.count = index;
      if (matrixDirty) mesh.instanceMatrix.needsUpdate = true;
      if (colorDirty) mesh.instanceColor!.needsUpdate = true;
      if (opacityDirty) batch.opacity.needsUpdate = true;
      if (facadeDirty && batch.facade) batch.facade.needsUpdate = true;
      if (emissiveDirty && batch.emissive) batch.emissive.needsUpdate = true;
    }
    const auto = scene.matrixWorldAutoUpdate;
    // A hidden material still costs Three a second bounds test, geometry update
    // and depth projection. Skip just the source draws, keeping non-batched
    // children visible and restoring the original layers for pointer picking.
    for (const source of state.sources) {
      source.mask = source.object.layers.mask;
      source.object.layers.disableAll();
    }
    scene.matrixWorldAutoUpdate = false;
    try {
      gl.render(scene, camera);
    } finally {
      scene.matrixWorldAutoUpdate = auto;
      for (const source of state.sources) source.object.layers.mask = source.mask;
    }
  }, 1); // Run after all animations; take over exactly one render, with no extra frame of latency.
  return null;
}

export function RenderBatches({ children }: { children: ReactNode }) {
  const registry = useMemo<Registry>(() => ({ roots: new Set(), revision: 0 }), []);
  return <Context.Provider value={registry}>{children}<BatchRenderer registry={registry} /></Context.Provider>;
}
