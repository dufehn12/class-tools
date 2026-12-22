import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '투표·주사위'; return () => el.replaceChildren(); } } satisfies FeatureModule;
