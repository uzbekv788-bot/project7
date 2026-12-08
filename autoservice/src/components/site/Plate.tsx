import { splitPlate } from "@/lib/format";

/** Uzbek private licence plate: region | letters and digits | flag */
export function Plate({ value, size = "md" }: { value: string; size?: "sm" | "md" }) {
  const { region, rest } = splitPlate(value);
  const small = size === "sm";
  return (
    <span
      aria-label={`Госномер ${region} ${rest}`}
      className={`inline-flex items-stretch rounded-[5px] border-[1.5px] border-ink bg-white font-mono font-medium text-ink ${
        small ? "h-6 text-[12px]" : "h-8 text-[15px]"
      }`}
    >
      <span
        className={`flex items-center border-r-[1.5px] border-ink ${small ? "px-1.5" : "px-2"}`}
      >
        {region}
      </span>
      <span className={`flex items-center whitespace-nowrap ${small ? "px-1.5" : "px-2.5"}`}>
        {rest}
      </span>
      <span
        className={`flex flex-col items-center justify-center gap-[2px] ${small ? "pr-1.5" : "pr-2"}`}
      >
        <span
          aria-hidden
          className={`flex flex-col overflow-hidden rounded-[1px] ${small ? "w-3" : "w-4"}`}
        >
          <span className="h-[3px] bg-[#0099b5]" />
          <span className="h-[0.5px] bg-[#ce1126]" />
          <span className="h-[3px] bg-white" />
          <span className="h-[0.5px] bg-[#ce1126]" />
          <span className="h-[3px] bg-[#1eb53a]" />
        </span>
        <span className={`leading-none ${small ? "text-[7px]" : "text-[8px]"}`}>UZ</span>
      </span>
    </span>
  );
}
