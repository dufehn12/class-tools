import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '활동 안내'; return () => el.replaceChildren(); } } satisfies FeatureModule;
