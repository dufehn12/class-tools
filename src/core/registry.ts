import type { LangCode, Translatable } from './types';
import type { SettingsStore } from './storage';

export interface AppContext { store: SettingsStore; langs(): LangCode[]; goHome(): void }
export interface FeatureModule { mount(el: HTMLElement, ctx: AppContext): () => void } // 반환값 = unmount
export type ToolGroup = 'lesson' | 'play' | 'pick' | 'class'; // 수업 진행 / 공부·놀이 / 뽑기·모둠 / 학급 살림
export interface FeatureDef { id: string; icon: string; title: Translatable; desc?: string; group?: ToolGroup; load(): Promise<FeatureModule> }
