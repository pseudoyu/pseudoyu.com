<script setup lang="ts">
const props = defineProps<{ k: string }>()
// One small figure per kind of agent, in the Machine's pixels and one colour, never the makers' own marks: a little
// critter for Claude, a prompt cut out of a block for Codex, a four-point spark for Gemini. Alma is the admin's own,
// so it gets its app's girl: a bob with a clip on one side, eyes closed, a dark collar. Any other kind gets a robot's
// head (its name goes beside it). Each is a 12 by 12 bitmap, `#` a lit pixel
const FIG: Record<string, string[]> = {
  claude: [
    '............',
    '............',
    '..########..',
    '..#.####.#..',
    '..#.####.#..',
    '############',
    '############',
    '..########..',
    '..########..',
    '..#.#..#.#..',
    '..#.#..#.#..',
    '............',
  ],
  codex: [
    '............',
    '.##########.',
    '############',
    '##.#########',
    '###.########',
    '####.#######',
    '###.########',
    '##.###....##',
    '############',
    '.##########.',
    '............',
    '............',
  ],
  gemini: [
    '.....#......',
    '.....#......',
    '.....#......',
    '....###.....',
    '..#######...',
    '###########.',
    '..#######...',
    '....###.....',
    '.....#......',
    '.....#......',
    '.....#......',
    '............',
  ],
  alma: [
    '...######...',
    '..########.#',
    '.########.#.',
    '.##########.',
    '.##########.',
    '.##..##..##.',
    '.##########.',
    '.#.######.#.',
    '.#..####..#.',
    '.##..##..##.',
    '..###..###..',
    '.##########.',
  ],
  agent: [
    '.....#......',
    '.....#......',
    '.##########.',
    '.#........#.',
    '.#.##..##.#.',
    '.#.##..##.#.',
    '.#........#.',
    '##..####..##',
    '.#........#.',
    '.##########.',
    '...#....#...',
    '..##....##..',
  ],
}
// each figure as one path of unit squares, worked out once
const PATH = Object.fromEntries(Object.entries(FIG).map(([k, rows]) => [
  k,
  rows.flatMap((r, y) => [...r].map((c, x) => c === '#'
    ? `M${x} ${y}h1v1h-1z`
    : '')).join(''),
]))
const d = computed(() => PATH[props.k] ?? PATH.agent)
</script>

<template>
  <svg class="amark" viewBox="0 0 12 12" aria-hidden="true" shape-rendering="crispEdges">
    <path :d="d" />
  </svg>
</template>

<style scoped>
.amark {
  display: block;
  flex: none;
  fill: currentColor;
}
</style>
