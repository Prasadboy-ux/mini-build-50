/**
 * Compile-time TypeScript Advanced Types Verification Suite for Volume 6 Shared Contracts.
 * Executed via `npx tsc -p projects/shared/tsconfig.json --noEmit`.
 *
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
import type {
  BackendCapabilities,
  GameSlug,
  MappedQualityConfig,
  PickByType,
  ReadonlyStateView,
  StateGetters,
  StudioGameConfig,
  StudioOverlayState,
  Vol6StorageKey
} from './vol6-types.js';

type AssertEqual<T, U> = [T] extends [U] ? ([U] extends [T] ? true : false) : false;

// 1. Template literal storage key checks
type PetKey = Vol6StorageKey<'pixel_pet_state_v1'>;
const petKey: PetKey = 'mb50_pixel_pet_state_v1';
type _TestKey = AssertEqual<PetKey, 'mb50_pixel_pet_state_v1'>;

// 2. Conditional backend capability resolution
type WebGLCaps = BackendCapabilities<'webgl2-3d'>;
type CanvasCaps = BackendCapabilities<'canvas-2.5d'>;
type _TestWebGL = AssertEqual<WebGLCaps['usesShaders'], true>;
type _TestCanvas = AssertEqual<CanvasCaps['usesShaders'], false>;

// 3. Mapped quality config exhaustiveness
const qualityDpr: MappedQualityConfig<number> = { low: 1, medium: 1.5, high: 2 };

// 4. Key-remapped getters & filtered properties
interface SampleHudState extends Record<string, unknown> {
  score: number;
  best: number;
  name: string;
}
type SampleGetters = StateGetters<SampleHudState>;
type _TestGetter = AssertEqual<SampleGetters['getScore'], () => number>;
type NumericHudOnly = PickByType<SampleHudState, number>;
type _TestPick = AssertEqual<keyof NumericHudOnly, 'score' | 'best'>;
type ReadonlyHud = ReadonlyStateView<SampleHudState>;

// 5. Generic StudioGameConfig constraint check
const sampleConfig: StudioGameConfig<'webgl2-3d'> = {
  num: 54,
  slug: '54-tiny-aquarium' satisfies GameSlug,
  title: 'Tiny Aquarium 3D',
  backend: 'webgl2-3d',
  backendLabel: 'WebGL2 3D',
  controlsHint: 'F Feed · C Clean · T Bubbles · P Pet · Space Pause',
  saveKeys: ['mb50_tiny_aquarium_v1', 'mb50_tiny_aquarium_best_v1']
};

function describeOverlay(state: StudioOverlayState): string {
  switch (state.phase) {
    case 'loading':
      return `Loading ${state.progress}%`;
    case 'menu':
      return state.hasSave ? `Continue (Best ${state.bestScore})` : `Start (Best ${state.bestScore})`;
    case 'playing':
      return `Active ${state.elapsedSec}s`;
    case 'paused':
      return `Paused (${state.reason})`;
    case 'victory':
      return `Victory ${state.score}`;
    case 'gameover':
      return `Ended: ${state.reason}`;
  }
}

export { describeOverlay, petKey, qualityDpr, sampleConfig };
export type { _TestCanvas, _TestGetter, _TestKey, _TestPick, _TestWebGL, ReadonlyHud };
