import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '자리 바꾸기'; return () => el.replaceChildren(); } } satisfies FeatureModule;
