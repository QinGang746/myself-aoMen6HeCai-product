import { checkHosts } from '@/lib/sync/health';
import { json, errorJson } from '@/lib/util';
import { requireApiAuth } from '@/lib/auth/guard';

export const runtime = 'nodejs';

// 检查上游地址是否可用；可用时自动把「当前生效地址」切换到可用地址（供拉取对比使用）。
export async function GET() {
  try {
    const auth = await requireApiAuth(['admin.sync']);
    if (!auth.ok) return auth.res;
    return json(await checkHosts(auth.user.id));
  }
  catch (e) { return errorJson(e); }
}
