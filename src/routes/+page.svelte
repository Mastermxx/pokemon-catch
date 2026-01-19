<script lang="ts">
	import {
		game,
		loadGameFromStorage,
		saveGameToStorage,
		startNewGame,
		ensureStarted,
		addCaught,
		addMoney,
		addXp,
		addShinySeen,
		addShinyCaught,
		levelFromXp
	} from '$lib/game/game_store.svelte';

	import MapTile from '$lib/components/MapTile.svelte';

	import { getGen1PokemonIdsByType, getPokemonName, prettyName } from '$lib/game/pokeapi';

	type Zone = 'water' | 'grass';
	type View = 'select' | 'encounter';

	const BASE_CATCH = 0.25;

	// Your preferred sprite source
	const spriteUrl = (id: number, shiny = false) =>
		`https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${shiny ? 'shiny/' : ''}${id}.png`;

	type Encounter = {
		zone: Zone;
		id: number;
		name: string;
		shiny: boolean;
		catchChance: number; // 0..1
	};

	let view = $state<View>('select');
	let encounter = $state<Encounter | null>(null);
	let message = $state<string>('');
	let busy = $state(false);

	const caughtCount = $derived(game.caughtIds.length);
	const level = $derived(levelFromXp(game.xp));

	// Selection screen tiles (2 water, 1 grass)
	const waterTileA = spriteUrl(7); // Squirtle
	const waterTileB = spriteUrl(60); // Poliwag
	const grassTile = spriteUrl(1); // Bulbasaur

	// Load from localStorage on init
	$effect(() => {
		loadGameFromStorage();
	});

	// Save to localStorage whenever the game changes
	$effect(() => {
		JSON.stringify(game);
		saveGameToStorage();
	});

	function clamp01(x: number) {
		return Math.max(0, Math.min(1, x));
	}

	function roll(prob: number) {
		return Math.random() < prob;
	}

	function randomPick<T>(arr: T[]): T {
		return arr[Math.floor(Math.random() * arr.length)];
	}

	function goToSelect() {
		view = 'select';
		encounter = null;
		message = '';
	}

	async function startEncounter(zone: Zone) {
		if (busy) return;
		busy = true;
		message = '';
		ensureStarted();

		try {
			const ids = await getGen1PokemonIdsByType(zone);
			const id = randomPick(ids);

			const name = await getPokemonName(id);

			// Keep shiny logic for counters (sprite stays the same for now)
			const shiny = roll(1 / 4096);
			if (shiny) addShinySeen();

			encounter = {
				zone,
				id,
				name,
				shiny,
				catchChance: BASE_CATCH
			};

			view = 'encounter';
		} catch {
			message = 'Failed to load Pokémon. Try again.';
		} finally {
			busy = false;
		}
	}

	function onRun() {
		goToSelect();
	}

	function onFeedApple() {
		if (!encounter) return;
		if (game.apples <= 0) return;

		game.apples -= 1;
		encounter.catchChance = clamp01(encounter.catchChance + 0.1);
		message = `Fed an apple. Catch chance is now ${Math.round(encounter.catchChance * 100)}%.`;
	}

	function onThrowRock() {
		if (!encounter) return;
		if (game.rocks <= 0) return;

		game.rocks -= 1;
		encounter.catchChance = clamp01(encounter.catchChance + 0.05);
		message = `Threw a rock. Catch chance is now ${Math.round(encounter.catchChance * 100)}%.`;
	}

	function onThrowPokeball() {
		if (!encounter) return;
		if (game.pokeballs <= 0) return;

		game.pokeballs -= 1;

		const success = roll(encounter.catchChance);

		if (success) {
			const wasNew = !game.caughtIds.includes(encounter.id);

			addCaught(encounter.id);
			if (encounter.shiny) addShinyCaught();

			addXp(wasNew ? 25 : 10);
			addMoney(wasNew ? 10 : 2);

			message = wasNew ? 'Gotcha! New Pokémon caught.' : 'Caught again (already in your dex).';

			setTimeout(() => {
				goToSelect();
			}, 600);
		} else {
			message = 'Oh no! It broke free.';
		}
	}
</script>

