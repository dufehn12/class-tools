import type { LangCode, Translatable } from './types';
import type { SettingsStore } from './storage';

export interface AppContext { store: SettingsStore; langs(): LangCode[]; goHome(): void }
export interface FeatureModule { mount(el: HTMLElement, ctx: AppContext): () => void } // 반환값 = unmount
export interface FeatureDef { id: string; icon: string; title: Translatable; load(): Promise<FeatureModule> }
