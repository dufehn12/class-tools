import type { AppContext } from '../../core/registry';
import { openStartDialog } from './startDialog';
import { showBreakScreen } from './breakScreen';

export async function openBreak(ctx: AppContext): Promise<void> {
  const open = document.querySelector('.break-overlay');
  if (open) return void open.classList.remove('minimized'); // 이미 진행 중이면 펼치기만
  if (document.querySelector('.dialog-backdrop')) return;
  const plan = await openStartDialog(ctx);
  if (!plan) return;
  ctx.store.update(s => { s.lastExtras = plan.extras; });
  showBreakScreen(ctx, plan);
}
