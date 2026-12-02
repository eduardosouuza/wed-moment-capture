// JavaScript · lume-templates.mjs · transactional email design · Windows/Linux · Node.js
export const site = 'https://lume-cabine-de-fotos-virtual.vercel.app';
const font = 'Arial, Helvetica, sans-serif';
const textStyle = `font-family:${font};font-size:15px;line-height:25px;color:#74666b;`;
const space = height => `<tr><td height="${height}" style="height:${height}px;font-size:1px;line-height:1px;">&nbsp;</td></tr>`;
const table = (content, attributes = '') => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${attributes}>${content}</table>`;
const paragraph = text => `<p style="${textStyle}margin-top:0;margin-right:0;margin-bottom:18px;margin-left:0;">${text}</p>`;
const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);

export const emailTypes = {
  welcome: {
    name: 'Boas-vindas', subject: 'Seu próximo evento começa aqui ✨', label: 'BEM-VINDO AO LUME',
    title: 'Cada olhar conta.<br><span style="color:#d84d66;">Guarde todos.</span>',
    preview: 'Sua cabine digital está esperando por boas memórias.',
    intro: 'Que bom ter você por aqui! O Lume reúne os olhares dos seus convidados em um só lugar, para você reviver cada detalhe da festa.',
    action: 'Acessar minha conta', url: '/dashboard',
    steps: ['Prepare seu evento com a sua identidade.', 'Compartilhe o QR Code com os convidados.', 'Reviva as fotos e os vídeos em uma galeria especial.'],
    note: 'Se você já comprou um plano, use o mesmo email do pagamento para ativar sua compra.',
  },
  confirmation: {
    name: 'Confirmar cadastro', auth: 'confirmation', subject: 'Bem-vindo ao Lume — confirme seu email', label: 'SÓ FALTA UM PASSO',
    title: 'Boas memórias.<br><span style="color:#d84d66;">Um novo começo.</span>',
    preview: 'Confirme seu email para continuar sua história no Lume.',
    intro: 'Sua conta está quase pronta. Confirme seu email para entrar com segurança e preparar os momentos que você vai querer guardar para sempre.',
    action: 'Confirmar meu email',
    note: 'Já pagou pelo seu plano? Depois de confirmar, entre com o mesmo email usado no pagamento para ativar sua compra.',
    safety: 'Se você não criou uma conta no Lume, pode ignorar este email.',
  },
  recovery: {
    name: 'Redefinir senha', auth: 'recovery', subject: 'Vamos renovar sua senha do Lume', label: 'SEU ACESSO, DE VOLTA',
    title: 'Esqueceu a senha?<br><span style="color:#d84d66;">Acontece.</span>',
    preview: 'Escolha uma nova senha e volte para suas memórias.',
    intro: 'Recebemos um pedido para redefinir a senha da sua conta. Use o botão abaixo para escolher uma nova senha e continuar de onde parou.',
    action: 'Criar nova senha', note: 'Sua senha só será alterada depois que você abrir o link e salvar uma nova.',
    safety: 'Se você não pediu essa alteração, ignore este email. Seu acesso continua protegido.',
  },
  magic_link: {
    name: 'Link de acesso e recuperação de compra', auth: 'magic_link', subject: 'Seu link de acesso ao Lume chegou', label: 'CONTINUE DE ONDE PAROU',
    title: 'Sua festa passa.<br><span style="color:#d84d66;">Suas memórias ficam.</span>',
    preview: 'Entre com segurança para retomar sua conta ou sua compra.',
    intro: 'Aqui está o link que você pediu para acessar o Lume. Ele leva você de volta à sua conta ou à recuperação da sua compra, mesmo em outro dispositivo.',
    action: 'Acessar o Lume', note: 'Está recuperando uma compra? Após entrar, consulte os pagamentos vinculados a este email. Você não precisa pagar novamente.',
    safety: 'Este link é pessoal. Não compartilhe. Se você não solicitou o acesso, ignore este email.',
  },
  email_change: {
    name: 'Confirmar novo email', auth: 'email_change', subject: 'Confirme a alteração do seu email no Lume', label: 'VAMOS ATUALIZAR SEU ACESSO',
    title: 'Um novo email.<br><span style="color:#d84d66;">As mesmas memórias.</span>',
    preview: 'Confirme o novo endereço de email da sua conta.',
    intro: 'Recebemos uma solicitação para alterar o email da sua conta. Confirme pelo botão abaixo para continuar a atualização com segurança.',
    action: 'Confirmar alteração', note: 'Dependendo das configurações de segurança, pode ser necessário confirmar a mudança nos dois endereços de email.',
    safety: 'Se você não solicitou essa mudança, não confirme a alteração e revise a segurança da sua conta.',
  },
  invite: {
    name: 'Convite para criar conta', auth: 'invite', subject: 'Tem um convite para você no Lume ✨', label: 'VOCÊ FAZ PARTE DESSA HISTÓRIA',
    title: 'Vamos guardar<br><span style="color:#d84d66;">bons momentos?</span>',
    preview: 'Aceite o convite para acessar sua conta no Lume.',
    intro: 'Você recebeu um convite para criar sua conta no Lume. Aceite abaixo e venha descobrir um jeito especial de reunir as memórias dos seus eventos.',
    action: 'Aceitar meu convite', safety: 'Não esperava este convite? Você pode ignorar este email.',
  },
  purchase: {
    name: 'Pagamento aprovado', subject: 'Pagamento aprovado! Seu próximo evento está mais perto', label: 'DEU TUDO CERTO',
    title: 'Plano confirmado.<br><span style="color:#d84d66;">Pode celebrar.</span>',
    preview: 'Sua compra foi aprovada. Agora é só entrar ou criar sua conta.',
    intro: 'Recebemos a confirmação do seu pagamento. Agora você pode entrar ou criar sua conta com o mesmo email da compra para ativar seu plano.',
    action: 'Acessar minha compra', url: '/recover-purchase',
    note: 'Já tem conta? Entre normalmente. Ainda não tem? A recuperação da compra ajuda você a confirmar o email e concluir seu cadastro.',
    safety: 'Guarde este email para retomar sua compra quando precisar. O Lume nunca pede sua senha por email.',
  },
};

export function renderEmail(type, { mode = 'preview', actionUrl } = {}) {
  const spec = emailTypes[type];
  if (!spec) throw new Error('Unknown email type: ' + type);
  const url = actionUrl || (mode === 'supabase' ? '{{ .ConfirmationURL }}' : mode === 'resend' ? '{{{ACTION_URL}}}' : site + (spec.url || '/login'));
  if (!url.startsWith('{{') && !/^https:\/\//.test(url)) throw new Error('Email actions require an HTTPS URL');
  const safeUrl = url.startsWith('{{') ? url : escape(url);
  const button = table(`<tr><td align="center" bgcolor="#e85a70" style="background-color:#e85a70;border-radius:12px;mso-padding-alt:16px 28px;"><a href="${safeUrl}" style="display:block;font-family:${font};font-size:15px;line-height:22px;font-weight:bold;color:#ffffff;text-decoration:none;padding-top:16px;padding-right:28px;padding-bottom:16px;padding-left:28px;border-radius:12px;">${spec.action}&nbsp; &rarr;</a></td></tr>`, 'width="100%"');
  const steps = spec.steps ? table(spec.steps.map((step, index) => `<tr><td width="32" valign="top" style="font-family:${font};font-size:13px;line-height:24px;color:#bd4b62;font-weight:bold;padding-bottom:12px;">0${index + 1}</td><td style="${textStyle}font-size:13px;padding-bottom:12px;">${step}</td></tr>`).join(''), 'width="100%"') : '';
  const note = spec.note ? table(`<tr><td bgcolor="#faf7f4" style="background-color:#faf7f4;border-radius:12px;padding-top:17px;padding-right:20px;padding-bottom:17px;padding-left:20px;font-family:${font};font-size:12px;line-height:21px;color:#806e74;">${spec.note}</td></tr>`, 'width="100%"') : '';
  const fallback = spec.auth ? `<tr><td style="padding-top:24px;word-break:break-all;overflow-wrap:anywhere;">${paragraph('<span style="font-size:11px;line-height:19px;color:#9b8c91;">O botão não abriu? Copie e cole este link no navegador:<br><a href="' + safeUrl + '" style="font-family:' + font + ';font-size:11px;line-height:19px;color:#b84b60;text-decoration:underline;word-break:break-all;">' + safeUrl + '</a></span>')}</td></tr>` : '';
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta http-equiv="X-UA-Compatible" content="IE=edge"><title>${escape(spec.subject)}</title></head>
<body style="margin-top:0;margin-right:0;margin-bottom:0;margin-left:0;background-color:#faf8f6;-webkit-text-size-adjust:100%;font-family:${font};">
<span style="display:none;font-size:1px;line-height:1px;color:#faf8f6;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${spec.preview}</span>
${table(`<tr><td align="center" bgcolor="#faf8f6" style="background-color:#faf8f6;padding-top:36px;padding-right:16px;padding-bottom:36px;padding-left:16px;">
<!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600"><tr><td><![endif]-->
${table(`<tr><td style="padding-top:0;padding-right:8px;padding-bottom:24px;padding-left:8px;"><a href="${site}" style="font-family:${font};font-size:28px;line-height:34px;font-weight:800;letter-spacing:-1px;color:#282328;text-decoration:none;">Lume<span style="font-family:${font};font-size:28px;line-height:34px;color:#e85a70;">.</span></a></td></tr>
<tr><td bgcolor="#ffffff" style="background-color:#ffffff;border-width:1px;border-style:solid;border-color:#ece4df;border-radius:24px;overflow:hidden;">
${table(`<tr><td bgcolor="#faeeed" style="background-color:#faeeed;padding-top:34px;padding-right:28px;padding-bottom:30px;padding-left:28px;border-top-left-radius:23px;border-top-right-radius:23px;">
<p style="font-family:${font};font-size:10px;line-height:18px;font-weight:bold;letter-spacing:2px;color:#b64c62;margin-top:0;margin-right:0;margin-bottom:18px;margin-left:0;">${spec.label}</p>
<h1 style="font-family:${font};font-size:34px;line-height:40px;letter-spacing:-1px;font-weight:800;color:#282328;margin-top:0;margin-right:0;margin-bottom:0;margin-left:0;">${spec.title}</h1></td></tr>
<tr><td style="padding-top:28px;padding-right:28px;padding-bottom:30px;padding-left:28px;">
${paragraph(spec.intro)}${steps}${button}${table(`${space(24)}<tr><td>${note}</td></tr>${spec.safety ? `<tr><td style="padding-top:20px;font-family:${font};font-size:11px;line-height:19px;color:#9b8c91;">${spec.safety}</td></tr>` : ''}${fallback}`, 'width="100%"')}
</td></tr>`, 'width="100%"')}
</td></tr>
<tr><td align="center" style="padding-top:24px;padding-right:12px;padding-bottom:0;padding-left:12px;">
<p style="font-family:${font};font-size:12px;line-height:20px;color:#9b8c91;margin-top:0;margin-right:0;margin-bottom:10px;margin-left:0;">Uma festa. Muitos olhares. Tudo guardado.</p>
<p style="font-family:${font};font-size:11px;line-height:19px;color:#a79ba0;margin-top:0;margin-right:0;margin-bottom:0;margin-left:0;"><a href="${site}/privacidade" style="color:#9b8c91;text-decoration:underline;font-family:${font};font-size:11px;line-height:19px;">Privacidade</a>&nbsp;&nbsp; · &nbsp;&nbsp;<a href="${site}/termos" style="color:#9b8c91;text-decoration:underline;font-family:${font};font-size:11px;line-height:19px;">Termos de uso</a></p>
</td></tr>`, 'width="100%" style="width:100%;max-width:600px;"')}
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>`, 'width="100%" style="width:100%;"')}
</body></html>`;
}

export function plainText(type, url) {
  const spec = emailTypes[type];
  return ['Lume', spec.intro, ...(spec.steps || []), spec.action + ': ' + url, spec.note, spec.safety, 'Uma festa. Muitos olhares. Tudo guardado.'].filter(Boolean).join('\n\n');
}
