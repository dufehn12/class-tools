import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '교실 말 카드'; return () => el.replaceChildren(); } } satisfies FeatureModule;
