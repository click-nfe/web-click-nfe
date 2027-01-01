import { BriefcaseBusiness, Building2, Coins, PackageOpen, ReceiptText, Sparkle, TicketCheck } from "lucide-react";

const symbols = {
  single: ReceiptText,
  five: TicketCheck,
  ten: PackageOpen,
  team: BriefcaseBusiness,
  office: Building2,
  wallet: Coins,
};

// Small tilted, die-cut stickers in the same ink-on-paper style as the brand.
export function CreditSticker({ code }: { code: string }) {
  const Icon = symbols[code as keyof typeof symbols] ?? Coins;
  return (
    <span aria-hidden className="relative inline-grid size-14 -rotate-6 place-items-center rounded-[40%_52%_42%_50%] border border-black/10 bg-white text-[#181a15] shadow-[0_3px_0_#0002] motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:rotate-6 motion-safe:group-hover:scale-105">
      <Icon size={31} strokeWidth={2.45} />
      <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border-[2.5px] border-white bg-[#d2edbd] text-[#18331a]">
        <Sparkle size={14} fill="currentColor" strokeWidth={2} />
      </span>
    </span>
  );
}
