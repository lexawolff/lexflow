/* E-mails da lista de espera: aviso interno e aviso de abertura. */

// Nome e e-mail são digitados por visitantes.
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function paragraph(html: string): string {
  return `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;">${html}</p>`;
}

function layout(content: string): string {
  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:32px 16px;background-color:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <div style="max-width:520px;margin:0 auto;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:16px;padding:32px;">
      <p style="margin:0 0 20px 0;font-size:20px;font-weight:bold;color:#0f3d91;">LexFlow</p>
      ${content}
    </div>
  </body>
</html>`;
}

// Para o contato@: chegou uma inscrição.
export function buildNewEntryEmail({
  name,
  email,
}: {
  name: string;
  email: string;
}) {
  const intro = "Uma pessoa pediu para receber o aviso de abertura do cadastro.";
  const outro = "Para falar com essa pessoa, responda a este e-mail.";

  return {
    subject: "Nova inscrição na lista de espera do LexFlow",
    text: [
      intro,
      "",
      `Nome: ${name}`,
      `E-mail: ${email}`,
      "",
      outro,
    ].join("\n"),
    html: layout(
      [
        paragraph(intro),
        paragraph(`<strong>Nome:</strong> ${escapeHtml(name)}<br><strong>E-mail:</strong> ${escapeHtml(email)}`),
        paragraph(outro),
      ].join("\n"),
    ),
  };
}

/*
 * Para quem se inscreveu: o cadastro abriu. Sem o nome digitado, para que
 * ninguém use o formulário para mandar textos próprios a terceiros.
 */
export function buildLaunchEmail({
  appUrl,
  trialDays,
  contactEmail,
}: {
  appUrl: string;
  trialDays: number;
  contactEmail: string;
}) {
  const signupUrl = `${appUrl}/cadastro`;
  const intro = `O cadastro do LexFlow abriu. Você pode testar por ${trialDays} dias, com todos os recursos e sem cartão de crédito.`;
  const note = `Você recebeu este e-mail porque o seu endereço foi inscrito na lista de espera do LexFlow. Este é o único aviso. Para apagar os seus dados da lista, escreva para ${contactEmail}.`;

  return {
    subject: "O cadastro do LexFlow está aberto",
    text: [
      "Olá!",
      "",
      intro,
      "",
      `Criar a conta: ${signupUrl}`,
      "",
      note,
    ].join("\n"),
    html: layout(
      [
        paragraph("Olá!"),
        paragraph(escapeHtml(intro)),
        `<p style="margin:0 0 24px 0;"><a href="${escapeHtml(signupUrl)}" style="display:inline-block;background-color:#0f3d91;color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;padding:14px 28px;border-radius:10px;">Criar a conta</a></p>`,
        `<p style="margin:0;font-size:12px;line-height:1.6;color:#6b7280;">${escapeHtml(note)}</p>`,
      ].join("\n"),
    ),
  };
}
