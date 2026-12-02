const env = import.meta.env;

// Fail-closed: habilite explicitamente por build após confirmar o backend.
export const isPurchaseClaimEnabled = () => env.VITE_PURCHASE_CLAIM_ENABLED === 'true';
// Se claim não estiver habilitado, não permite criar compras sem ativação.
export const isPurchaseCreationEnabled = () => env.VITE_PURCHASE_CREATION_ENABLED === 'true' && isPurchaseClaimEnabled();

export const purchaseUnavailableMessage = 'A compra está temporariamente indisponível. Seus eventos, arquivos e acessos existentes continuam disponíveis. Tente novamente mais tarde.';
export const purchaseClaimUnavailableMessage = 'A ativação de compras está temporariamente indisponível. Sua compra foi preservada; entre novamente mais tarde para retomar a ativação.';
