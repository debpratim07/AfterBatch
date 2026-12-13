import { X } from "lucide-react";
import React, { useRef, useLayoutEffect } from "react";
export function Modal({
  children,
  parent,
  title,
  close,
}: {
  children: React.ReactNode;
  parent?: string;
  title: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const dismiss = () => {
    const d = ref.current;
    if (!d || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return close();
    if (d.classList.contains("closing")) return;
    d.classList.add("closing");
    const timer = window.setTimeout(close, 210);
    d.addEventListener(
      "animationend",
      (e) => {
        if (e.target === d) {
          clearTimeout(timer);
          close();
        }
      },
      { once: true },
    );
  };
  useLayoutEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (trigger instanceof HTMLElement)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={title === "Preview graduation" ? "graduation" : undefined}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div className="inside">
        <div className="line">
          <div>
            {parent && (
              <div className="breadcrumbs">
                <button onClick={dismiss}>{parent}</button> /
              </div>
            )}
            <h2>{title}</h2>
          </div>
          <button className="icon" aria-label="Close" onClick={dismiss}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