<div class="app">
	<header class="stats">
		{#if game.started}
			<button
				class="btn small"
				onclick={() => {
					startNewGame();
					goToSelect();
				}}
			>
				New game
			</button>
		{:else}
			<div class="spacer"></div>
		{/if}

		<div class="statline">
			<div class="pill"><strong>{caughtCount}/151</strong> caught</div>
			<div class="pill">shinies seen <strong>{game.shiniesSeen}</strong></div>
			<div class="pill">shinies caught <strong>{game.shiniesCaught}</strong></div>
			<div class="pill">pokeballs <strong>{game.pokeballs}</strong></div>
			<div class="pill">rocks <strong>{game.rocks}</strong></div>
			<div class="pill">apples <strong>{game.apples}</strong></div>
			<div class="pill">money <strong>{game.money}</strong></div>
			<div class="pill">xp <strong>{game.xp}</strong></div>
			<div class="pill">lvl <strong>{level}</strong></div>
		</div>
	</header>

	<main class="main">
		{#if !game.started}
			<div class="centerCard">
				<h1>Pokémon Catch</h1>
				<p>You start with 10 pokeballs, 10 rocks &amp; 10 apples.</p>
				<button
					class="btn"
					onclick={() => {
						startNewGame();
						goToSelect();
					}}
				>
					Start
				</button>
			</div>
		{:else if view === 'select'}
			<div class="tiles">
				<button class="tile" onclick={() => startEncounter('water')} disabled={busy}>
					<div class="tileTitle">Water</div>

					<div class="spriteRow">
						<MapTile src="/maps/water_sprite.png" seed={caughtCount + game.xp} alt="water map" />
					</div>

					<div class="tileHint">Click to search</div>
				</button>

				<button class="tile" onclick={() => startEncounter('grass')} disabled={busy}>
					<div class="tileTitle">Grass</div>

					<div class="spriteRow">
						<MapTile
							src="/maps/grass_sprite.png"
							seed={caughtCount + game.pokeballs}
							alt="grass map"
						/>
					</div>

					<div class="tileHint">Click to search</div>
				</button>
			</div>

			{#if message}
				<div class="message">{message}</div>
			{/if}
		{:else if view === 'encounter' && encounter}
			<div class="encounter">
				<div class="pokeCard">
					<div class="pokeName">
						{prettyName(encounter.name)}
						{#if encounter.shiny}
							<span class="shiny">✨ shiny</span>
						{/if}
					</div>

					<img
						class="pokeSprite"
						alt={encounter.name}
						src={spriteUrl(encounter.id, encounter.shiny)}
					/>

					<div class="rate">
						Catch chance: <strong>{Math.round(encounter.catchChance * 100)}%</strong>
					</div>
				</div>

				<div class="actions">
					<button class="btn" onclick={onFeedApple} disabled={game.apples <= 0}>🍎 Feed</button>
					<button class="btn" onclick={onThrowRock} disabled={game.rocks <= 0}>🪨 Rock</button>
					<button class="btn primary" onclick={onThrowPokeball} disabled={game.pokeballs <= 0}>
						⚪ Pokéball
					</button>
					<button class="btn ghost" onclick={onRun}>Run</button>
				</div>

				{#if message}
					<div class="message">{message}</div>
				{/if}
			</div>
		{/if}
	</main>
</div>

<style>
	.app {
		min-height: 100vh;
		display: grid;
		grid-template-rows: auto 1fr;
		background: #0b1020;
		color: #eaf0ff;
		font-family:
			ui-sans-serif,
			system-ui,
			-apple-system,
			Segoe UI,
			Roboto,
			Arial,
			sans-serif;
	}

	.stats {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 12px;
		align-items: center;
		padding: 14px 16px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
		background: rgba(255, 255, 255, 0.04);
	}

	.spacer {
		width: 88px;
	}

	.statline {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		justify-content: flex-start;
	}

	.pill {
		padding: 6px 10px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.08);
		border: 1px solid rgba(255, 255, 255, 0.1);
		font-size: 13px;
	}

	.main {
		display: grid;
		place-items: center;
		padding: 24px 16px;
	}

	.centerCard {
		width: min(520px, 100%);
		padding: 20px;
		border-radius: 16px;
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid rgba(255, 255, 255, 0.12);
		text-align: center;
	}

	.centerCard h1 {
		margin: 0 0 8px 0;
		font-size: 26px;
	}

	.centerCard p {
		margin: 0 0 14px 0;
		opacity: 0.85;
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 260px));
		gap: 16px;
		width: min(700px, 100%);
	}

	.tile {
		cursor: pointer;
		padding: 16px;
		border-radius: 16px;
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid rgba(255, 255, 255, 0.12);
		color: inherit;
		text-align: left;
	}

	.tile:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.tileTitle {
		font-weight: 700;
		margin-bottom: 8px;
	}

	.tileHint {
		margin-top: 8px;
		opacity: 0.75;
		font-size: 13px;
	}

	.spriteRow {
		display: flex;
		gap: 10px;
		align-items: center;
		min-height: 56px;
	}

	.spriteRow img {
		image-rendering: pixelated;
		width: 56px;
		height: 56px;
	}

	.encounter {
		width: min(520px, 100%);
		display: grid;
		gap: 14px;
	}

	.pokeCard {
		padding: 16px;
		border-radius: 16px;
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid rgba(255, 255, 255, 0.12);
		text-align: center;
	}

	.pokeName {
		font-weight: 800;
		font-size: 18px;
		display: flex;
		gap: 10px;
		justify-content: center;
		align-items: center;
	}

	.shiny {
		font-size: 13px;
		opacity: 0.9;
		padding: 2px 8px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.1);
		border: 1px solid rgba(255, 255, 255, 0.12);
	}

	.pokeSprite {
		margin-top: 10px;
		width: 120px;
		height: 120px;
		image-rendering: pixelated;
	}

	.rate {
		margin-top: 8px;
		opacity: 0.85;
	}

	.actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.btn {
		cursor: pointer;
		padding: 10px 12px;
		border-radius: 12px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		background: rgba(255, 255, 255, 0.08);
		color: inherit;
		font-weight: 700;
	}

	.btn.small {
		padding: 8px 10px;
		border-radius: 10px;
		font-size: 13px;
		width: 88px;
	}

	.btn.primary {
		background: rgba(120, 160, 255, 0.25);
		border-color: rgba(120, 160, 255, 0.45);
	}

	.btn.ghost {
		background: transparent;
	}

	.btn:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.message {
		margin-top: 10px;
		padding: 10px 12px;
		border-radius: 12px;
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid rgba(255, 255, 255, 0.1);
		opacity: 0.9;
		text-align: center;
	}
</style>
