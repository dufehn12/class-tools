import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '타이머'; return () => el.replaceChildren(); } } satisfies FeatureModule;
