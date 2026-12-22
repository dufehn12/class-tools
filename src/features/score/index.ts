import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '점수·칭찬 온도계'; return () => el.replaceChildren(); } } satisfies FeatureModule;
