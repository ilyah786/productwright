export default {
  title: 'A month grid of day cells is marked role="presentation" and also given aria-label="May": the role removes the element\'s meaning, so the label has nothing to name',
  viewport: { width: 1440, height: 900 },
  state: 'A swimming-lessons calendar showing May, fully drawn.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const el = document.querySelector('[data-fault]');
    const role = (el.getAttribute('role') || '').trim();
    const label = el.getAttribute('aria-label');
    return { present: (role === 'presentation' || role === 'none') && !!label, value: { role, ariaLabel: label, cells: el.children.length } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lesson calendar · Otterpool Swim School</title>
<style>
  :root { color-scheme: light; }
  html { background: #f6f9fb; color: #1d2833; font: 15px/1.4 system-ui, sans-serif; }
  body { margin: 0; padding: 24px 56px; }
  h1 { font-size: 27px; margin: 0 0 4px; }
  h2 { font-size: 20px; margin: 16px 0 8px; }
  .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; max-width: 900px; }
  .wd { font-weight: 700; padding: 4px 6px; }
  .day { min-height: 64px; padding: 6px; background: #ffffff; border: 1px solid #d3dde6; border-radius: 6px; box-sizing: border-box; }
  .day.lesson { background: #e3f1fb; border-color: #9cc6e4; }
  .day span { display: block; font-size: 13px; color: #2f4a63; }
  @media (max-width: 700px) { body { padding: 24px 12px; } .days { gap: 2px; } .wd { font-size: 13px; padding: 4px 2px; } .day { padding: 3px; } .day span { font-size: 11px; } }
</style>
</head>
<body>
<h1>Lesson calendar</h1>
<p>Stage 3, Wednesdays and Saturdays. Blue days have a lesson.</p>
<h2>May</h2>
<div class="days" role="⟦presentation¦group⟧" aria-label="May" data-fault>
  <div class="wd">Mon</div><div class="wd">Tue</div><div class="wd">Wed</div><div class="wd">Thu</div><div class="wd">Fri</div><div class="wd">Sat</div><div class="wd">Sun</div>
  <div class="day"></div><div class="day"></div><div class="day"></div><div class="day"></div><div class="day">1</div><div class="day lesson">2<span>09:15</span></div><div class="day">3</div>
  <div class="day">4</div><div class="day">5</div><div class="day lesson">6<span>17:30</span></div><div class="day">7</div><div class="day">8</div><div class="day lesson">9<span>09:15</span></div><div class="day">10</div>
  <div class="day">11</div><div class="day">12</div><div class="day lesson">13<span>17:30</span></div><div class="day">14</div><div class="day">15</div><div class="day lesson">16<span>09:15</span></div><div class="day">17</div>
  <div class="day">18</div><div class="day">19</div><div class="day lesson">20<span>17:30</span></div><div class="day">21</div><div class="day">22</div><div class="day lesson">23<span>09:15</span></div><div class="day">24</div>
  <div class="day">25</div><div class="day">26</div><div class="day lesson">27<span>17:30</span></div><div class="day">28</div><div class="day">29</div><div class="day lesson">30<span>09:15</span></div><div class="day">31</div>
</div>
</body>
</html>`,
};
