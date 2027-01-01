// Shared by the tour texture and the programme. The extra space beyond the
// 500px shield is transparent so the sparks can extend past the gold edge.
export const cardWidth = 700;
export const cardHeight = 900;

const houses = [
  { ink: '#27060c', enamel: '#941421', light: '#ff4543' },
  { ink: '#071328', enamel: '#174887', light: '#479aff' },
  { ink: '#041e11', enamel: '#096039', light: '#69ee83' },
];

const lion =
  'M-23 -15L-35 -19L-29 -27L-20 -28L-14 -35L-5 -33L2 -38L4 -31Q22 -27 20 -9L12 -16L17 1L6 -5L4 5L16 15Q32 17 28 -6Q24 -22 37 -30L34 -21L43 -24Q45 -11 34 -11Q41 14 24 21L26 32L14 42L2 42L7 35L14 34L13 26L-2 21L-9 32L-24 36L-31 44L-43 42L-39 34L-31 33L-17 23L-18 14L-10 7L-17 3L-28 11L-40 7L-41 -2L-34 1L-31 -1L-28 4L-16 -7L-19 -13L-28 -11L-35 -14L-19 -17L-14 -22L-22 -21Z M-21 -25L-15 -25L-19 -23Z';
const wing =
  'M-5 10L-14 3Q-39 1 -45 -31L-27 -19L-36 -35Q-15 -26 -11 -8L-3 -3Z M-10 8L-24 20L-20 9L-35 12L-26 4L-41 1L-31 -3L-17 3Z';
const serpent =
  'M-30 -15C-27 -46 24 -46 24 -18C24 3 -17 3 -17 22C-17 44 28 32 20 14Q15 4 2 17Q15 -7 32 8C55 38 -20 62 -32 30C-46 -5 9 -6 9 -19Q8 -33 -13 -23L-8 -17L-18 -9L-31 -10L-36 -5L-34 -13L-43 -14Z M-23 -17L-18 -16L-21 -14Z';

type Brush = CanvasRenderingContext2D;
function crest(c: Brush, index: number) {
  c.save();
  c.translate(350, 54);
  c.scale(0.83, 0.74);
  const gold = c.createLinearGradient(-35, -38, 39, 48);
  gold.addColorStop(0, '#ffcf66');
  gold.addColorStop(0.5, '#fff3bd');
  gold.addColorStop(1, '#d69532');
  const badge = new Path2D(
    'M0 -62Q26 -50 57 -47L51 8Q48 47 0 71Q-48 47 -51 8L-57 -47Q-26 -50 0 -62Z',
  );
  const enamel = c.createLinearGradient(0, -50, 20, 65);
  enamel.addColorStop(0, houses[index].enamel);
  enamel.addColorStop(1, houses[index].ink);
  c.shadowColor = '#090308';
  c.shadowBlur = 12;
  c.shadowOffsetY = 8;
  c.fillStyle = enamel;
  c.fill(badge);
  c.shadowColor = 'transparent';
  c.lineWidth = 6;
  c.strokeStyle = gold;
  c.stroke(badge);
  c.scale(0.89, 0.89);
  c.lineWidth = 1.6;
  c.stroke(badge);
  c.fillStyle = gold;
  if (index === 1) {
    for (let i = 0; i < 2; i++) {
      c.fill(new Path2D(wing));
      c.scale(-1, 1);
    }
    c.fill(
      new Path2D(
        'M-15 -16Q-14 -27 0 -24L9 -27L4 -18L10 12L5 19L17 34L5 30L0 46L-5 30L-17 34L-5 19L-10 9L-5 -17Z',
      ),
    );
  } else c.fill(new Path2D(index === 0 ? lion : serpent), 'evenodd');
  c.restore();
}

export function drawCard(c: Brush, index: number, photo?: HTMLImageElement) {
  const { ink, enamel, light } = houses[index];
  c.clearRect(0, 0, cardWidth, cardHeight);
  c.save();
  const gold = c.createLinearGradient(90, 20, 563, 818);
  [
    '#855121',
    '#fff29f',
    '#b16929',
    '#fee3a1',
    '#ffce6b',
    '#af682e',
    '#fff7c2',
    '#ae6727',
    '#ffde8d',
  ].forEach((color, i) => gold.addColorStop(i / 8, color));
  const shield = new Path2D(
    'M350 42Q223 52 140 129L99 146L107 184V719L100 738L111 777Q292 810 350 857Q408 810 589 777L600 738L593 719V184L601 146L560 129Q477 52 350 42Z',
  );
  const body = c.createRadialGradient(350, 470, 20, 350, 510, 375);
  body.addColorStop(0, enamel);
  body.addColorStop(.48, ink);
  body.addColorStop(1, '#08080d');
  c.fillStyle = body;
  c.shadowColor = light;
  c.shadowBlur = 30;
  c.fill(shield);
  c.strokeStyle = gold;
  c.lineWidth = 11;
  c.stroke(shield);
  c.shadowBlur = 0;
  c.strokeStyle = enamel;
  c.lineWidth = 3;
  c.stroke(shield);

  if (photo) {
    // Map the complete square source to the opening. Only the shape of the
    // gold arch trims the corners, with no face crop or extra zoom.
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.clip(
      new Path2D(
        'M350 65Q230 77 151 146L124 161V479L157 510H543L576 479V161L549 146Q470 77 350 65Z',
      ),
    );
    c.drawImage(photo, 124, 59, 452, 452);
    c.restore();
  }

  c.strokeStyle = gold;
  c.fillStyle = gold;
  for (const side of [-1, 1]) {
    c.save();
    c.translate(350, 0);
    c.scale(side, 1);
    c.lineWidth = 3;
    c.stroke(
      new Path2D(
        'M0 65Q120 77 199 146L226 161V479L193 510H0M226 479V709Q201 718 198 757Q87 777 0 828',
      ),
    );
    c.lineWidth = 1.6;
    c.stroke(
      new Path2D(
        'M0 54Q120 65 206 137L239 154V722L231 765Q87 793 0 840M226 450Q222 499 156 510',
      ),
    );
    c.fill(
      new Path2D(
        'M246 149L218 163L226 211L230 166ZM237 689L222 727L166 767L232 747ZM0 804L6 813L0 821Z',
      ),
    );
    c.restore();
  }
  c.fill(
    new Path2D(
      'M350 489L357 503L372 510L357 517L350 531L343 517L328 510L343 503Z',
    ),
  );
  c.fillStyle = ink;
  c.fill(new Path2D('M350 498L356 510L350 522L344 510Z'));
  crest(c, index);
  c.restore();
}
