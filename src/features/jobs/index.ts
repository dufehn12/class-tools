import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '1인 1역'; return () => el.replaceChildren(); } } satisfies FeatureModule;
