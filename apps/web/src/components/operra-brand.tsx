import Image from "next/image";
import Link from "next/link";
import { cx } from "@/utils/cx";

type OperraBrandProps = {
  href?: string;
  compact?: boolean;
  className?: string;
  markClassName?: string;
};

export function OperraBrand({
  href = "/",
  compact = false,
  className,
  markClassName,
}: OperraBrandProps) {
  return (
    <Link
      href={href}
      className={cx("inline-flex w-fit items-center gap-3 text-text-primary", className)}
      aria-label="Operra home"
    >
      <span
        className={cx(
          "relative block size-11 shrink-0 overflow-hidden rounded-full",
          markClassName,
        )}
        aria-hidden="true"
      >
        <Image
          src="/images/operra-mark.png"
          alt=""
          fill
          priority
          sizes="44px"
          className="scale-[1.72] object-contain"
        />
      </span>
      {!compact && <span className="font-serif text-title-1-medium lowercase">operra</span>}
    </Link>
  );
}
