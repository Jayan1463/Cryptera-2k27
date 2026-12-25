import { useEffect, useState } from 'react';

const phone = matchMedia(
  '(max-width: 767px), (pointer: coarse) and (max-height: 540px) and (max-width: 970px)',
);

export function usePhoneLayout() {
  const [compact, setCompact] = useState(phone.matches);
  useEffect(() => {
    const update = () => setCompact(phone.matches);
    phone.addEventListener('change', update);
    update();
    return () => phone.removeEventListener('change', update);
  }, []);
  return compact;
}
