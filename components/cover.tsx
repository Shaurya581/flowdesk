"use client";
// The sign-in panel. Its light and 3D tilt follow the mouse through CSS variables,
// so nothing re-renders. Touch and reduced-motion users get a still scene.
export function Cover({ children }: { children: React.ReactNode }) {
  return (
    <section
      className="cover"
      onPointerMove={(e) => {
        if (
          e.pointerType !== "mouse" ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        const { style } = e.currentTarget,
          box = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - box.left) / box.width - 0.5,
          y = (e.clientY - box.top) / box.height - 0.5;
        style.setProperty("--x", x.toFixed(3));
        style.setProperty("--y", y.toFixed(3));
      }}
      onPointerLeave={({ currentTarget: { style } }) => {
        style.removeProperty("--x");
        style.removeProperty("--y");
      }}
    >
      {children}
    </section>
  );
}
