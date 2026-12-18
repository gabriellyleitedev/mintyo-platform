const LOGO = 'https://mintyo.vercel.app/site/logo-email.png';
const FONT = "font-family:Inter,'Segoe UI',Arial,sans-serif;";

export interface CodeEmail {
  firstName: string;
  title: string;
  intro: string;
  code: string;
  notes: string[];
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function codeEmailText({ firstName, intro, code, notes }: CodeEmail): string {
  return [`Olá, ${firstName}!`, intro, `Seu código: ${code}`, ...notes].join('\n\n');
}

export function codeEmailHtml({ firstName, title, intro, code, notes }: CodeEmail): string {
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${escapeHtml(title)}</title></head>
<body bgcolor="#0b0e0c" style="margin:0;padding:0;background:#0b0e0c;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0b0e0c" style="background:#0b0e0c;"><tr><td align="center" bgcolor="#0b0e0c" style="background:#0b0e0c;padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#141a16" style="max-width:480px;background:#141a16;border:1px solid #26302a;border-radius:20px;overflow:hidden;">
<tr><td align="center" bgcolor="#0b0e0c" style="background:#0b0e0c;padding:28px;border-bottom:4px solid #8ccf1d;"><img src="${LOGO}" width="128" height="45" alt="Mintyo" style="display:block;border:0;${FONT}font-size:26px;font-weight:700;color:#8ccf1d;"></td></tr>
<tr><td bgcolor="#141a16" style="background:#141a16;padding:32px 28px;${FONT}color:#f2f5f2;">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;font-weight:600;color:#f2f5f2;">${escapeHtml(title)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.5;color:#b4beb7;">Olá, ${escapeHtml(firstName)}! ${escapeHtml(intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#1c2b12" style="background:#1c2b12;border:1px solid #8ccf1d;border-radius:14px;padding:20px 8px;font-family:Consolas,Menlo,monospace;font-size:34px;line-height:1;font-weight:700;letter-spacing:8px;color:#c6f35f;">${escapeHtml(code)}</td></tr></table>
${notes.map((note) => `<p style="margin:20px 0 0;font-size:14px;line-height:1.5;color:#b4beb7;">${escapeHtml(note)}</p>`).join('\n')}
</td></tr>
</table>
<p style="margin:20px 0 0;${FONT}font-size:12px;color:#8a948d;">Mintyo · O financeiro da sua empresa, cuidado por IA</p>
</td></tr></table>
</body>
</html>`;
}
