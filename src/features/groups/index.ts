import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '모둠 짜기'; return () => el.replaceChildren(); } } satisfies FeatureModule;
