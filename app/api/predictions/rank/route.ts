import { query } from '@/lib/db';
import { json, errorJson } from '@/lib/util';
import { requireApiAuth } from '@/lib/auth/guard';

export async function GET(req: Request) {
  try {
    const auth = await requireApiAuth(['dashboard.home', 'platform.rank']);
    if (!auth.ok) return auth.res;
    const type = new URL(req.url).searchParams.get('type');
    const where = ["p.deleted_at IS NULL", "p.hit_result IN ('命中','未命中')", "p.prediction_content NOT IN ('不确定','不明确')", "(i.id IS NULL OR i.plat_status = 1)"];
    const params: any[] = [];
    if (type) { where.push('p.predict_type = ?'); params.push(type); }
    const rows = await query(
      `SELECT p.platform_name, COUNT(*) total, SUM(p.hit_result='命中') hits,
              ROUND(SUM(p.hit_result='命中') / COUNT(*) * 100, 2) rate
       FROM prediction_record p
       LEFT JOIN platform_info i ON i.id = p.platform_id AND i.deleted_at IS NULL
       WHERE ${where.join(' AND ')}
       GROUP BY p.platform_name HAVING total >= 10 ORDER BY rate DESC, total DESC`, params);
    return json({ rows });
  } catch (e) { return errorJson(e); }
}
