import type { FeatureModule } from '../../core/registry';

export default { mount: el => { el.textContent = '칠판'; return () => el.replaceChildren(); } } satisfies FeatureModule;
