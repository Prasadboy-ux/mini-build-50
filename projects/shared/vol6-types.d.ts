/**
 * MiniBuild_60 — Volume 6 Shared Type Contracts (Static Verification & Studio Docs)
 * Uses TypeScript advanced type patterns: generics, conditional types, mapped types,
 * template literal storage keys, utility types & discriminated game-state unions.
 *
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */

export type GameSlug =
  | '51-pixel-pet-world'
  | '52-kawaii-match-puzzle'
  | '53-little-adventure-run'
  | '54-tiny-aquarium'
  | '55-kawaii-character-studio'
  | '56-mini-farm-life'
  | '57-memory-magic'
  | '58-bubble-pop-galaxy'
  | '59-dream-room-designer'
  | '60-rhythm-star';

export type QualityTier = 'low' | 'medium' | 'high';
export type MotionPref = 'auto' | 'on' | 'off';
export type RenderBackend = 'webgl2-3d' | 'canvas-2.5d' | 'svg-2.5d' | 'css-3d';
export type GamePhase = 'loading' | 'menu' | 'playing' | 'paused' | 'victory' | 'gameover';

/** Template literal key guaranteeing namespace isolation across localStorage. */
export type Vol6StorageKey<K extends string> = `mb50_${K}`;

/** Discriminated state machine union across Volume 6 overlays. */
export type StudioOverlayState =
  | { readonly phase: 'loading'; readonly progress: number }
  | { readonly phase: 'menu'; readonly hasSave: boolean; readonly bestScore: number }
  | { readonly phase: 'playing'; readonly elapsedSec: number }
  | { readonly phase: 'paused'; readonly reason: 'user' | 'help' | 'settings' }
  | { readonly phase: 'victory'; readonly score: number; readonly rank?: string }
  | { readonly phase: 'gameover'; readonly score: number; readonly reason: string };

/** Conditional type resolving per-backend hardware capability metadata. */
export type BackendCapabilities<B extends RenderBackend> = B extends 'webgl2-3d'
  ? {
      readonly usesDepthBuffer: true;
      readonly usesShaders: true;
      readonly maxDprByQuality: MappedQualityConfig<number>;
    }
  : {
      readonly usesDepthBuffer: false;
      readonly usesShaders: false;
      readonly particleBudget: MappedQualityConfig<number>;
    };

/** Mapped type forcing exhaustive settings coverage across all graphics tiers. */
export type MappedQualityConfig<T> = {
  readonly [Q in QualityTier]: T;
};

/** Key-remapped getter surface generated from any state record. */
export type StateGetters<T extends Record<string, unknown>> = {
  readonly [K in keyof T as `get${Capitalize<string & K>}`]: () => Readonly<T[K]>;
};

/** Mapped readonly accessor view matching /typescript-advanced-types conventions. */
export type ReadonlyStateView<T extends Record<string, unknown>> = {
  readonly [K in keyof T]: Readonly<T[K]>;
};

/** Extract only keys whose values satisfy a target type. */
export type PickByType<T, U> = {
  [K in keyof T as T[K] extends U ? K : never]: T[K];
};

export interface StudioGameConfig<B extends RenderBackend = RenderBackend> {
  readonly num: number;
  readonly slug: GameSlug;
  readonly title: string;
  readonly backend?: B;
  readonly backendLabel?: string;
  readonly accent?: string;
  readonly secondaryAccent?: string;
  readonly controlsHint: string | readonly string[];
  readonly saveKeys?: readonly Vol6StorageKey<string>[];
  readonly getSavedSummary?: () => string | null;
  readonly onContinue?: () => void;
  readonly onQualityChange?: (quality: QualityTier, dpr: number) => void;
  readonly onMuteSync?: () => boolean;
}

export interface StudioController {
  getQuality(): QualityTier;
  getDpr(): number;
  isReducedMotion(): boolean;
  burstConfetti(palette?: readonly string[]): void;
  animateCounter(el: HTMLElement | null, toValue: number, suffix?: string): void;
  openSettings(): void;
  closeSettings(): void;
}

export interface WebGLMesh {
  readonly vao: WebGLVertexArrayObject;
  readonly count: number;
}

export interface WebGL3DUniforms {
  readonly uProj: WebGLUniformLocation | null;
  readonly uView: WebGLUniformLocation | null;
  readonly uModel: WebGLUniformLocation | null;
  readonly uCamPos: WebGLUniformLocation | null;
  readonly uColor: WebGLUniformLocation | null;
  readonly uAccent: WebGLUniformLocation | null;
  readonly uLightDir: WebGLUniformLocation | null;
  readonly uFogColor: WebGLUniformLocation | null;
  readonly uSpecular: WebGLUniformLocation | null;
  readonly uFresnel: WebGLUniformLocation | null;
  readonly uEmissive: WebGLUniformLocation | null;
  readonly uCaustic: WebGLUniformLocation | null;
  readonly uPattern: WebGLUniformLocation | null;
  readonly uTime: WebGLUniformLocation | null;
  readonly uAlpha: WebGLUniformLocation | null;
}

export type ShaderPatternMode = 0 | 1 | 2 | 3;

export interface Vol6StudioGlobal {
  getQuality(): QualityTier;
  setQuality(q: QualityTier): void;
  getDpr(): number;
  isReducedMotion(): boolean;
  burstConfetti(palette?: readonly string[]): void;
  animateCounter(el: HTMLElement | null, toValue: number, suffix?: string): void;
  initStudio<B extends RenderBackend = RenderBackend>(cfg: StudioGameConfig<B>): StudioController;
}
