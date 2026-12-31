"use client";

// 1/1 결제 화면 강의 판 — 그림은 화면 가까이 와서야 받는다(첫 화면에서는 안 받는다).
//   loading="lazy" 는 브라우저가 첫 화면 아래 1250px(느린 망은 2500px)까지 미리 받아 버려서, 견본 그림이 첫 화면에서 같이 받아졌다.
//   위아래는 margin(기본 600px) 안에 들어오면, 옆으로는 넘기는 견본 다음 장까지(200%) 미리 받는다.
import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";

export function NearImg({ src, margin = "600px", ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "loading"> & { src: string; margin?: string }) {
  const ref = useRef<HTMLImageElement | null>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      setNear(true);
    }, { rootMargin: `${margin} 200%` });
    io.observe(el);
    return () => io.disconnect();
  }, [margin, near]);
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img ref={ref} {...rest} src={near ? src : undefined} decoding="async" data-near={near ? "1" : "0"} />;
}
