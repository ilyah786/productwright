export default {
  title: 'A 32 px round badge prints the word "Unconfirmed" instead of initials; the word runs out of the circle and over the reader\'s name beside it',
  viewport: { width: 1280, height: 800 },
  state: 'A library desk-booking list, fully drawn; the third row is a reader whose card is not yet checked.',
  axeRules: [],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]', '[data-fault] + .who'],
  probe: async () => {
    const holder = document.querySelector('[data-fault]');
    const name = holder.nextElementSibling;
    const hb = holder.getBoundingClientRect();
    const rs = textRects(holder);
    const left = Math.min(...rs.map((r) => r.left)), right = Math.max(...rs.map((r) => r.right));
    const spill = Math.round(Math.max(right - hb.right, hb.left - left, 0));
    const onName = rs.reduce((s, r) => s + overlapArea(r, name.getBoundingClientRect()), 0);
    const beyond = Math.round(Math.min(Math.max(right - hb.right, hb.left - left), right - name.getBoundingClientRect().left));
    return { present: spill > 1 && onName > 0, value: { beyondLimitPx: beyond, holderWidth: Math.round(hb.width), textWidth: Math.round(right - left), spillPx: spill, overlapOnNamePx2: onName } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Reading room bookings · Elmbrook Library</title>
<style>
  :root { color-scheme: dark; }
  html { background: #15181d; color: #e6e8eb; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  header { display: flex; align-items: center; justify-content: space-between; padding: 12px 32px; border-bottom: 1px solid #2c323a; }
  h1 { font-size: 22px; margin: 0; }
  header a { color: #9ccaff; display: inline-flex; align-items: center; min-height: 44px; padding: 0 8px; }
  main { max-width: 760px; padding: 16px 32px 40px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: 8px; padding: 12px 0; border-bottom: 1px solid #2c323a; }
  .badge { flex: 0 0 auto; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
           background: #2f5d8a; color: #ffffff; font-weight: 700; font-size: 15px; white-space: nowrap; }
  .who { font-weight: 600; }
  .when { margin-left: auto; color: #b9c0ca; }
</style>
</head>
<body>
<header>
  <h1>Reading room bookings</h1>
  <a href="#print">Print the list</a>
</header>
<main>
  <p>Desks booked for Thursday 9 April. Readers whose library card has not been checked yet are marked at the desk.</p>
  <ul>
    <li><span class="badge" aria-hidden="true">MT</span><span class="who">Mina Torvald</span><span class="when">Desk 3 · 09:30–12:00</span></li>
    <li><span class="badge" aria-hidden="true">JO</span><span class="who">Jonah Okafor</span><span class="when">Desk 7 · 10:00–13:00</span></li>
    <li><span class="badge" aria-hidden="true" data-fault>⟦Unconfirmed¦U⟧</span><span class="who">Pia Lindqvist</span><span class="when">Desk 2 · 11:00–12:30</span></li>
    <li><span class="badge" aria-hidden="true">RA</span><span class="who">Ravi Achebe</span><span class="when">Desk 5 · 13:00–16:00</span></li>
    <li><span class="badge" aria-hidden="true">EK</span><span class="who">Edda Kowal</span><span class="when">Desk 1 · 14:00–17:00</span></li>
  </ul>
  <p id="print">Four desks are still free after 15:00.</p>
</main>
</body>
</html>`,
};
