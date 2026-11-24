// Google Apps Script na conta de e-mail da Treeyo: recebe o pedido da API por HTTPS e envia pelo Gmail.
// A Render grátis bloqueia SMTP; por HTTPS o envio passa. O SEGREDO fica em Configurações do projeto > Propriedades do script.
function doPost(e) {
  const pedido = JSON.parse(e.postData.contents);
  const segredo = PropertiesService.getScriptProperties().getProperty('SEGREDO');
  if (!segredo || pedido.secret !== segredo) return ContentService.createTextOutput('negado');

  MailApp.sendEmail({ to: pedido.to, subject: pedido.subject, body: pedido.text, htmlBody: pedido.html, name: 'Treeyo' });
  return ContentService.createTextOutput('ok');
}
