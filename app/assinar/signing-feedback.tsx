import { useEffect, useRef, useState } from "react";
import { Check, Clock3 } from "lucide-react";
import styles from "./signature.module.css";

export function LinkCountdown({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));

  useEffect(() => {
    let timer: number;
    function tick() {
      window.clearTimeout(timer);
      const ms = deadline - Date.now();
      if (ms <= 0) {
        onExpire();
        return;
      }
      const remaining = Math.ceil(ms / 1000);
      setSeconds(remaining);
      timer = window.setTimeout(tick, ms - (remaining - 1) * 1000);
    }
    timer = window.setTimeout(tick, 0);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("pageshow", tick);
    };
  }, [deadline, onExpire]);

  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className={styles.countdown} data-urgent={seconds <= 60} role="timer">
      <Clock3 size={14} aria-hidden />Link expira em <b>{pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}</b>
    </span>
  );
}

function SignatureStroke() {
  const ink = useRef<SVGPathElement>(null);
  const tip = useRef<SVGGElement>(null);

  useEffect(() => {
    const line = ink.current;
    const pen = tip.current;
    if (!line || !pen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Use the same arc length for the written line and the nib, including the loops.
    const length = line.getTotalLength();
    const start = line.getPointAtLength(0);
    const end = line.getPointAtLength(length);
    const began = performance.now();
    let frame: number;
    function draw(now: number) {
      const t = ((now - began) % 2100) / 2100;
      const progress = Math.min(t / 0.75, 1);
      const lift = Math.max(0, (t - 0.78) / 0.22);
      const back = lift * lift * (3 - 2 * lift);
      const point = line!.getPointAtLength(progress * length);
      const x = point.x + (start.x - end.x) * back;
      const y = point.y + (start.y - end.y) * back - 30 * Math.sin(lift * Math.PI);
      line!.style.strokeDashoffset = String(1 - progress);
      line!.style.opacity = String(1 - back);
      pen!.setAttribute("transform", "translate(" + x + " " + y + ")");
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <svg aria-hidden viewBox="0 0 300 142" className={styles.stroke} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 122H280" stroke="#dce5d9" strokeWidth="1.5" strokeDasharray="2 5" />
      <path ref={ink} d="M24 100 C43 93 69 66 65 59 C59 50 29 119 52 110 C70 103 85 75 82 83
        C78 95 65 114 85 101 C110 84 126 45 112 52 C101 57 78 112 105 101 C116 96 125 78 119 86
        C109 100 110 109 125 99 Q143 79 137 92 Q129 113 150 95 Q162 83 159 93
        C152 114 178 79 181 93 C185 109 218 83 251 79"
        stroke="#22613c" strokeWidth="3.5" pathLength={1} strokeDasharray="1 1" className={styles.ink} />
      <g ref={tip} transform="translate(251 79)">
        <g transform="rotate(38)" stroke="#173923" strokeWidth="1.7">
          <path d="M0 0 -6 -11 -4 -18 H4 L6 -11Z" fill="#fff2cb" />
          <path d="M0 -1V-9" strokeWidth="1.3" /><circle cy="-9" r="1.6" fill="#173923" stroke="none" />
          <rect x="-6" y="-57" width="12" height="40" rx="4" fill="#2e6c43" />
          <path d="M-2 -52V-25" stroke="#a0d39f" />
          <path d="M5 -51H9V-37" strokeWidth="2.4" />
          <rect x="-6.5" y="-22" width="13" height="5" rx="1.5" fill="#f9d687" />
        </g>
      </g>
    </svg>
  );
}

export function SigningFeedback({ verified }: { verified: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog ref={dialog} className={styles.feedback} aria-label="Assinatura digital" onCancel={event => event.preventDefault()}>
      <div className={styles.animation}>
        {verified ? <div className={styles.success}><Check size={44} strokeWidth={2.75} aria-hidden /></div> : <SignatureStroke />}
      </div>
      <p role="status">{verified ? "Assinatura verificada" : "Assinando a nota…"}</p>
    </dialog>
  );
}
