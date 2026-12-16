import 'server-only';

/**
 * Adaptador para uma API esportiva LICENCIADA (ex.: dados de mercado, valores, escalações ao vivo).
 * Nenhum provedor está configurado. Para ativar:
 *   1. Contrate um provedor que permita uso no seu produto.
 *   2. Defina SPORTS_API_KEY (e SPORTS_API_URL) nas variáveis de ambiente do servidor.
 *   3. Implemente fetchPlayerMarket abaixo mapeando a resposta do provedor.
 * Enquanto isso, a função retorna null e nenhuma tela mostra valores de mercado.
 */
export interface MarketInfo { playerId: string; club?: string; marketValueEur?: number; contractUntil?: string; source: string }

export async function fetchPlayerMarket(playerId: string): Promise<MarketInfo | null> {
  const key = process.env.SPORTS_API_KEY, url = process.env.SPORTS_API_URL;
  if (!key || !url) return null;
  void playerId;
  throw new Error('Adaptador da API esportiva ainda não implementado para o provedor escolhido.');
}
