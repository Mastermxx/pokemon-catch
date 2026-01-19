<script lang="ts">
	let {
		src,
		size = 250,
		seed = 0,
		alt = 'map tile'
	}: { src: string; size?: number; seed?: number; alt?: string } = $props();

	let posX = $state(50);
	let posY = $state(50);

	function reroll() {
		// random background position (0–100%)
		posX = Math.floor(Math.random() * 101);
		posY = Math.floor(Math.random() * 101);
	}

	$effect(() => {
		seed;
		reroll();
	});
</script>

<div
	class="tile"
	aria-label={alt}
	style={`
		width:${size}px;
		height:${size}px;
		background-image:url(${src});
		background-size:cover;
		background-position:${posX}% ${posY}%;
	`}
></div>

<style>
	.tile {
		border-radius: 16px;
		border: 1px solid rgba(255, 255, 255, 0.12);
		background-repeat: no-repeat;
		image-rendering: pixelated;
		background-color: rgba(255, 255, 255, 0.06);
	}
</style>
