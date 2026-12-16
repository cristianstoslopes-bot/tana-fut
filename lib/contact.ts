/** Contato do dono do site (WhatsApp) para erros e anúncios. */
export const WHATSAPP_NUMBER = '5551989514648';
export const WHATSAPP_LABEL = '(51) 98951-4648';

export function whatsappLink(text: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export const ERROR_LINK = whatsappLink('Oi! Achei um erro no TANA FUT: ');
export const ADS_LINK = whatsappLink('Oi! Quero anunciar no TANA FUT.');
