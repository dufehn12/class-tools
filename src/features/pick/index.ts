import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '발표자 뽑기'; return () => el.replaceChildren(); } } satisfies FeatureModule;
