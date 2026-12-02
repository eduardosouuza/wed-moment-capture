// Preserve existing optional sale notifications without injecting customer HTML.
export async function notifySale(plan: string, amount: number, guest: boolean) {
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
  const chatId = Deno.env.get('TELEGRAM_CHAT_ID');
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', signal: AbortSignal.timeout(3000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: `Nova venda Lume: ${plan}, R$ ${amount.toFixed(2)}. ${guest ? 'Aguardando cadastro.' : 'Pagamento ativado.'}` }),
    });
  } catch { console.error('Sale notification failed'); }
}
