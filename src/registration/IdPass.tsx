import { Download } from 'lucide-react';
import { money, tracks, type Confirmation, type Participant } from './api';

function download(person: Participant) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 620;
  const ctx = canvas.getContext('2d')!;
  const ground = ctx.createRadialGradient(540, 300, 20, 540, 300, 580);
  ground.addColorStop(0, '#772734');
  ground.addColorStop(1, '#270e19');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 1080, 620);
  ctx.strokeStyle = '#dbad59';
  for (const inset of [22, 32]) {
    ctx.lineWidth = inset === 22 ? 4 : 1;
    ctx.strokeRect(inset, inset, 1080 - 2 * inset, 620 - 2 * inset);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2cc80';
  ctx.font = '60px "Almendra SC", Georgia';
  ctx.fillText('Cryptera 2K27', 540, 135);
  ctx.font = '32px Georgia';
  ctx.fillText('✦    PARTICIPANT ID PASS    ✦', 540, 205);
  ctx.fillStyle = '#fff0d1';
  ctx.font = 'bold 66px Almendra, Georgia';
  ctx.fillText(person.name, 540, 335, 930);
  ctx.font = 'bold 56px Georgia';
  ctx.fillText(person.cryptera_id, 540, 432, 930);
  ctx.fillStyle = '#eed199';
  ctx.font = '28px Georgia';
  ctx.fillText(
    'Participant identification only · Payment verified separately',
    540,
    544,
    940,
  );
  const link = document.createElement('a');
  link.download = person.cryptera_id + '.png';
  link.href = canvas.toDataURL();
  link.click();
}

export function IdPass({ record }: { record: Confirmation }) {
  const { participant, registrations } = record;
  return (
    <>
      <div className="reg-pass">
        <span>✦ Cryptera 2K27 · ID Pass ✦</span>
        <strong>{participant.name}</strong>
        <b>{participant.cryptera_id}</b>
        <button type="button" onClick={() => download(participant)}>
          <Download size={17} />
          Download ID pass
        </button>
      </div>
      {registrations.map((order) => (
        <div className="reg-order" key={order.order_code}>
          <b>{order.pass_name || order.event_title || tracks[order.track]}</b> ·{' '}
          {order.order_code}
          <p>
            {money(order.expected_amount)} · Payment {order.payment_status}
          </p>
          {order.team_members?.map((member) => (
            <div key={member.cryptera_id}>
              {member.name} · <b>{member.cryptera_id}</b>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
