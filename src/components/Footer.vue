<template>
  <footer class="foot copyright">
    <VisitorBadge />
    <div class="r">
      <nav class="links" aria-label="More">
        <RouterLink class="btn sm" to="/about">
          About
        </RouterLink>
        <RouterLink class="btn sm" to="/friends">
          Friends
        </RouterLink>
        <RouterLink class="btn sm" to="/sponsors-list">
          Sponsors
        </RouterLink>
        <RouterLink class="btn sm" to="/podcasts">
          Podcasts
        </RouterLink>
        <a class="btn sm" href="/feed.xml" target="_blank">RSS</a>
        <a class="btn sm" href="https://github.com/pseudoyu" target="_blank">GitHub</a>
      </nav>
      <q>If even a single person remembers you, then maybe you never really die at all.</q>
      <p class="lbl">
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank">CC BY-NC-SA 4.0</a> · 2020–present © pseudoyu
      </p>
    </div>
  </footer>
</template>

<style>
.foot {
  max-width: 1160px;
  margin: 72px auto 0;
  padding-top: 32px;
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 40px;
  align-items: start;
  border-top: 1px solid var(--groove-a);
  box-shadow: inset 0 1px var(--groove-b);
}
.foot .links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.foot q {
  display: block;
  margin-top: 18px;
  font: 400 13px/20px var(--font-mono);
  color: var(--color-text-secondary);
  quotes: '“' '”';
}
.foot .lbl {
  margin-top: 10px;
}
.foot .lbl a {
  color: inherit;
  text-decoration: none;
}
.foot .lbl a:hover {
  background: var(--color-sel);
  color: var(--color-on-sel);
}
.no-copyright ~ .copyright,
main > :has(.no-copyright) ~ .copyright {
  display: none;
}
@media (max-width: 640px) {
  .foot {
    grid-template-columns: 1fr;
    gap: 24px;
  }
}
</style>
