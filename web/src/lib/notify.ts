import 'server-only';

/**
 * 새 문의가 저장되면 대표에게 메일로 알린다 (Resend).
 *
 * ▸ RESEND_API_KEY 가 없으면 아무 일도 하지 않는다. 문의 저장은 그대로 된다.
 * ▸ 메일이 실패해도 접수는 성공으로 둔다. 알림 때문에 손님 문의가 막히면 안 된다.
 * ▸ 받는 사람: ADMIN_EMAIL. 보내는 사람: NOTIFY_FROM (없으면 Resend 기본 주소 —
 *   이 주소는 Resend 계정 주인 메일로만 보낼 수 있다).
 */

const ENDPOINT = 'https://api.resend.com/emails';

const LABELS: Record<string, string> = {
  service: '문의 종류',
  name: '이름',
  contact: '연락처',
  email: '이메일',
  message: '문의 내용',
  product_ref: '전자책',
  selected_category: '업종',
  selected_design: '디자인',
  selected_service: '서비스',
  selected_plan: '플랜',
  consultation_source: '들어온 곳',
  submitted_path: '보낸 화면',
  screen: '기기',
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rowsOf(row: Record<string, unknown>): [string, string][] {
  return Object.keys(LABELS)
    .filter((k) => typeof row[k] === 'string' && (row[k] as string).trim())
    .map((k) => [LABELS[k], String(row[k])]);
}

function buildHtml(title: string, rows: [string, string][]) {
  const body = rows
    .map(
      ([label, value]) => `<tr>
  <td style="padding:9px 14px;background:#F4F1EA;color:#1F2A44;font-size:13px;font-weight:700;white-space:nowrap;border-bottom:1px solid #E8E2D6;">${escapeHtml(label)}</td>
  <td style="padding:9px 14px;color:#222;font-size:14px;line-height:1.6;border-bottom:1px solid #E8E2D6;white-space:pre-wrap;">${escapeHtml(value)}</td>
</tr>`,
    )
    .join('');
  return `<div style="font-family:-apple-system,'Malgun Gothic',sans-serif;background:#F7F5F0;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #E8E2D6;">
    <div style="background:#1F2A44;padding:18px 22px;">
      <div style="color:#C9A45C;font-size:17px;font-weight:800;">${escapeHtml(title)}</div>
      <div style="color:rgba(255,255,255,.8);font-size:12.5px;margin-top:4px;">비즈네스타 홈페이지</div>
    </div>
    <table style="width:100%;border-collapse:collapse;">${body}</table>
    <div style="padding:16px 22px;">
      <a href="https://biznesta.com/admin/inquiries" style="display:inline-block;background:#1F2A44;color:#fff;text-decoration:none;padding:10px 18px;border-radius:99px;font-size:13px;font-weight:700;">관리자에서 보기</a>
    </div>
  </div>
</div>`;
}

export async function notifyNewInquiry(title: string, row: Record<string, unknown>) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ADMIN_EMAIL;
  if (!key || !to) return;

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM || '비즈네스타 알림 <onboarding@resend.dev>',
        to: to.split(',').map((s) => s.trim()).filter(Boolean),
        subject: `[비즈네스타] ${title}`,
        html: buildHtml(title, rowsOf(row)),
      }),
    });
    /* 손님 정보는 로그에 남기지 않는다. 상태 코드만. */
    if (!res.ok) console.error('[notify] 메일 전송 실패', res.status);
  } catch {
    console.error('[notify] 메일 전송 중 오류');
  }
}
