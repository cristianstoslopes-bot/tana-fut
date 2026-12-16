// Nacionalidade (como aparece no banco) → código do arquivo em /img/flags (bandeiras do pacote flag-icons, licença MIT).
export const FLAG: Record<string, string> = {
  Brasil: 'br', Espanha: 'es', Inglaterra: 'gb-eng', Japão: 'jp', França: 'fr', Itália: 'it', Alemanha: 'de', Argentina: 'ar',
  'Países Baixos': 'nl', Portugal: 'pt', Bélgica: 'be', Croácia: 'hr', Uruguai: 'uy', Turquia: 'tr', Dinamarca: 'dk', Rússia: 'ru',
  Suíça: 'ch', 'Estados Unidos': 'us', Colômbia: 'co', Sérvia: 'rs', Suécia: 'se', Polônia: 'pl', Ucrânia: 'ua', Nigéria: 'ng',
  'Costa do Marfim': 'ci', Marrocos: 'ma', México: 'mx', Austrália: 'au', Grécia: 'gr', Noruega: 'no', Camarões: 'cm', Gana: 'gh',
  Tchéquia: 'cz', Áustria: 'at', 'País de Gales': 'gb-wls', Senegal: 'sn', 'Bósnia e Herzegovina': 'ba', Escócia: 'gb-sct', Chile: 'cl',
  Canadá: 'ca', Equador: 'ec', Eslováquia: 'sk', Irlanda: 'ie', 'Arábia Saudita': 'sa', 'Coreia do Sul': 'kr', Romênia: 'ro',
  Hungria: 'hu', Eslovênia: 'si', Islândia: 'is', Paraguai: 'py', Peru: 'pe', Venezuela: 've', 'Irlanda do Norte': 'gb-nir',
  Argélia: 'dz', Geórgia: 'ge', Israel: 'il', Irã: 'ir', 'Nova Zelândia': 'nz', 'Macedônia do Norte': 'mk', Albânia: 'al', Egito: 'eg',
  'Costa Rica': 'cr', Finlândia: 'fi', Mali: 'ml', Montenegro: 'me', 'Burquina Fasso': 'bf', Gabão: 'ga', Bulgária: 'bg',
  'África do Sul': 'za', Guiné: 'gn', Gâmbia: 'gm', Libéria: 'lr', Togo: 'tg', Índia: 'in', 'Cabo Verde': 'cv', Bielorrússia: 'by',
  'Trinidad e Tobago': 'tt', Vietnã: 'vn', Tunísia: 'tn', Usbequistão: 'uz', 'República Democrática do Congo': 'cd',
  'República Centro-Africana': 'cf', Kosovo: 'xk', Panamá: 'pa', Zimbábue: 'zw', 'Guiné-Bissau': 'gw', Líbia: 'ly', Honduras: 'hn',
  Jamaica: 'jm', Bolívia: 'bo', 'Coreia do Norte': 'kp', China: 'cn', Catar: 'qa', Iraque: 'iq', Angola: 'ao', Moçambique: 'mz',
};
export function flagSrc(nationality?: string): string | undefined {
  const c = nationality && FLAG[nationality];
  return c ? `/img/flags/${c}.svg` : undefined;
}
