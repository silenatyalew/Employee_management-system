import { useRef, useEffect } from "react";

export default function InteractiveCard({
  children,
  className = "",
  as: Tag = "div",
  interactive = true,
  ...props
}) {
  const ref = useRef(null);

  useEffect(() => {
    if (!interactive) return;
    const el = ref.current;
    if (!el) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    function onMove(event) {
      const rect = el.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      const tiltX = (0.5 - y) * 7;
      const tiltY = (x - 0.5) * 7;
      el.style.setProperty("--rx", `${tiltX}deg`);
      el.style.setProperty("--ry", `${tiltY}deg`);
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
    }

    function onLeave() {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    }

    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [interactive]);

  return (
    <Tag ref={ref} className={`interactive-card ${className}`} {...props}>
      {children}
    </Tag>
  );
}