const PAGE_SIZE = 1000;
const PARALLEL_PAGES = 4;

type PageResult = { data: any[] | null; error: any };

/**
 * Busca todas as linhas de uma consulta. O Supabase devolve no máximo 1000 por vez,
 * então somas e contagens feitas sobre uma consulta simples saem menores que o real.
 *
 * `buildQuery` monta a consulta do zero a cada página. A tabela precisa ter `id`.
 */
export async function fetchAll(buildQuery: () => any): Promise<{ data: any[] | null; error: any }> {
  const fetchPage = (page: number): PromiseLike<PageResult> =>
    buildQuery()
      .order("id")
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

  const rows = new Map<string, any>(); // por id: um pedido novo no meio da busca pode repetir linhas
  let nextPage = 0;
  let pagesToFetch = 1;

  for (;;) {
    const results = await Promise.all(Array.from({ length: pagesToFetch }, (_, i) => fetchPage(nextPage + i)));
    for (const { data, error } of results) {
      if (error) return { data: null, error };
      for (const row of data ?? []) rows.set(row.id, row);
      if ((data?.length ?? 0) < PAGE_SIZE) return { data: [...rows.values()], error: null };
    }
    nextPage += pagesToFetch;
    pagesToFetch = PARALLEL_PAGES;
  }
}
