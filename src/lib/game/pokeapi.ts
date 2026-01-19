const typeCache = new Map<string, number[]>();

function idFromUrl(url: string): number | null {
	// e.g. https://pokeapi.co/api/v2/pokemon/7/
	const match = url.match(/\/pokemon\/(\d+)\//);
	return match ? Number(match[1]) : null;
}

export async function getGen1PokemonIdsByType(type: 'water' | 'grass'): Promise<number[]> {
	const cached = typeCache.get(type);
	if (cached) return cached;

	const res = await fetch(`https://pokeapi.co/api/v2/type/${type}`);
	if (!res.ok) throw new Error(`Failed to fetch type ${type}`);

	const data = (await res.json()) as {
		pokemon: Array<{ pokemon: { name: string; url: string } }>;
	};

	const ids = data.pokemon
		.map((p) => idFromUrl(p.pokemon.url))
		.filter((x): x is number => typeof x === 'number' && x >= 1 && x <= 151);

	const unique = Array.from(new Set(ids));
	typeCache.set(type, unique);
	return unique;
}

export async function getPokemonName(id: number): Promise<string> {
	const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
	if (!res.ok) throw new Error(`Failed to fetch pokemon ${id}`);
	const data = (await res.json()) as { name: string };
	return data.name;
}

export function prettyName(name: string) {
	return name
		.split('-')
		.map((w) => w.slice(0, 1).toUpperCase() + w.slice(1))
		.join(' ');
}
