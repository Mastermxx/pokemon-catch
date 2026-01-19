export type GameState = {
	started: boolean;

	caughtIds: number[];
	shiniesSeen: number;
	shiniesCaught: number;

	money: number;
	xp: number;

	pokeballs: number;
	rocks: number;
	apples: number;
};

const STORAGE_KEY = 'pokemon-catch-game:v1';

function defaultState(): GameState {
	return {
		started: false,

		caughtIds: [],
		shiniesSeen: 0,
		shiniesCaught: 0,

		money: 0,
		xp: 0,

		pokeballs: 10,
		rocks: 10,
		apples: 10
	};
}

// Svelte 5 rune store (no $effect here)
export const game = $state<GameState>(defaultState());

export function loadGameFromStorage() {
	if (typeof window === 'undefined') return;

	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return;

		const parsed = JSON.parse(raw) as Partial<GameState>;
		Object.assign(game, defaultState(), parsed);
	} catch {
		// ignore corrupted localStorage
	}
}

export function saveGameToStorage() {
	if (typeof window === 'undefined') return;

	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
	} catch {
		// ignore storage errors
	}
}

export function startNewGame() {
	Object.assign(game, defaultState(), { started: true });
}

export function ensureStarted() {
	if (!game.started) game.started = true;
}

export function addCaught(id: number) {
	if (!game.caughtIds.includes(id)) {
		game.caughtIds = [...game.caughtIds, id];
	}
}

export function addXp(amount: number) {
	game.xp += amount;
}

export function addMoney(amount: number) {
	game.money += amount;
}

export function addShinySeen() {
	game.shiniesSeen += 1;
}

export function addShinyCaught() {
	game.shiniesCaught += 1;
}

export function levelFromXp(xp: number) {
	// simple progression
	return Math.floor(xp / 100) + 1;
}
