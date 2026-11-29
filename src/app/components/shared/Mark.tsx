import markUrl from "../../../assets/monogram/vk-mark-square.svg";

type MarkProps = {
  /** Rendered edge length in px. The mark is square. */
  size: number;
  /** Leave empty when the surrounding link or text already names it. */
  alt?: string;
  className?: string;
};

/** The VK monogram: an ink square with the 2x2 keycap cluster. Fixed artwork, never recoloured. */
export function Mark({ size, alt = "", className = "" }: MarkProps) {
  return <img src={markUrl} alt={alt} width={size} height={size} className={`block ${className}`.trim()} />;
}
