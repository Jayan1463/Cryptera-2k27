import { useState, type ButtonHTMLAttributes, type MouseEvent } from 'react';

export type EnchantedVariant =
  | 'brass'
  | 'parchment'
  | 'spell'
  | 'ghost'
  | 'wood'
  | 'crystal'
  | 'rune';

interface EnchantedButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: EnchantedVariant;
  size?: 'sm' | 'md' | 'lg';
}

export function EnchantedButton({
  variant = 'brass',
  size = 'md',
  className = '',
  onMouseMove,
  children,
  type = 'button',
  ...rest
}: EnchantedButtonProps) {
  const [sheen, setSheen] = useState({ x: 50, y: 50, active: false });

  const handleMove = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSheen({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
    onMouseMove?.(e);
  };

  const sizeClass =
    size === 'sm'
      ? 'px-4 py-2 text-xs'
      : size === 'lg'
        ? 'px-7 py-3.5 text-sm'
        : 'px-5 py-2.5 text-xs';

  const variantClass: Record<EnchantedVariant, string> = {
    brass:
      'bg-[#C99B49] text-[#14100B] border border-[#E5C176] hover:bg-[#D8AD5C] shadow-[0_6px_22px_rgba(201,155,73,0.28)] font-semibold',
    parchment:
      'bg-[#F2E5CA] text-[#2A1D12] border border-[#B89558] hover:bg-[#F7EDD8] shadow-[0_6px_20px_rgba(0,0,0,0.3)] font-semibold',
    spell:
      'bg-[#1B2230] text-[#F1E6D0] border border-[#C99B49]/60 hover:border-[#E4BF73] hover:bg-[#232C3E] font-medium',
    wood:
      'bg-[#3A2416] text-[#F2DFBE] border border-[#7E5530] hover:bg-[#492E1C] shadow-[inset_0_1px_0_rgba(255,214,158,0.2),0_6px_18px_rgba(0,0,0,0.45)] font-medium',
    crystal:
      'bg-[#192A42] text-[#EAF3FF] border border-[#6E9DD6]/75 hover:bg-[#223856] shadow-[0_6px_22px_rgba(91,137,199,0.26)] font-medium',
    rune:
      'bg-[#11131A] text-[#E6C57B] border border-[#D4A853]/55 hover:border-[#F5D388] hover:bg-[#191D29] font-medium',
    ghost:
      'bg-transparent text-[#E5D8BF] border border-[#D4A853]/30 hover:border-[#D4A853]/70 hover:bg-[#D4A853]/10 font-medium',
  };

  return (
    <button
      type={type}
      onMouseMove={handleMove}
      onMouseLeave={() => setSheen((s) => ({ ...s, active: false }))}
      className={`enchanted-action relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-sm whitespace-nowrap shrink-0 tracking-wide transition-all duration-150 ease-out active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C176] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0E14] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${variantClass[variant]} ${className}`}
      {...rest}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: sheen.active ? 1 : 0,
          background: `radial-gradient(circle 90px at ${sheen.x}% ${sheen.y}%, rgba(255,244,214,0.35), transparent 72%)`,
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
