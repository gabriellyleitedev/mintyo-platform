// E-mail de código com a cara da Treeyo. Tabelas e estilo direto nas tags: é o que Gmail e Outlook entendem.
// A logo vem do site publicado (e-mail não abre imagem de localhost).
const LOGO = 'https://treeyo.vercel.app/site/logo.png';
const FONT = "font-family:Inter,'Segoe UI',Arial,sans-serif;";

export interface CodeEmail {
  firstName: string;
  title: string;
  intro: string;
  code: string;
  /** Validade e o que fazer se não foi a pessoa */
  notes: string[];
}

// O nome é digitado no cadastro: sem isto, daria para pôr HTML dentro do e-mail da Treeyo
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function codeEmailText({ firstName, intro, code, notes }: CodeEmail): string {
  return [`Olá, ${firstName}!`, intro, `Seu código: ${code}`, ...notes].join('\n\n');
}

export function codeEmailHtml({ firstName, title, intro, code, notes }: CodeEmail): string {
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f3f5f3;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f3;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;overflow:hidden;">
<tr><td align="center" bgcolor="#070a08" style="background:#070a08;padding:28px;border-bottom:4px solid #1fba11;"><img src="${LOGO}" width="128" height="45" alt="Treeyo" style="display:block;border:0;${FONT}font-size:26px;font-weight:700;color:#1fba11;"></td></tr>
<tr><td style="padding:32px 28px;${FONT}color:#101512;">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;font-weight:600;">${escapeHtml(title)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.5;color:#59625c;">Olá, ${escapeHtml(firstName)}! ${escapeHtml(intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#eefbec" style="background:#eefbec;border:1px solid #1fba11;border-radius:14px;padding:20px 8px;font-family:Consolas,Menlo,monospace;font-size:34px;line-height:1;font-weight:700;letter-spacing:8px;color:#0b6b02;">${escapeHtml(code)}</td></tr></table>
${notes.map((note) => `<p style="margin:20px 0 0;font-size:14px;line-height:1.5;color:#59625c;">${escapeHtml(note)}</p>`).join('\n')}
</td></tr>
</table>
<p style="margin:20px 0 0;${FONT}font-size:12px;color:#59625c;">Treeyo · A gestão do seu MEI num lugar só</p>
</td></tr></table>
</body>
</html>`;
}
