"use client";

import { useFrame, useThree } from "@react-three/fiber";
import {
  BloomEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  VignetteEffect,
} from "postprocessing";
import { useEffect, useRef, type RefObject } from "react";
import { HalfFloatType, UnsignedByteType, Vector3 } from "three";
import type { CameraRig, UniverseState } from "./universe-state";

/**
 * Post-processing for the full tier only (plan §7b.4), loaded as its own chunk
 * so the reduced tier never downloads it:
 *
 * - Selective bloom: only colours pushed above 1 (the emissive edges, paths,
 *   packets and the core's rim) cross the luminance threshold. The HTML labels
 *   are DOM, so they are never bloomed.
 * - Depth of field, in the unfolded view only and subtle: the pipeline stays
 *   sharp; the receded systems and the nearest dust soften.
 * - A faint vignette. No chromatic aberration, no film grain.
 *
 * It takes over drawing the frame (priority 2), after the label projector.
 */

// Lets the end-to-end tests check that only the full tier loads post-processing.
if (typeof window !== "undefined") {
  (window as Window & { __universeEffects?: boolean }).__universeEffects = true;
}

type Chain = {
  composer: EffectComposer;
  depth: DepthOfFieldEffect;
  depthPass: EffectPass;
  focus: Vector3;
};

export default function UniverseEffects({
  sceneRef,
  rigRef,
  onFirstFrame,
}: {
  sceneRef: RefObject<UniverseState>;
  rigRef: RefObject<CameraRig>;
  /** Called once the first frame with the effects is on screen. */
  onFirstFrame: () => void;
}) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const dpr = useThree((state) => state.viewport.dpr);
  const chain = useRef<Chain | null>(null);
  const drawn = useRef(false);

  useEffect(() => {
    // Bloom picks out colours above 1, which needs floating-point buffers. Without
    // them the chain still runs (depth of field, vignette) and simply blooms less.
    const hdr =
      gl.extensions.has("EXT_color_buffer_float") ||
      gl.extensions.has("EXT_color_buffer_half_float");
    const composer = new EffectComposer(gl, {
      frameBufferType: hdr ? HalfFloatType : UnsignedByteType,
      multisampling: hdr ? Math.min(4, gl.capabilities.maxSamples) : 0,
    });
    composer.addPass(new RenderPass(scene, camera));
    const focus = new Vector3();
    const depth = new DepthOfFieldEffect(camera, {
      focusDistance: 8,
      focusRange: 3.2,
      bokehScale: 0,
      resolutionScale: 0.5,
    });
    depth.target = focus;
    const depthPass = new EffectPass(camera, depth);
    depthPass.enabled = false;
    composer.addPass(depthPass);
    composer.addPass(
      new EffectPass(
        camera,
        new BloomEffect({
          luminanceThreshold: 1,
          luminanceSmoothing: 0.12,
          intensity: 1.15,
          radius: 0.72,
          mipmapBlur: true,
        }),
        new VignetteEffect({ offset: 0.32, darkness: 0.5 }),
      ),
    );
    chain.current = { composer, depth, depthPass, focus };
    // Frames are drawn on demand, and nothing else asks for one before the scene
    // is ready: draw one now, which compiles the effects' shaders.
    invalidate();
    return () => {
      // The composer turns the renderer's auto-clear off; the plain renderer needs it back.
      const renderer = composer.getRenderer();
      composer.dispose();
      renderer.autoClear = true;
      chain.current = null;
    };
  }, [gl, scene, camera, invalidate]);

  useEffect(() => {
    chain.current?.composer.setSize(width, height, false);
  }, [width, height, dpr]);

  useFrame((state, delta) => {
    const current = chain.current;
    if (!current) {
      state.gl.render(state.scene, state.camera);
      return;
    }
    const focus = sceneRef.current.focus;
    const rig = rigRef.current;
    // The first frame, still hidden, runs depth of field too, so opening a system
    // later doesn't stop to compile it.
    current.depthPass.enabled = focus > 0.02 || !drawn.current;
    current.depth.bokehScale = 2.4 * focus;
    current.focus.set(rig.x, rig.y, rig.z);
    current.composer.render(delta);
    if (drawn.current || state.gl.getContext().isContextLost()) return;
    drawn.current = true;
    requestAnimationFrame(() => onFirstFrame());
  }, 2);

  return null;
}
