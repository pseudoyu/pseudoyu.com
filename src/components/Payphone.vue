<script setup lang="ts">
// /chat: the payphone the Machine rings. Each line is one of the Cal.com bookings below
</script>

<template>
  <div class="payphone not-prose">
    <div class="obj">
      <PhoneBooth ringing />
    </div>
    <div>
      <div class="lbl">
        Line 4
      </div>
      <p>It rang, so you are here. Lift the handset, or pick a line below. Both are Cal.com bookings further down this page.</p>
      <div class="tbl lines">
        <a class="tr" href="#约个时间聊聊天"><b>Chat</b><span class="u">10 min · free</span></a>
        <a class="tr" href="#预约咨询"><b>Consulting</b><span class="u">40 min · paid</span></a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.payphone {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 40px;
  align-items: start;
  margin: 8px 0 40px;
}
p {
  margin-top: 8px;
  font: 400 15px/24px var(--font-body);
  color: var(--color-text-secondary);
}
.lines {
  margin-top: 18px;
  max-width: 360px;
}
.lines .tr {
  grid-template-columns: 1fr auto;
}
.lines b {
  font-weight: 600;
}
@media (max-width: 640px) {
  .payphone {
    grid-template-columns: 1fr;
    gap: 20px;
  }
}
</style>
